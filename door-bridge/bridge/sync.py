"""The sync loop: backend allow-list -> device, device scans -> backend."""
from __future__ import annotations

import json
import logging
import os
import time
from datetime import date, datetime, timezone
from pathlib import Path

from .adapters.base import AdapterError, DeviceAdapter
from .api import ApiError, GymApi

log = logging.getLogger("bridge")
BATCH = 200


class State:
    """Survives restarts: where we are in the allow-list and in the device's events."""

    def __init__(self, path: str):
        self.path = Path(path)
        self.cursor: str | None = None
        self.event_marker: str | None = None
        if self.path.exists():
            raw = json.loads(self.path.read_text(encoding="utf-8"))
            self.cursor, self.event_marker = raw.get("cursor"), raw.get("event_marker")

    def save(self):
        tmp = self.path.with_suffix(".tmp")
        tmp.write_text(json.dumps({"cursor": self.cursor, "event_marker": self.event_marker}), encoding="utf-8")
        os.replace(tmp, self.path)


def _parse_date(value: str | None) -> date | None:
    return date.fromisoformat(value) if value else None


def sync_allow_list(api: GymApi, device: DeviceAdapter, state: State) -> int:
    """Apply changes since the last cursor. A first run (no cursor) fetches the
    full list. Returns how many identities were applied. The cursor only moves
    after the whole page was written to the device, so a crash re-applies it."""
    applied = 0
    while True:
        data = api.allow_list(state.cursor, full=state.cursor is None)
        if data.get("frozen"):
            log.info("Branch is locked: leaving the device on its last synced list.")
            return applied
        for ident in data["identities"]:
            if ident["allowed"]:
                device.allow(ident["machine_id"], ident.get("name", ""), _parse_date(ident.get("valid_until")))
            else:
                device.deny(ident["machine_id"])
            applied += 1
        if data.get("cursor"):
            state.cursor = data["cursor"]
            state.save()
        if not data.get("more"):
            return applied


def push_events(api: GymApi, device: DeviceAdapter, state: State) -> int:
    """Send new device scans. The marker advances only after the backend accepted them."""
    after = datetime.fromisoformat(state.event_marker) if state.event_marker else None
    events = device.read_events(after)
    sent = 0
    for i in range(0, len(events), BATCH):
        chunk = events[i:i + BATCH]
        api.send_events([{
            "machine_id": e.machine_id, "result": "allow" if e.allowed else "deny",
            "at": e.at.astimezone(timezone.utc).isoformat(), "reason": e.reason} for e in chunk])
        state.event_marker = chunk[-1].at.astimezone(timezone.utc).isoformat()
        state.save()
        sent += len(chunk)
    return sent


def run_once(api: GymApi, device: DeviceAdapter, state: State) -> dict:
    """One pass. Network problems never raise: the device keeps working offline."""
    result = {"applied": 0, "events": 0, "online": True, "device_online": True}
    try:
        # Device-side housekeeping (e.g. disabling expired users) must not depend on the backend.
        try:
            device.maintain()
        except AdapterError as e:
            result["device_online"] = False
            log.warning("Door device problem (%s). Will retry next pass.", e)
        api.heartbeat()
        result["applied"] = sync_allow_list(api, device, state)
        result["events"] = push_events(api, device, state)
    except AdapterError as e:
        result["device_online"] = False
        log.warning("Door device offline or refusing commands (%s). Allow-list cursor not advanced; retrying next pass.", e)
    except ApiError as e:
        result["online"] = e.status != 0
        log.warning("Sync problem (%s). The device keeps its current list.", e)
        if e.status == 401:
            log.error("The device token was rejected. Ask the manager to rotate it.")
    return result


def run_forever(api: GymApi, device: DeviceAdapter, state: State, poll_seconds: int):
    log.info("Bridge started; polling every %ss.", poll_seconds)
    while True:
        run_once(api, device, state)
        time.sleep(poll_seconds)
