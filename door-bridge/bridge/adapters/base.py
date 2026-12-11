"""What a door device must offer. One adapter per vendor (ZKTeco, Hikvision,
Suprema, ...). The device keeps the biometric templates; the bridge only ever
handles machine IDs, names and validity dates."""
from __future__ import annotations

from abc import ABC, abstractmethod
from dataclasses import dataclass
from datetime import date, datetime


class AdapterError(Exception):
    """The device could not be reached or refused a command. The sync loop treats it
    as "device offline": it logs, leaves the cursor where it was and tries next pass."""


@dataclass(frozen=True)
class ScanEvent:
    machine_id: int
    at: datetime            # timezone-aware
    allowed: bool
    reason: str = ""


class DeviceAdapter(ABC):
    @abstractmethod
    def allow(self, machine_id: int, name: str, valid_until: date | None) -> None:
        """Let this ID through until the end of `valid_until` (None: no end date).
        Must set the validity period ON THE DEVICE when it supports one, so expiry
        still works if the internet or this bridge is down. Must keep any enrolled
        template so a later re-allow needs no new enrollment."""

    @abstractmethod
    def deny(self, machine_id: int) -> None:
        """Stop letting this ID through (keep the template)."""

    @abstractmethod
    def read_events(self, after: datetime | None) -> list[ScanEvent]:
        """Scans recorded by the device after `after` (oldest first)."""

    def ping(self) -> bool:
        return True

    def maintain(self) -> int:
        """Called at the start of every sync pass, even when the backend is unreachable.
        Adapters that enforce expiry themselves do it here. Returns how many changed."""
        return 0

    def probe(self) -> dict:
        """Device info for installers (`--probe`)."""
        return {"adapter": type(self).__name__}
