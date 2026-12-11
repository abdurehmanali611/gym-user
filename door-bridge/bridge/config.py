"""Bridge settings, read from environment variables (or a .env file next to it)."""
from __future__ import annotations

import os
from dataclasses import dataclass, field
from pathlib import Path


def _load_dotenv(path: Path):
    if not path.exists():
        return
    for line in path.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        k, v = line.split("=", 1)
        os.environ.setdefault(k.strip(), v.strip().strip('"').strip("'"))


def _num(name: str, default, cast=int):
    raw = os.environ.get(name, "").strip()
    if not raw:
        return default
    try:
        return cast(raw)
    except ValueError:
        raise SystemExit(f"{name} must be a number.")  # value not echoed (may be the comm key)


@dataclass(frozen=True)
class Config:
    api_url: str           # e.g. https://gym.example.com/api  (no trailing slash)
    token: str = field(repr=False)  # the device token shown once when the device was created
    adapter: str = "simulated"
    poll_seconds: int = 30
    state_file: str = "bridge-state.json"
    device_host: str = ""  # LAN address of the device (vendor adapters)
    device_port: int = 0
    device_password: str = field(default="", repr=False)
    # ZKTeco adapter (BRIDGE_ADAPTER=zkteco)
    zk_host: str = ""
    zk_port: int = 4370
    zk_password: int = field(default=0, repr=False)   # comm key; never logged
    zk_timeout: float = 5.0
    zk_timezone_offset_minutes: int = 180             # device clock zone vs UTC (Ethiopia = +180)
    zk_state_file: str = "zkteco-state.json"
    zk_user_record_size: int = 0                      # 0 = auto-detect (28 or 72)
    # Hikvision adapter (BRIDGE_ADAPTER=hikvision)
    hik_host: str = ""
    hik_port: int = 80
    hik_username: str = "admin"
    hik_password: str = field(default="", repr=False)  # never logged
    hik_timeout: float = 8.0
    hik_timezone_offset_minutes: int = 180
    hik_state_file: str = "hikvision-state.json"
    hik_door_no: int = 1
    hik_plan_template: str = "1"

    @staticmethod
    def from_env(env_file: str | None = ".env", require_api: bool = True) -> "Config":
        if env_file:
            _load_dotenv(Path(env_file))
        api = os.environ.get("GYM_API_URL", "").rstrip("/")
        token = os.environ.get("BRIDGE_TOKEN", "")
        if require_api and (not api or not token):
            raise SystemExit("Set GYM_API_URL and BRIDGE_TOKEN (see README).")
        return Config(
            api_url=api, token=token, adapter=os.environ.get("BRIDGE_ADAPTER", "simulated"),
            poll_seconds=int(os.environ.get("POLL_SECONDS", "30")),
            state_file=os.environ.get("STATE_FILE", "bridge-state.json"),
            device_host=os.environ.get("DEVICE_HOST", ""), device_port=int(os.environ.get("DEVICE_PORT", "0")),
            device_password=os.environ.get("DEVICE_PASSWORD", ""),
            zk_host=os.environ.get("ZK_HOST", ""), zk_port=_num("ZK_PORT", 4370),
            zk_password=_num("ZK_PASSWORD", 0), zk_timeout=_num("ZK_TIMEOUT", 5.0, float),
            zk_timezone_offset_minutes=_num("ZK_TIMEZONE_OFFSET_MINUTES", 180),
            zk_state_file=os.environ.get("ZK_STATE_FILE", "zkteco-state.json"),
            zk_user_record_size=_num("ZK_USER_RECORD_SIZE", 0),
            hik_host=os.environ.get("HIK_HOST", ""), hik_port=_num("HIK_PORT", 80),
            hik_username=os.environ.get("HIK_USERNAME", "") or "admin",
            hik_password=os.environ.get("HIK_PASSWORD", ""), hik_timeout=_num("HIK_TIMEOUT", 8.0, float),
            hik_timezone_offset_minutes=_num("HIK_TIMEZONE_OFFSET_MINUTES", 180),
            hik_state_file=os.environ.get("HIK_STATE_FILE", "hikvision-state.json"),
            hik_door_no=_num("HIK_DOOR_NO", 1), hik_plan_template=os.environ.get("HIK_PLAN_TEMPLATE", "") or "1",
        )
