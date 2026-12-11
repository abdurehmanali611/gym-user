"""A pretend Hikvision terminal speaking the ISAPI calls the adapter uses, with digest
login. For tests only; real firmware differs in ways only real hardware can show."""
from __future__ import annotations

import hashlib
import json
import re
import secrets
import threading
from datetime import datetime
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

DEVICE_INFO = ('<?xml version="1.0" encoding="UTF-8"?><DeviceInfo xmlns="http://www.isapi.org/ver20/XMLSchema">'
               "<deviceName>Front door</deviceName><model>DS-K1T-FAKE</model><serialNumber>FAKE123</serialNumber>"
               "<firmwareVersion>V3.2.30</firmwareVersion></DeviceInfo>")
TIME = ('<?xml version="1.0" encoding="UTF-8"?><Time xmlns="http://www.isapi.org/ver20/XMLSchema">'
        "<timeMode>manual</timeMode><localTime>2026-03-05T09:00:00+03:00</localTime></Time>")


def _md5(text: str) -> str:
    return hashlib.md5(text.encode()).hexdigest()


class FakeHikServer:
    def __init__(self, username: str = "admin", password: str = "test-only", page: int | None = None):
        self.username, self.password = username, password
        self.page = page                    # force a smaller page than asked, to exercise "MORE"
        self.users: dict[str, dict] = {}
        self.faces: dict[str, str] = {}
        self.events: list[dict] = []
        self.calls: list[tuple[str, str]] = []
        self.failed_logins = 0
        self.ignore_validity = False        # a firmware that accepts a write but keeps the old period
        self.nonce = secrets.token_hex(8)
        fake = self

        class Handler(BaseHTTPRequestHandler):
            def log_message(self, *a):
                pass

            def _send(self, status, body, kind="application/json", headers=()):
                raw = body.encode() if isinstance(body, str) else json.dumps(body).encode()
                self.send_response(status)
                self.send_header("Content-Type", kind)
                self.send_header("Content-Length", str(len(raw)))
                for k, v in headers:
                    self.send_header(k, v)
                self.end_headers()
                self.wfile.write(raw)

            def _authorised(self):
                header = self.headers.get("Authorization", "")
                got = {k: (a or b) for k, a, b in re.findall(r'(\w+)=(?:"([^"]*)"|([^\s,]+))', header[7:])}
                stale = False
                if got:
                    ha1 = _md5(f"{fake.username}:DS-FAKE:{fake.password}")
                    ha2 = _md5(f"{self.command}:{got.get('uri')}")
                    want = _md5(f"{ha1}:{got.get('nonce')}:{got.get('nc')}:{got.get('cnonce')}:auth:{ha2}")
                    if got.get("response") == want and got.get("uri") == self.path:
                        if got.get("nonce") == fake.nonce:
                            return True
                        stale = True
                    else:
                        fake.failed_logins += 1
                challenge = f'Digest qop="auth", realm="DS-FAKE", nonce="{fake.nonce}", stale="{str(stale).upper()}"'
                self._send(401, "{}", headers=[("WWW-Authenticate", challenge)])
                return False

            def _handle(self):
                body = self.rfile.read(int(self.headers.get("Content-Length") or 0))
                if not self._authorised():
                    return
                path = self.path.split("?")[0]
                fake.calls.append((self.command, path))
                data = json.loads(body) if body else {}
                if path == "/ISAPI/System/deviceInfo":
                    return self._send(200, DEVICE_INFO, "application/xml")
                if path == "/ISAPI/System/time":
                    return self._send(200, TIME, "application/xml")
                if path == "/ISAPI/AccessControl/UserInfo/Count":
                    return self._send(200, {"UserInfoCount": {"userNumber": len(fake.users)}})
                if path == "/ISAPI/AccessControl/UserInfo/Search":
                    cond = data["UserInfoSearchCond"]
                    wanted = [e["employeeNo"] for e in cond.get("EmployeeNoList", [])]
                    rows = [u for k, u in fake.users.items() if not wanted or k in wanted]
                    return self._page("UserInfoSearch", "UserInfo", rows, cond)
                if path in ("/ISAPI/AccessControl/UserInfo/Record", "/ISAPI/AccessControl/UserInfo/Modify"):
                    user = data["UserInfo"]
                    key, adding = user["employeeNo"], path.endswith("Record")
                    if adding and key in fake.users:
                        return self._send(400, {"statusCode": 6, "subStatusCode": "employeeNoAlreadyExist"})
                    if not adding and key not in fake.users:
                        return self._send(400, {"statusCode": 6, "subStatusCode": "employeeNoNotExist"})
                    old = fake.users.get(key, {})
                    new = {**old, **user}
                    if fake.ignore_validity and "Valid" in old:
                        new["Valid"] = old["Valid"]
                    fake.users[key] = new
                    return self._send(200, {"statusCode": 1, "statusString": "OK"})
                if path == "/ISAPI/AccessControl/AcsEvent":
                    cond = data["AcsEventCond"]
                    lo, hi = (datetime.fromisoformat(cond[k]) for k in ("startTime", "endTime"))
                    rows = [e for e in fake.events if lo <= datetime.fromisoformat(e["time"]) <= hi]
                    return self._page("AcsEvent", "InfoList", rows, cond)
                return self._send(404, {"statusCode": 4, "subStatusCode": "notSupport"})

            def _page(self, outer, inner, rows, cond):
                start, size = cond["searchResultPosition"], min(cond["maxResults"], fake.page or cond["maxResults"])
                chunk = rows[start:start + size]
                status = "NO MATCH" if not rows else "MORE" if start + len(chunk) < len(rows) else "OK"
                self._send(200, {outer: {"searchID": cond["searchID"], "responseStatusStrg": status,
                                         "numOfMatches": len(chunk), "totalMatches": len(rows), inner: chunk}})

            do_GET = do_POST = do_PUT = do_DELETE = _handle

        self._server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
        self.host, self.port = self._server.server_address

    def start(self):
        threading.Thread(target=self._server.serve_forever, daemon=True).start()
        return self

    def stop(self):
        self._server.shutdown()
        self._server.server_close()

    # --- what happens at the terminal
    def enroll(self, employee_no: str, name: str, valid: dict | None = None, **extra):
        """Somebody is added on the device itself, with a face; by default valid for ever."""
        self.users[employee_no] = {"employeeNo": employee_no, "name": name, "userType": "normal",
                                   "Valid": valid or {"enable": False}, "doorRight": "1",
                                   "RightPlan": [{"doorNo": 1, "planTemplateNo": "1"}], **extra}
        self.faces[employee_no] = "face-data"

    def would_open(self, employee_no: str, at: str) -> bool:
        user = self.users.get(employee_no)
        if not user or "1" not in user.get("doorRight", "").split(","):
            return False
        valid = user.get("Valid") or {}
        return not valid.get("enable") or valid["beginTime"] <= at <= valid["endTime"]

    def scan(self, employee_no: str, time: str, minor: int = 75):
        self.events.append({"major": 5, "minor": minor, "time": time, "employeeNoString": employee_no})
