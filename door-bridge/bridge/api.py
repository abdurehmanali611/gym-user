"""Thin client for the gym backend's bridge endpoints."""
from __future__ import annotations

import json
import urllib.error
import urllib.parse
import urllib.request


class ApiError(Exception):
    def __init__(self, status: int, message: str):
        super().__init__(f"{status}: {message}")
        self.status = status


class GymApi:
    def __init__(self, base_url: str, token: str, timeout: int = 15):
        self.base, self.token, self.timeout = base_url.rstrip("/"), token, timeout

    def _call(self, method: str, path: str, body: dict | None = None):
        data = json.dumps(body).encode() if body is not None else None
        req = urllib.request.Request(self.base + path, data=data, method=method, headers={
            "Authorization": f"Bridge {self.token}", "Content-Type": "application/json"})
        try:
            with urllib.request.urlopen(req, timeout=self.timeout) as resp:
                return json.loads(resp.read() or b"{}")
        except urllib.error.HTTPError as e:
            raise ApiError(e.code, e.read().decode(errors="replace")[:200])
        except (urllib.error.URLError, TimeoutError, OSError) as e:
            raise ApiError(0, f"network: {e}")

    def allow_list(self, cursor: str | None = None, full: bool = False) -> dict:
        q = {}
        if cursor and not full:
            q["since"] = cursor
        if full:
            q["full"] = "1"
        return self._call("GET", "/bridge/allow-list/" + ("?" + urllib.parse.urlencode(q) if q else ""))

    def send_events(self, events: list[dict]) -> dict:
        return self._call("POST", "/bridge/events/", {"events": events})

    def heartbeat(self) -> dict:
        return self._call("POST", "/bridge/heartbeat/", {})
