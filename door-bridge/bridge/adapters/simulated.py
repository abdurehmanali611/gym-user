"""A pretend device for development and tests. Keeps its state in a JSON file so
you can watch the allow-list change and inject scans with `scan()`."""
from __future__ import annotations

import json
from datetime import date, datetime, timezone
from pathlib import Path

from .base import DeviceAdapter, ScanEvent


class SimulatedDevice(DeviceAdapter):
    def __init__(self, path: str | None = None):
        self.path = Path(path) if path else None
        self.users: dict[int, dict] = {}
        self.events: list[ScanEvent] = []
        if self.path and self.path.exists():
            raw = json.loads(self.path.read_text(encoding="utf-8"))
            self.users = {int(k): v for k, v in raw.get("users", {}).items()}

    def _save(self):
        if self.path:
            self.path.write_text(json.dumps({"users": self.users}, indent=2), encoding="utf-8")

    def allow(self, machine_id, name, valid_until):
        self.users[machine_id] = {"name": name, "enabled": True,
                                  "valid_until": valid_until.isoformat() if valid_until else None}
        self._save()

    def deny(self, machine_id):
        user = self.users.setdefault(machine_id, {"name": "", "valid_until": None})
        user["enabled"] = False
        self._save()

    def read_events(self, after):
        return [e for e in self.events if after is None or e.at > after]

    # --- test helpers: what a person standing at the door would cause
    def would_open(self, machine_id: int, today: date | None = None) -> bool:
        u = self.users.get(machine_id)
        if not u or not u["enabled"]:
            return False
        if u["valid_until"] and (today or date.today()).isoformat() > u["valid_until"]:
            return False
        return True

    def scan(self, machine_id: int, at: datetime | None = None, today: date | None = None) -> ScanEvent:
        opened = self.would_open(machine_id, today)
        ev = ScanEvent(machine_id, at or datetime.now(timezone.utc), opened, "" if opened else "denied")
        self.events.append(ev)
        return ev
