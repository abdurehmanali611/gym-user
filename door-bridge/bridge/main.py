"""Entry point:  python -m bridge.main [--once]"""
from __future__ import annotations

import argparse
import logging

from .adapters.base import AdapterError, DeviceAdapter
from .api import GymApi
from .config import Config
from .sync import State, run_forever, run_once


def build_adapter(cfg: Config) -> DeviceAdapter:
    if cfg.adapter == "simulated":
        from .adapters.simulated import SimulatedDevice
        return SimulatedDevice("simulated-device.json")
    if cfg.adapter == "zkteco":
        from .adapters.zkteco import ZkDevice
        if not cfg.zk_host:
            raise SystemExit("Set ZK_HOST to the door terminal's LAN address (see README).")
        return ZkDevice(cfg.zk_host, cfg.zk_port, cfg.zk_password, cfg.zk_timeout,
                        cfg.zk_timezone_offset_minutes, cfg.zk_state_file,
                        user_record_size=cfg.zk_user_record_size)
    if cfg.adapter == "hikvision":
        from .adapters.hikvision import HikvisionDevice
        if not cfg.hik_host or not cfg.hik_password:
            raise SystemExit("Set HIK_HOST and HIK_PASSWORD for the door terminal (see README).")
        return HikvisionDevice(cfg.hik_host, cfg.hik_port, cfg.hik_username, cfg.hik_password, cfg.hik_timeout,
                               cfg.hik_timezone_offset_minutes, cfg.hik_state_file,
                               door_no=cfg.hik_door_no, plan_template=cfg.hik_plan_template)
    raise SystemExit(f"Unknown BRIDGE_ADAPTER '{cfg.adapter}'. Available: simulated, zkteco, hikvision.")


def main():
    parser = argparse.ArgumentParser(description="Gym door bridge")
    parser.add_argument("--once", action="store_true", help="sync one time and exit")
    parser.add_argument("--probe", action="store_true",
                        help="connect to the device, print its info and exit (needs no backend settings)")
    parser.add_argument("--env", default=".env")
    args = parser.parse_args()
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
    cfg = Config.from_env(args.env, require_api=not args.probe)
    if args.probe:
        try:
            for key, value in build_adapter(cfg).probe().items():
                print(f"{key}: {value}")
        except AdapterError as e:
            raise SystemExit(f"Probe failed: {e}")
        return
    api, device, state = GymApi(cfg.api_url, cfg.token), build_adapter(cfg), State(cfg.state_file)
    if args.once:
        print(run_once(api, device, state))
    else:
        run_forever(api, device, state, cfg.poll_seconds)


if __name__ == "__main__":
    main()
