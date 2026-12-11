"""A fake ZKTeco terminal: a local TCP server that speaks enough of the ZK protocol for
the adapter (connect/auth, options, free sizes, user table, attendance log, user write).

Run it by hand to try the bridge without hardware:
    python -m tests.fake_zk_server --port 4370 [--password 123]
"""
from __future__ import annotations

import argparse
import socketserver
import struct
import threading
import time
from datetime import datetime

from bridge.adapters import zkteco as z


class FakeZkServer:
    def __init__(self, password: int = 0, user_size: int = 72, att_size: int = 40,
                 direct_data: bool = False, chunk: int = 0, ignore_disable_flag: bool = False,
                 host: str = "127.0.0.1", port: int = 0):
        self.password, self.user_size, self.att_size = password, user_size, att_size
        self.direct_data = direct_data          # answer PREPARE_BUFFER with CMD_DATA straight away
        self.chunk = chunk                      # >0: split each chunk reply into several DATA packets
        self.ignore_disable_flag = ignore_disable_flag  # firmware that drops our privilege bit
        self.users: dict[int, z.ZkUser] = {}    # uid -> user
        self.templates: dict[int, bytes] = {}   # uid -> opaque biometric blob (must never change)
        self.attendance: list[tuple[str, int, datetime]] = []  # (user_id, verify, device-local time)
        self.device_time = datetime(2026, 3, 5, 9, 30, 0)
        self.commands: list[int] = []           # every command code received, for assertions
        self.fail_connect = 0                   # refuse (close) this many incoming connections
        self.drop_after = None                  # close the socket after N more commands
        self.connections = 0
        self._srv = socketserver.ThreadingTCPServer((host, port), self._handler())
        self._srv.daemon_threads = True
        self.host, self.port = self._srv.server_address
        self._thread = threading.Thread(target=self._srv.serve_forever, kwargs={"poll_interval": 0.02}, daemon=True)

    # --- helpers for tests
    def enroll(self, uid: int, user_id: str, name: str = "", priv: int = 0):
        self.users[uid] = z.ZkUser(uid, user_id, name, priv)
        self.templates[uid] = b"FINGERPRINT-TEMPLATE-%d" % uid

    def scan(self, user_id: str, at: datetime, verify: int = 1):
        self.attendance.append((user_id, verify, at))

    def start(self):
        self._thread.start()
        return self

    def stop(self):
        self._srv.shutdown()
        self._srv.server_close()

    # --- protocol
    def _user_bytes(self) -> bytes:
        body = b"".join(u.pack(self.user_size) for u in self.users.values())
        return struct.pack("<I", len(body)) + body

    def _att_bytes(self) -> bytes:
        out = b""
        for i, (uid, verify, at) in enumerate(self.attendance):
            t = z.encode_time(at)
            if self.att_size == 40:
                out += struct.pack("<H24sB4sB8s", i + 1, uid.encode(), verify, struct.pack("<I", t), 0, b"")
            elif self.att_size == 16:
                out += struct.pack("<I4sBB2sI", int(uid), struct.pack("<I", t), verify, 0, b"", 0)
            else:
                out += struct.pack("<HBBI", int(uid), verify, 0, t)
        return struct.pack("<I", len(out)) + out

    def _handler(self):
        outer = self

        class Handler(socketserver.BaseRequestHandler):
            def handle(self):
                outer.connections += 1
                if outer.fail_connect > 0:
                    outer.fail_connect -= 1
                    return
                self.session = 0x1234
                self.request.setsockopt(__import__("socket").IPPROTO_TCP, __import__("socket").TCP_NODELAY, 1)
                self.authed = False
                self.buffer = b""
                try:
                    while True:
                        pkt = self._recv()
                        if pkt is None:
                            return
                        if outer.drop_after is not None:
                            if outer.drop_after <= 0:
                                return
                            outer.drop_after -= 1
                        if not self._serve(*pkt):
                            return
                except OSError:
                    return

            def _recv_exact(self, n):
                buf = b""
                while len(buf) < n:
                    c = self.request.recv(n - len(buf))
                    if not c:
                        return None
                    buf += c
                return buf

            def _recv(self):
                top = self._recv_exact(8)
                if top is None:
                    return None
                body = self._recv_exact(struct.unpack("<I", top[4:])[0])
                if body is None:
                    return None
                cmd, _chk, session, reply = z._HDR.unpack(body[:8])
                return cmd, session, reply, body[8:]

            def _reply(self, code, reply, data=b""):
                body = z._HDR.pack(code, 0, self.session, reply) + data
                self.request.sendall(z.MAGIC + struct.pack("<I", len(body)) + body)

            def _serve(self, cmd, session, reply, data):
                outer.commands.append(cmd)
                ok = lambda d=b"": self._reply(z.CMD_ACK_OK, reply, d) or True
                if cmd == z.CMD_CONNECT:
                    if outer.password:
                        self._reply(z.CMD_ACK_UNAUTH, reply)
                    else:
                        self.authed = True
                        ok()
                    return True
                if cmd == z.CMD_AUTH:
                    if data == z.make_commkey(outer.password, self.session):
                        self.authed = True
                        return ok()
                    self._reply(z.CMD_ACK_UNAUTH, reply)
                    return True
                if cmd == z.CMD_EXIT:
                    ok()
                    return False
                if not self.authed:
                    self._reply(z.CMD_ACK_UNAUTH, reply)
                    return True
                if cmd == z.CMD_OPTIONS_RRQ:
                    name = data.split(b"\x00")[0].decode()
                    values = {"~SerialNumber": "FAKE0001", "~DeviceName": "SpeedFace-V5L",
                              "~Platform": "ZMM220_TFT", "~UserExtFmt": "1"}
                    return ok(f"{name}={values.get(name, '')}".encode() + b"\x00")
                if cmd == z.CMD_GET_VERSION:
                    return ok(b"Ver 8.0.4.5 Jan 1 2024\x00")
                if cmd == z.CMD_GET_TIME:
                    return ok(struct.pack("<I", z.encode_time(outer.device_time)))
                if cmd == z.CMD_GET_FREE_SIZES:
                    f = [0] * 20
                    f[4], f[6], f[8] = len(outer.users), len(outer.templates), len(outer.attendance)
                    f[14], f[15], f[16] = 3000, 3000, 100000
                    return ok(struct.pack("<20i", *f) + struct.pack("<3i", 2, 0, 0))
                if cmd == z.CMD_PREPARE_BUFFER:
                    _flag, what, _fct, _ext = struct.unpack("<bhii", data)
                    self.buffer = outer._user_bytes() if what == z.CMD_USERTEMP_RRQ else \
                        outer._att_bytes() if what == z.CMD_ATTLOG_RRQ else b""
                    if outer.direct_data:
                        self._reply(z.CMD_DATA, reply, self.buffer)
                        return True
                    return ok(b"\x00" + struct.pack("<I", len(self.buffer)))
                if cmd == z.CMD_READ_BUFFER:
                    start, size = struct.unpack("<ii", data)
                    piece = self.buffer[start:start + size]
                    self._reply(z.CMD_PREPARE_DATA, reply, struct.pack("<I", len(piece)))
                    step = outer.chunk or max(len(piece), 1)
                    for i in range(0, len(piece), step):
                        self._reply(z.CMD_DATA, reply, piece[i:i + step])
                    return ok()
                if cmd == z.CMD_FREE_DATA:
                    return ok()
                if cmd == z.CMD_USER_WRQ:
                    # Writing a user must keep that uid's biometric template untouched.
                    if outer.user_size == 72:
                        uid, priv, pw, name, card, group, user_id = z._USER72.unpack(data)
                    else:
                        uid, priv, pw, name, _p, _sep, group, user_id = z._USER28.unpack(data)
                        user_id = str(user_id).encode()
                    if outer.ignore_disable_flag:
                        priv &= ~z.PRIV_DISABLED_BIT
                    outer.users[uid] = z.ZkUser(uid, z._text(user_id) if outer.user_size == 72 else user_id.decode(),
                                                z._text(name), priv, pw.rstrip(b"\x00"),
                                                card if outer.user_size == 72 else 0,
                                                group.rstrip(b"\x00") if outer.user_size == 72 else str(group).encode())
                    return ok()
                if cmd == z.CMD_REFRESHDATA:
                    return ok()
                self._reply(z.CMD_ACK_ERROR, reply)
                return True

        return Handler


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--port", type=int, default=4370)
    ap.add_argument("--password", type=int, default=0)
    a = ap.parse_args()
    srv = FakeZkServer(password=a.password, port=a.port).start()
    srv.enroll(1, "1", "Test Person")
    print(f"fake ZK terminal on {srv.host}:{srv.port} (Ctrl+C to stop)")
    try:
        while True:
            time.sleep(1)
    except KeyboardInterrupt:
        srv.stop()
