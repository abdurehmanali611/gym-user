"""ZKTeco adapter: standalone fingerprint/face terminals (SpeedFace, MB, iFace, K40
families, ...) over the ZK protocol on TCP port 4370. Stdlib only.

Written from the publicly documented ZK protocol as implemented by the open `pyzk`
library. It has been exercised only against a fake server (tests/fake_zk_server.py),
NOT against real hardware: see the README "least sure" list.

What it does and does not do:
  * It only ever writes a user's name and enabled/disabled flag. It NEVER creates,
    reads or deletes biometric templates and NEVER deletes a user (no delete command
    is even defined here). A person who stops being allowed is *disabled*.
  * Expiry: most firmwares have no per-user validity period reachable through this
    protocol, so the adapter keeps `valid_until` in a sidecar JSON file and disables
    expired users itself on every bridge pass (`maintain()`), even if the backend is
    unreachable. It does not need the device to know about dates.
"""
from __future__ import annotations

import json
import os
import socket
import struct
import threading
from dataclasses import dataclass, replace
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from typing import Callable

from .base import AdapterError, DeviceAdapter, ScanEvent

# ---------------------------------------------------------------- protocol constants
# TCP framing: 4 magic bytes 50 50 82 7d, uint32 LE payload length, then the payload.
MAGIC = b"\x50\x50\x82\x7d"
USHRT_MAX = 65535

CMD_CONNECT = 1000        # open a session
CMD_EXIT = 1001           # close the session
CMD_REFRESHDATA = 1013    # make the device re-read its user table after a write
CMD_AUTH = 1102           # send the comm key proof
CMD_GET_VERSION = 1100    # firmware version string
CMD_USER_WRQ = 8          # write ONE user record (create or update by uid)
CMD_USERTEMP_RRQ = 9      # read user table (via buffer)
CMD_OPTIONS_RRQ = 11      # read a named option, e.g. ~SerialNumber
CMD_ATTLOG_RRQ = 13       # read attendance log (via buffer)
CMD_GET_FREE_SIZES = 50   # counters: users, fingers, records, faces, capacities
CMD_GET_TIME = 201        # device clock
CMD_PREPARE_DATA = 1500   # reply: "a data transfer of N bytes follows"
CMD_DATA = 1501           # reply/packet carrying data
CMD_FREE_DATA = 1502      # release the device-side transfer buffer
CMD_PREPARE_BUFFER = 1503  # start a buffered read
CMD_READ_BUFFER = 1504    # read one chunk of the prepared buffer
# Deliberately NOT defined: CMD_DELETE_USER (18), CMD_DELETE_USERTEMP (19), CMD_CLEAR_DATA (14),
# CMD_DISABLEDEVICE (1003, would lock the terminal UI mid-sync) and every fingerprint/face
# template command. This adapter must never be able to send them.

CMD_ACK_OK = 2000
CMD_ACK_ERROR = 2001
CMD_ACK_DATA = 2002
CMD_ACK_UNAUTH = 2005     # device wants the comm key

MAX_CHUNK = 0xFFC0        # largest READ_BUFFER request over TCP

# Privilege byte: level*2 (0 user, 2 enroller, 6 manager, 14 admin) with bit 0 as the
# "disabled" flag. Level bits are preserved so a device admin is never demoted.
PRIV_DISABLED_BIT = 0x01

_HDR = struct.Struct("<HHHH")                # command, checksum, session id, reply id
_USER72 = struct.Struct("<HB8s24sIx7sx24s")  # uid, priv, password, name, card, group, user_id
_USER28 = struct.Struct("<HB5s8s5sBhI")      # uid, priv, password, name, pad, sep, group, user_id
_ATT40 = struct.Struct("<H24sB4sB8s")        # uid, user_id, status(verify), time, punch, pad
_ATT16 = struct.Struct("<I4sBB2sI")          # user_id, time, status, punch, pad, workcode
_ATT8 = struct.Struct("<HBBI")               # uid, status, punch, time

VERIFY_NAMES = {0: "password", 1: "fingerprint", 2: "card", 15: "face", 25: "palm"}


class _CommError(AdapterError):
    """Socket-level failure (timeout, reset, refused): worth one reconnect-and-retry."""


# ---------------------------------------------------------------- packing helpers
def checksum(payload: bytes) -> int:
    """The ZK 16-bit checksum, exactly as pyzk computes it."""
    s, i, n = 0, 0, len(payload)
    while n - i > 1:
        s += payload[i] | (payload[i + 1] << 8)
        if s > USHRT_MAX:
            s -= USHRT_MAX
        i += 2
    if i < n:
        s += payload[i]
    while s > USHRT_MAX:
        s -= USHRT_MAX
    s = ~s
    while s < 0:
        s += USHRT_MAX
    return s


def pack_packet(command: int, session_id: int, reply_id: int, data: bytes = b"") -> tuple[bytes, int]:
    """Build one TCP packet. Returns (bytes, next_reply_id). Quirk kept from pyzk: the
    checksum is computed with the CURRENT reply id, the header carries the INCREMENTED one."""
    chk = checksum(_HDR.pack(command, 0, session_id, reply_id) + data)
    reply_id += 1
    if reply_id >= USHRT_MAX:
        reply_id -= USHRT_MAX
    payload = _HDR.pack(command, chk, session_id, reply_id) + data
    return MAGIC + struct.pack("<I", len(payload)) + payload, reply_id


def make_commkey(key: int, session_id: int, ticks: int = 50) -> bytes:
    """Proof for CMD_AUTH from the numeric comm key and the session id (pyzk make_commkey)."""
    key, k = int(key) & 0xFFFFFFFF, 0
    for i in range(32):                       # bit-reverse the 32-bit key
        k = (k << 1 | 1) if key & (1 << i) else (k << 1)
    k = (k + session_id) & 0xFFFFFFFF
    b = struct.unpack("<4B", struct.pack("<I", k))
    b = bytes(x ^ y for x, y in zip(b, b"ZKSO"))
    h0, h1 = struct.unpack("<HH", b)
    b = struct.unpack("<4B", struct.pack("<HH", h1, h0))
    t = ticks & 0xFF
    return bytes((b[0] ^ t, b[1] ^ t, t, b[3] ^ t))


def decode_time(raw: int) -> datetime:
    """ZK packs local time into a uint32 (31-day months). Returns a NAIVE device-local datetime."""
    t = raw
    second = t % 60; t //= 60
    minute = t % 60; t //= 60
    hour = t % 24; t //= 24
    day = t % 31 + 1; t //= 31
    month = t % 12 + 1; t //= 12
    return datetime(t + 2000, month, day, hour, minute, second)


def encode_time(dt: datetime) -> int:
    return ((((dt.year % 100) * 12 + (dt.month - 1)) * 31 + (dt.day - 1)) * 24 + dt.hour) * 3600 \
        + dt.minute * 60 + dt.second


def _fit(text: str, size: int) -> bytes:
    """UTF-8, cut to `size` bytes without splitting a character, NUL padded."""
    raw = text.encode("utf-8")[:size]
    while True:
        try:
            raw.decode("utf-8")
            break
        except UnicodeDecodeError:
            raw = raw[:-1]
    return raw.ljust(size, b"\x00")


def _text(raw: bytes) -> str:
    return raw.split(b"\x00", 1)[0].decode("utf-8", errors="replace")


@dataclass(frozen=True)
class ZkUser:
    uid: int
    user_id: str
    name: str
    privilege: int = 0
    password: bytes = b""
    card: int = 0
    group: bytes = b""

    @property
    def enabled(self) -> bool:
        return not (self.privilege & PRIV_DISABLED_BIT)

    def pack(self, record_size: int) -> bytes:
        if record_size == 72:
            return _USER72.pack(self.uid, self.privilege, self.password[:8], _fit(self.name, 24),
                                self.card, self.group[:7], _fit(self.user_id, 24))
        return _USER28.pack(self.uid, self.privilege, self.password[:5], _fit(self.name, 8),
                            b"", 0, int(self.group or b"0"), int(self.user_id))

    @staticmethod
    def unpack(raw: bytes, record_size: int) -> "ZkUser":
        if record_size == 72:
            uid, priv, pw, name, card, group, user_id = _USER72.unpack(raw)
            return ZkUser(uid, _text(user_id), _text(name), priv, pw.rstrip(b"\x00"), card, group.rstrip(b"\x00"))
        uid, priv, pw, name, _pad, _sep, group, user_id = _USER28.unpack(raw)
        return ZkUser(uid, str(user_id), _text(name), priv, pw.rstrip(b"\x00"), 0, str(group).encode())


# ---------------------------------------------------------------- the adapter
class ZkDevice(DeviceAdapter):
    def __init__(self, host: str, port: int = 4370, password: int = 0, timeout: float = 5.0,
                 tz_offset_minutes: int = 180, state_file: str = "zkteco-state.json",
                 clock: Callable[[], datetime] | None = None, user_record_size: int = 0):
        self.host, self.port, self.timeout = host, port, timeout
        self._password = int(password)       # never logged or included in errors
        self.tz_offset = timedelta(minutes=tz_offset_minutes)
        self.state_path = Path(state_file)
        self._clock = clock or (lambda: datetime.now(timezone.utc))
        self._forced_user_size = user_record_size
        self._sock: socket.socket | None = None
        self._session = 0
        self._reply = USHRT_MAX - 1
        self._users: dict[str, ZkUser] | None = None   # cache keyed by user_id, refreshed each pass
        self._user_size = user_record_size or 0
        self._verified: set[str] = set()
        self._att_cache: tuple[int, datetime | None] | None = None  # (record count, after) of an empty read
        self._lock = threading.RLock()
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
            raise AdapterError(f"cannot read {self.state_path}: {e}. Fix or move that file; it holds expiry dates.")

    def _save_state(self):
        tmp = self.state_path.with_suffix(".tmp")
        tmp.write_text(json.dumps(self._state, indent=2, sort_keys=True), encoding="utf-8")
        os.replace(tmp, self.state_path)

    def _now_local(self) -> datetime:
        return self._clock().astimezone(timezone.utc) + self.tz_offset

    def _expired(self, valid_until: date | None) -> bool:
        """Valid through the END of `valid_until` (device-local date)."""
        return valid_until is not None and self._now_local().date() > valid_until

    def _wanted_enabled(self, rec: dict) -> bool:
        vu = date.fromisoformat(rec["valid_until"]) if rec.get("valid_until") else None
        return bool(rec.get("allowed")) and not self._expired(vu)

    # ------------------------------------------------------------ transport
    def _recv_exact(self, n: int) -> bytes:
        buf = b""
        while len(buf) < n:
            chunk = self._sock.recv(n - len(buf))
            if not chunk:
                raise _CommError("device closed the connection")
            buf += chunk
        return buf

    def _recv_packet(self) -> tuple[int, int, int, bytes]:
        try:
            top = self._recv_exact(8)
            if top[:4] != MAGIC:
                raise _CommError("not a ZK device (bad packet header); check ZK_HOST and ZK_PORT")
            body = self._recv_exact(struct.unpack("<I", top[4:])[0])
        except OSError as e:
            raise _CommError(f"{type(e).__name__}: {e}")
        if len(body) < 8:
            raise _CommError("short reply from device")
        cmd, _chk, session, reply = _HDR.unpack(body[:8])
        return cmd, session, reply, body[8:]

    def _send(self, cmd: int, data: bytes = b""):
        pkt, self._reply = pack_packet(cmd, self._session, self._reply, data)
        try:
            self._sock.sendall(pkt)
        except OSError as e:
            raise _CommError(f"{type(e).__name__}: {e}")

    def _command(self, cmd: int, data: bytes = b"") -> tuple[int, bytes]:
        self._send(cmd, data)
        code, _s, _r, payload = self._recv_packet()
        return code, payload

    def _expect_ok(self, cmd: int, data: bytes = b"") -> bytes:
        code, payload = self._command(cmd, data)
        if code not in (CMD_ACK_OK, CMD_ACK_DATA, CMD_DATA):
            raise AdapterError(f"device refused command {cmd} (reply {code})")
        return payload

    def _connect(self):
        self._drop()
        try:
            self._sock = socket.create_connection((self.host, self.port), timeout=self.timeout)
            self._sock.settimeout(self.timeout)
            self._sock.setsockopt(socket.IPPROTO_TCP, socket.TCP_NODELAY, 1)
        except OSError as e:
            self._sock = None
            raise _CommError(f"cannot reach {self.host}:{self.port}: {e}")
        self._session, self._reply = 0, USHRT_MAX - 1
        try:
            self._send(CMD_CONNECT)
            code, session, _r, _p = self._recv_packet()
            self._session = session
            if code == CMD_ACK_UNAUTH:
                code, _p = self._command(CMD_AUTH, make_commkey(self._password, session))
                if code != CMD_ACK_OK:
                    raise AdapterError("device rejected the comm key (ZK_PASSWORD)")
            elif code != CMD_ACK_OK:
                raise AdapterError(f"device refused the connection (reply {code})")
        except AdapterError:
            self._drop()
            raise

    def _drop(self):
        if self._sock is not None:
            try:
                self._sock.close()
            except OSError:
                pass
        self._sock, self._users = None, None

    def close(self):
        with self._lock:
            if self._sock is not None:
                try:
                    self._send(CMD_EXIT)
                except AdapterError:
                    pass
            self._drop()

    def _run(self, fn):
        """Run fn on a live session; on a socket problem reconnect and try once more."""
        with self._lock:
            last: AdapterError | None = None
            for _ in range(2):
                try:
                    if self._sock is None:
                        self._connect()
                    return fn()
                except _CommError as e:
                    last = e
                    self._drop()
            raise AdapterError(f"door device offline or not answering ({last})")

    # ------------------------------------------------------------ buffered reads
    def _read_buffer(self, command: int) -> bytes:
        """pyzk read_with_buffer: PREPARE_BUFFER, then either the data comes straight back
        (CMD_DATA) or an OK with the size and we pull it in READ_BUFFER chunks."""
        code, payload = self._command(CMD_PREPARE_BUFFER, struct.pack("<bhii", 1, command, 0, 0))
        if code == CMD_DATA:
            return payload
        if code != CMD_ACK_OK or len(payload) < 5:
            raise AdapterError(f"device refused buffered read (reply {code})")
        size = struct.unpack("<I", payload[1:5])[0]
        out, start = b"", 0
        while start < size:
            want = min(MAX_CHUNK, size - start)
            out += self._read_chunk(start, want)
            start += want
        self._command(CMD_FREE_DATA)
        return out

    def _read_chunk(self, start: int, size: int) -> bytes:
        self._send(CMD_READ_BUFFER, struct.pack("<ii", start, size))
        code, _s, _r, payload = self._recv_packet()
        if code == CMD_DATA:
            data = payload
        elif code == CMD_PREPARE_DATA:
            expected = struct.unpack("<I", payload[:4])[0]
            data = b""
            while len(data) < expected:
                c2, _s, _r, p2 = self._recv_packet()
                if c2 != CMD_DATA:
                    raise AdapterError(f"unexpected reply {c2} while reading data")
                data += p2
            old = self._sock.gettimeout()
            try:                                  # trailing ACK_OK; tolerate a device that omits it
                self._sock.settimeout(min(old or 1.0, 1.0))
                self._recv_packet()
            except _CommError:
                pass
            finally:
                self._sock.settimeout(old)
        else:
            raise AdapterError(f"device refused chunk read (reply {code})")
        if len(data) != size:
            raise _CommError(f"short chunk ({len(data)} of {size} bytes)")
        return data

    # ------------------------------------------------------------ device queries
    def _sizes(self) -> dict:
        data = self._expect_ok(CMD_GET_FREE_SIZES)
        f = struct.unpack("<%di" % (len(data) // 4), data[: (len(data) // 4) * 4])
        g = lambda i: f[i] if i < len(f) else 0
        return {"users": g(4), "fingers": g(6), "records": g(8), "cards": g(12),
                "fingers_cap": g(14), "users_cap": g(15), "records_cap": g(16),
                "faces": struct.unpack("<i", data[80:84])[0] if len(data) >= 92 else 0}

    def _option(self, name: str) -> str:
        data = self._expect_ok(CMD_OPTIONS_RRQ, name.encode() + b"\x00")
        text = _text(data)
        return text.split("=", 1)[1] if "=" in text else text

    def _load_users(self, refresh: bool = False) -> dict[str, ZkUser]:
        if self._users is not None and not refresh:
            return self._users
        raw = self._read_buffer(CMD_USERTEMP_RRQ)
        total = struct.unpack("<I", raw[:4])[0] if len(raw) >= 4 else 0
        body = raw[4:4 + total]
        size = self._forced_user_size
        if not size:
            n = self._sizes()["users"]
            if body and n and len(body) % n == 0 and len(body) // n in (28, 72):
                size = len(body) // n
            elif body:
                size = 72 if len(body) % 72 == 0 else 28
            else:
                size = self._user_size or 72      # empty device: assume the newer format
        self._user_size = size
        users = {}
        for off in range(0, len(body) - size + 1, size):
            u = ZkUser.unpack(body[off:off + size], size)
            if u.user_id:
                users[u.user_id] = u
        self._users = users
        return users

    # ------------------------------------------------------------ user writes
    def _pick_uid(self, machine_id: int, users: dict[str, ZkUser]) -> int:
        """Stable mapping: remembered uid > uid == machine_id > lowest free uid."""
        rec = self._state["users"].get(str(machine_id), {})
        taken = {u.uid: user_id for user_id, u in users.items()}
        mine = str(machine_id)
        for cand in (rec.get("uid"), machine_id):
            if isinstance(cand, int) and 1 <= cand <= USHRT_MAX and taken.get(cand, mine) == mine:
                return cand
        for cand in range(1, USHRT_MAX + 1):
            if cand not in taken:
                return cand
        raise AdapterError("device has no free user slot")

    def _write_user(self, machine_id: int, name: str | None, enabled: bool, create: bool):
        users = self._load_users()
        key = str(machine_id)
        existing = users.get(key)
        if existing is None and not create:
            return
        base = existing or ZkUser(self._pick_uid(machine_id, users), key, name or "")
        priv = (base.privilege & ~PRIV_DISABLED_BIT) | (0 if enabled else PRIV_DISABLED_BIT)
        new = replace(base, name=base.name if name is None else name, privilege=priv)
        if existing is not None:
            width = 24 if self._user_size == 72 else 8
            if new.privilege == existing.privilege and _fit(new.name, width) == _fit(existing.name, width):
                return                            # already as wanted: no write
        self._expect_ok(CMD_USER_WRQ, new.pack(self._user_size))
        self._expect_ok(CMD_REFRESHDATA)
        users[key] = new
        rec = self._state["users"].setdefault(key, {})
        if rec.get("uid") != new.uid:
            rec["uid"] = new.uid
            self._save_state()
        self._verify_flag(key, enabled)

    def _verify_flag(self, key: str, enabled: bool):
        """The first time per run we flip each direction, read it back: if the firmware
        silently ignores our flag we must fail loudly rather than think a person is denied."""
        tag = "enable" if enabled else "disable"
        if tag in self._verified:
            return
        back = self._load_users(refresh=True).get(key)
        if back is None or back.enabled != enabled:
            raise AdapterError(f"device did not keep the '{tag}' flag for user {key}; "
                               f"this firmware may need a different privilege encoding")
        self._verified.add(tag)

    # ------------------------------------------------------------ DeviceAdapter
    def allow(self, machine_id: int, name: str, valid_until: date | None) -> None:
        rec = self._state["users"].setdefault(str(machine_id), {})
        rec.update(name=name, allowed=True, valid_until=valid_until.isoformat() if valid_until else None)
        self._save_state()          # record intent first: expiry is enforced even if the write fails
        self._run(lambda: self._write_user(machine_id, name, not self._expired(valid_until), create=True))

    def deny(self, machine_id: int) -> None:
        rec = self._state["users"].setdefault(str(machine_id), {})
        rec["allowed"] = False
        self._save_state()
        self._run(lambda: self._write_user(machine_id, None, False, create=False))

    def maintain(self) -> int:
        """Run at the start of every pass, backend reachable or not: disables anyone whose
        valid_until has passed (or who is denied but still enabled on the device, e.g.
        enrolled by the receptionist before being allowed). Never enables anyone."""
        def work():
            users = self._load_users(refresh=True)
            changed = 0
            for key, rec in self._state["users"].items():
                dev = users.get(key)
                if dev is not None and dev.enabled and not self._wanted_enabled(rec):
                    self._write_user(int(key), None, False, create=False)
                    changed += 1
            return changed
        return self._run(work)

    def read_events(self, after: datetime | None) -> list[ScanEvent]:
        return self._run(lambda: self._read_events(after))

    def _read_events(self, after: datetime | None) -> list[ScanEvent]:
        count = self._sizes()["records"]
        if after is not None and self._att_cache == (count, after):
            return []                                  # nothing new since the last empty read
        raw = self._read_buffer(CMD_ATTLOG_RRQ)
        total = struct.unpack("<I", raw[:4])[0] if len(raw) >= 4 else 0
        body = raw[4:4 + total]
        events = []
        if body:
            size = next((s for s in (40, 16, 8) if len(body) % s == 0 and len(body) // s == count), None) \
                or next((s for s in (40, 16, 8) if len(body) % s == 0), 40)
            for off in range(0, len(body) - size + 1, size):
                ev = self._parse_attendance(body[off:off + size], size)
                if ev and (after is None or ev.at > after):
                    events.append(ev)
        events.sort(key=lambda e: e.at)
        self._att_cache = None if events else (count, after)
        return events

    def _parse_attendance(self, rec: bytes, size: int) -> ScanEvent | None:
        if size == 40:
            uid, user_id, status, t, _punch, _pad = _ATT40.unpack(rec)
            who, raw_t = _text(user_id) or str(uid), struct.unpack("<I", t)[0]
        elif size == 16:
            uid, t, status, _punch, _pad, _wc = _ATT16.unpack(rec)
            who, raw_t = str(uid), struct.unpack("<I", t)[0]
        else:
            uid, status, _punch, raw_t = _ATT8.unpack(rec)
            who = str(uid)
        if not who.isdigit():
            return None                                # not one of our numeric machine IDs
        try:
            local = decode_time(raw_t)
        except ValueError:
            return None
        at = (local - self.tz_offset).replace(tzinfo=timezone.utc)
        # The device logs only scans it accepted, so every entry is an "allow".
        return ScanEvent(int(who), at, True, VERIFY_NAMES.get(status, f"verify:{status}"))

    def ping(self) -> bool:
        try:
            self._run(lambda: None)
            return True
        except AdapterError:
            return False

    def probe(self) -> dict:
        def work():
            sizes = self._sizes()
            info = {"serial": self._option("~SerialNumber"), "device": self._option("~DeviceName"),
                    "platform": self._option("~Platform"),
                    "firmware": _text(self._expect_ok(CMD_GET_VERSION)),
                    "users": sizes["users"], "fingerprints": sizes["fingers"], "faces": sizes["faces"],
                    "attendance_records": sizes["records"]}
            t = struct.unpack("<I", self._expect_ok(CMD_GET_TIME)[:4])[0]
            info["device_time"] = decode_time(t).isoformat(sep=" ")
            info["bridge_time_in_device_zone"] = self._now_local().replace(tzinfo=None).isoformat(sep=" ", timespec="seconds")
            try:
                info["extended_user_format"] = self._option("~UserExtFmt")
            except AdapterError:
                info["extended_user_format"] = "unknown"
            info["expiry"] = f"bridge-side (sidecar {self.state_path}); device validity periods are not used"
            return info
        return self._run(work)
