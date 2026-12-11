"""Hikvision adapter: face / fingerprint access terminals (the DS-K1T "MinMoe" and
similar families) over ISAPI, the device's own HTTP API, with digest login. Stdlib only.

Written from the publicly documented ISAPI access-control interface. It has been
exercised only against a fake server (tests/fake_hik_server.py), NOT against real
hardware: see the README "least sure" list.

What it does and does not do:
  * The device's "Employee No." is our machine ID.
  * It only ever writes a person's name, validity period and door permission. It never
    creates, reads or deletes face or fingerprint data and never deletes a person.
  * Expiry is enforced ON THE DEVICE through each person's validity period, so it
    holds even when this bridge or the internet is down. Denying someone sets a period
    that ended long ago; their enrolled face or finger stays for later.
  * A small sidecar file remembers what each ID should be, so that `maintain()` can
    close a period that was opened by hand at the terminal (for example when someone
    is enrolled after they were already denied). `maintain()` never opens access.
"""
from __future__ import annotations

import hashlib
import http.client
import json
import os
import re
import secrets
import time
import urllib.error
import urllib.request
import xml.etree.ElementTree as ET
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from typing import Callable

from .base import AdapterError, DeviceAdapter, ScanEvent

PAGE = 30                       # people / events asked for at a time (device maximum on most models)
MAX_PAGES = 5000                # a device that always says "MORE" must not loop us for ever
FIRST_EVENT_DAYS = 30           # how far back the very first event read goes
AUTH_COOLDOWN = 15 * 60         # after a rejected login, wait: the device locks the account after a few

BEGIN = "2000-01-01T00:00:00"
DENIED_END = "2000-01-01T23:59:59"   # a validity period that is long over
OPEN_END = "2037-12-31T23:59:59"     # "no end date"; the latest the devices accept

MAJOR_EVENT = 5                 # ISAPI access-control "event" category
# Minor codes that mean somebody verified and was let in, or was turned away. Any other
# code (door sensor, remote open, tamper, ...) is not a person's scan and is skipped.
PASSED = {1: "card", 2: "card and password", 38: "fingerprint", 40: "card and fingerprint",
          43: "fingerprint and password", 75: "face"}
REFUSED = {3: "card and password failed", 6: "no permission", 7: "outside allowed time",
           8: "expired", 9: "unknown card", 39: "fingerprint not matched", 76: "face not matched"}


def _fit(text: str, size: int = 128) -> str:
    """Cut to `size` UTF-8 bytes without splitting a character."""
    raw = text.encode("utf-8")[:size]
    return raw.decode("utf-8", errors="ignore")


def _digest_header(challenge: dict, method: str, uri: str, username: str, password: str, count: int) -> str:
    algorithm = challenge.get("algorithm", "MD5")
    name = algorithm.upper().replace("-SESS", "")
    if name not in ("MD5", "SHA-256"):
        raise AdapterError(f"device asks for an unsupported login algorithm ({algorithm})")
    h = lambda s: hashlib.new(name.replace("-", "").lower(), s.encode("utf-8")).hexdigest()
    realm, nonce = challenge.get("realm", ""), challenge.get("nonce", "")
    cnonce, nc = secrets.token_hex(8), f"{count:08x}"
    ha1 = h(f"{username}:{realm}:{password}")
    if algorithm.upper().endswith("-SESS"):
        ha1 = h(f"{ha1}:{nonce}:{cnonce}")
    ha2 = h(f"{method}:{uri}")
    qop = "auth" if "auth" in [q.strip() for q in challenge.get("qop", "").split(",")] else ""
    response = h(f"{ha1}:{nonce}:{nc}:{cnonce}:{qop}:{ha2}" if qop else f"{ha1}:{nonce}:{ha2}")
    parts = [f'username="{username}"', f'realm="{realm}"', f'nonce="{nonce}"', f'uri="{uri}"',
             f'response="{response}"', f"algorithm={algorithm}"]
    if "opaque" in challenge:
        parts.append(f'opaque="{challenge["opaque"]}"')
    if qop:
        parts += [f"qop={qop}", f"nc={nc}", f'cnonce="{cnonce}"']
    return "Digest " + ", ".join(parts)


def _parse_challenge(header: str) -> dict | None:
    if not header.lower().startswith("digest "):
        return None
    return {k.lower(): (quoted if quoted else bare)
            for k, quoted, bare in re.findall(r'(\w+)=(?:"([^"]*)"|([^\s,]+))', header[7:])}


class HikvisionDevice(DeviceAdapter):
    def __init__(self, host: str, port: int = 80, username: str = "admin", password: str = "",
                 timeout: float = 8.0, tz_offset_minutes: int = 180, state_file: str = "hikvision-state.json",
                 door_no: int = 1, plan_template: str = "1", clock: Callable[[], datetime] | None = None,
                 monotonic: Callable[[], float] = time.monotonic):
        self.host, self.port, self.timeout = host, port, timeout
        self.username = username
        self._password = password            # never logged or included in errors
        self.zone = timezone(timedelta(minutes=tz_offset_minutes))
        self.state_path = Path(state_file)
        self.door_no, self.plan_template = door_no, plan_template
        self._clock = clock or (lambda: datetime.now(timezone.utc))
        self._monotonic = monotonic
        self._opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))  # LAN: no proxy
        self._challenge: dict | None = None
        self._count = 0
        self._locked_until = 0.0
        self._verified: set[str] = set()
        self._state = self._load_state()

    # ------------------------------------------------------------ sidecar state
    def _load_state(self) -> dict:
        if not self.state_path.exists():
            return {"version": 1, "users": {}}
        try:
            data = json.loads(self.state_path.read_text(encoding="utf-8"))
            data.setdefault("users", {})
            return data
        except (OSError, ValueError) as e:
            raise AdapterError(f"cannot read {self.state_path}: {e}. Fix or move that file; it holds who is denied.")

    def _save_state(self):
        tmp = self.state_path.with_suffix(".tmp")
        tmp.write_text(json.dumps(self._state, indent=2, sort_keys=True), encoding="utf-8")
        os.replace(tmp, self.state_path)

    # ------------------------------------------------------------ transport
    def _open(self, method: str, uri: str, body: bytes | None, authorization: str | None):
        """One HTTP exchange: (status, body, WWW-Authenticate headers)."""
        headers = {"Content-Type": "application/json"} if body is not None else {}
        if authorization:
            headers["Authorization"] = authorization
        req = urllib.request.Request(f"http://{self.host}:{self.port}{uri}", data=body, method=method,
                                     headers=headers)
        try:
            with self._opener.open(req, timeout=self.timeout) as resp:
                return resp.status, resp.read(), []
        except urllib.error.HTTPError as e:
            with e:
                return e.code, e.read(), e.headers.get_all("WWW-Authenticate") or []
        except (urllib.error.URLError, http.client.HTTPException, TimeoutError, OSError) as e:
            raise AdapterError(f"door device offline or not answering (cannot reach {self.host}:{self.port}: {e})")

    def _request(self, method: str, uri: str, payload: dict | None = None) -> tuple[int, bytes]:
        if self._monotonic() < self._locked_until:
            raise AdapterError("the device rejected the login (HIK_USERNAME / HIK_PASSWORD); "
                               "waiting before trying again so the account is not locked")
        body = json.dumps(payload).encode("utf-8") if payload is not None else None

        def authorization():
            if self._challenge is None:
                return None
            self._count += 1
            return _digest_header(self._challenge, method, uri, self.username, self._password, self._count)

        sent = authorization()
        status, data, offers = self._open(method, uri, body, sent)
        # At most two more tries: answer the first challenge, or a nonce the device calls stale.
        for attempt in range(2):
            if status != 401:
                break
            challenge = next((c for c in map(_parse_challenge, offers) if c), None)
            if challenge is None:
                raise AdapterError("not a Hikvision device, or digest login is off; check HIK_HOST and HIK_PORT")
            stale = challenge.get("stale", "").lower() == "true"
            same = challenge.get("nonce") == (self._challenge or {}).get("nonce")
            if sent is not None and not stale and (attempt or same):
                break                                     # these credentials were just refused
            self._challenge, self._count = challenge, 0
            sent = authorization()
            status, data, offers = self._open(method, uri, body, sent)
        if status == 401:
            self._challenge = None
            self._locked_until = self._monotonic() + AUTH_COOLDOWN
            raise AdapterError("the device rejected the login (HIK_USERNAME / HIK_PASSWORD)")
        return status, data

    def _json(self, method: str, uri: str, payload: dict | None = None) -> dict:
        status, data = self._request(method, uri, payload)
        try:
            reply = json.loads(data.decode("utf-8")) if data else {}
        except (UnicodeDecodeError, ValueError):
            reply = None
        if status != 200 or not isinstance(reply, dict) or reply.get("statusCode", 1) != 1:
            why = (reply or {}).get("subStatusCode") or (reply or {}).get("statusString") or "unreadable reply"
            raise _Refused(f"device refused {uri.split('?')[0]} (HTTP {status}: {why})", str(why))
        return reply

    def _xml(self, uri: str) -> dict:
        status, data = self._request("GET", uri)
        if status != 200:
            raise AdapterError(f"device refused {uri} (HTTP {status})")
        try:
            root = ET.fromstring(data)
        except ET.ParseError:
            raise AdapterError(f"unreadable reply from {uri}")
        return {child.tag.rsplit("}", 1)[-1]: (child.text or "").strip() for child in root}

    # ------------------------------------------------------------ people
    def _search_users(self, employee_no: str | None = None) -> dict[str, dict]:
        found: dict[str, dict] = {}
        search_id, position = secrets.token_hex(8), 0
        for _ in range(MAX_PAGES):
            cond = {"searchID": search_id, "searchResultPosition": position, "maxResults": PAGE}
            if employee_no is not None:
                cond["EmployeeNoList"] = [{"employeeNo": employee_no}]
            reply = self._json("POST", "/ISAPI/AccessControl/UserInfo/Search?format=json",
                               {"UserInfoSearchCond": cond}).get("UserInfoSearch", {})
            rows = reply.get("UserInfo") or []
            for row in rows:
                no = str(row.get("employeeNo", ""))
                if no and (employee_no is None or no == employee_no):
                    found[no] = row
            position += len(rows)
            if reply.get("responseStatusStrg") != "MORE" or not rows:
                return found
        raise AdapterError("device never finished listing its people")

    @staticmethod
    def _end_of(user: dict) -> str:
        """When this person's access ends, as the device has it. A period that is switched
        off means "always valid" on these devices."""
        valid = user.get("Valid") or {}
        if not valid.get("enable"):
            return OPEN_END
        return str(valid.get("endTime", OPEN_END))[:19]

    def _record(self, key: str, name: str, end: str, existing: dict | None) -> dict:
        old = existing or {}
        doors = [d for d in str(old.get("doorRight", "")).split(",") if d.strip()]
        plans = list(old.get("RightPlan") or [])
        if str(self.door_no) not in doors:
            doors.append(str(self.door_no))
        if not any(p.get("doorNo") == self.door_no for p in plans):
            plans.append({"doorNo": self.door_no, "planTemplateNo": self.plan_template})
        return {"employeeNo": key, "name": _fit(name), "userType": old.get("userType") or "normal",
                "Valid": {"enable": True, "beginTime": BEGIN, "endTime": end, "timeType": "local"},
                "doorRight": ",".join(doors), "RightPlan": plans}

    def _write(self, key: str, name: str | None, end: str, existing: dict | None):
        name = str((existing or {}).get("name", "")) if name is None else name
        record = self._record(key, name, end, existing)
        if existing is not None:
            same = (existing.get("Valid", {}).get("enable") and self._end_of(existing) == end
                    and existing.get("name", "") == record["name"]
                    and existing.get("doorRight") == record["doorRight"])
            if same:
                return                              # already as wanted: no write
            self._json("PUT", "/ISAPI/AccessControl/UserInfo/Modify?format=json", {"UserInfo": record})
        else:
            try:
                self._json("POST", "/ISAPI/AccessControl/UserInfo/Record?format=json", {"UserInfo": record})
            except _Refused as e:
                if "alreadyexist" not in e.why.lower():
                    raise
                self._json("PUT", "/ISAPI/AccessControl/UserInfo/Modify?format=json", {"UserInfo": record})
        self._verify(key, end)

    def _verify(self, key: str, end: str):
        """The first time per run we open and close access, read it back: a device that
        silently ignores the period must fail loudly rather than leave a person let in."""
        tag = "close" if end == DENIED_END else "open"
        if tag in self._verified:
            return
        back = self._search_users(key).get(key)
        if back is None or not (back.get("Valid") or {}).get("enable") or self._end_of(back) != end:
            raise AdapterError(f"device did not keep the validity period for ID {key}; "
                               f"check the model and firmware before relying on it")
        self._verified.add(tag)

    @staticmethod
    def _wanted_end(rec: dict) -> str:
        if not rec.get("allowed"):
            return DENIED_END
        until = rec.get("valid_until")
        return min(f"{until}T23:59:59", OPEN_END) if until else OPEN_END

    # ------------------------------------------------------------ DeviceAdapter
    def allow(self, machine_id: int, name: str, valid_until: date | None) -> None:
        key = str(machine_id)
        rec = self._state["users"].setdefault(key, {})
        rec.update(name=name, allowed=True, valid_until=valid_until.isoformat() if valid_until else None)
        self._save_state()
        self._write(key, name, self._wanted_end(rec), self._search_users(key).get(key))

    def deny(self, machine_id: int) -> None:
        key = str(machine_id)
        self._state["users"].setdefault(key, {})["allowed"] = False
        self._save_state()
        existing = self._search_users(key).get(key)
        if existing is not None:                    # nobody to deny if they are not on the device
            self._write(key, None, DENIED_END, existing)

    def maintain(self) -> int:
        """Close any period on the device that is longer than it should be: someone denied
        or time-limited whose record was added or edited at the terminal. Never opens one."""
        if not self._state["users"]:
            return 0
        users = self._search_users()
        changed = 0
        for key, rec in self._state["users"].items():
            dev = users.get(key)
            if dev is None:
                continue
            end = self._wanted_end(rec)
            if self._end_of(dev) > end:
                self._write(key, None, end, dev)
                changed += 1
        return changed

    def read_events(self, after: datetime | None) -> list[ScanEvent]:
        now = self._clock()
        start = after or now - timedelta(days=FIRST_EVENT_DAYS)
        stamp = lambda d: d.astimezone(self.zone).isoformat(timespec="seconds")
        search_id, position = secrets.token_hex(8), 0
        events: list[ScanEvent] = []
        for _ in range(MAX_PAGES):
            cond = {"searchID": search_id, "searchResultPosition": position, "maxResults": PAGE,
                    "major": MAJOR_EVENT, "minor": 0,
                    "startTime": stamp(start), "endTime": stamp(now + timedelta(days=1))}
            reply = self._json("POST", "/ISAPI/AccessControl/AcsEvent?format=json",
                               {"AcsEventCond": cond}).get("AcsEvent", {})
            rows = reply.get("InfoList") or []
            for row in rows:
                ev = self._parse_event(row)
                if ev and (after is None or ev.at > after):
                    events.append(ev)
            position += len(rows)
            if reply.get("responseStatusStrg") != "MORE" or not rows:
                events.sort(key=lambda e: e.at)
                return events
        raise AdapterError("device never finished listing its events")

    def _parse_event(self, row: dict) -> ScanEvent | None:
        who = str(row.get("employeeNoString") or row.get("employeeNo") or "")
        minor = row.get("minor")
        if not who.isdigit() or int(who) == 0 or (minor not in PASSED and minor not in REFUSED):
            return None                              # not one of our people, or not a scan
        try:
            at = datetime.fromisoformat(str(row.get("time", "")).replace("Z", "+00:00"))
        except ValueError:
            return None
        if at.tzinfo is None:
            at = at.replace(tzinfo=self.zone)
        allowed = minor in PASSED
        return ScanEvent(int(who), at.astimezone(timezone.utc), allowed, (PASSED if allowed else REFUSED)[minor])

    def ping(self) -> bool:
        try:
            self._xml("/ISAPI/System/deviceInfo")
            return True
        except AdapterError:
            return False

    def probe(self) -> dict:
        about = self._xml("/ISAPI/System/deviceInfo")
        info = {"device": about.get("deviceName", ""), "model": about.get("model", ""),
                "serial": about.get("serialNumber", ""), "firmware": about.get("firmwareVersion", "")}
        count = self._json("GET", "/ISAPI/AccessControl/UserInfo/Count?format=json").get("UserInfoCount", {})
        info["people"] = count.get("userNumber", "unknown")
        info["device_time"] = self._xml("/ISAPI/System/time").get("localTime", "unknown")
        info["bridge_time_in_device_zone"] = self._clock().astimezone(self.zone).isoformat(timespec="seconds")
        info["expiry"] = f"on the device (per-person validity period); door {self.door_no}"
        return info


class _Refused(AdapterError):
    def __init__(self, message: str, why: str):
        super().__init__(message)
        self.why = why
