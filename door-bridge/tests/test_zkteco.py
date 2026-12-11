import socket
import tempfile
import unittest
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

from bridge.adapters import zkteco as z
from bridge.adapters.base import AdapterError
from bridge.adapters.zkteco import ZkDevice
from bridge.api import ApiError
from bridge.sync import State, run_once
from tests.fake_zk_server import FakeZkServer
from tests.test_sync import FakeApi, ident, page

UTC = timezone.utc
FORBIDDEN = {18, 19, 14, 15, 1003}   # delete user / delete template / clear data / clear log / lock UI


def utc(y, m, d, h=0, mi=0):
    return datetime(y, m, d, h, mi, tzinfo=UTC)


class Clock:
    def __init__(self, now):
        self.now = now

    def __call__(self):
        return self.now


class PacketTests(unittest.TestCase):
    def test_connect_packet_matches_the_known_pyzk_bytes(self):
        pkt, nxt = z.pack_packet(z.CMD_CONNECT, 0, 65534)
        self.assertEqual(pkt.hex(), "5050827d08000000e80317fc00000000")
        self.assertEqual(nxt, 0)  # reply id wraps

    def test_checksum_of_odd_length_payload(self):
        # one byte 0x01: sum 1, ~1 = -2, +65535 = 65533
        self.assertEqual(z.checksum(b"\x01"), 65533)

    def test_commkey_known_vector(self):
        # key 0, session 0x1234, hand-derived from the pyzk algorithm
        self.assertEqual(z.make_commkey(0, 0x1234).hex(), "617d326b")

    def test_commkey_depends_on_key_and_session(self):
        self.assertNotEqual(z.make_commkey(1, 5), z.make_commkey(2, 5))
        # the low byte of the session id is replaced by the tick value in the protocol
        self.assertNotEqual(z.make_commkey(1, 0x105), z.make_commkey(1, 0x205))

    def test_time_roundtrip(self):
        t = datetime(2026, 12, 31, 23, 59, 58)
        self.assertEqual(z.decode_time(z.encode_time(t)), t)

    def test_names_are_cut_on_a_character_boundary(self):
        raw = z._fit("አበበ ቢቂላ", 8)
        self.assertEqual(len(raw), 8)
        raw.decode("utf-8")


class Base(unittest.TestCase):
    user_size, att_size, password = 72, 40, 0

    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.server = FakeZkServer(password=self.password, user_size=self.user_size,
                                   att_size=self.att_size).start()
        self.clock = Clock(utc(2026, 3, 5, 6, 0))
        self.dev = self.make()

    def make(self, **kw):
        args = dict(host=self.server.host, port=self.server.port, password=self.password, timeout=2,
                    tz_offset_minutes=180, state_file=str(Path(self.tmp.name) / "zkteco-state.json"),
                    clock=self.clock)
        args.update(kw)
        return ZkDevice(**args)

    def tearDown(self):
        self.dev.close()
        self.server.stop()
        self.tmp.cleanup()

    def assertSafe(self):
        self.assertFalse(FORBIDDEN & set(self.server.commands), "adapter sent a destructive command")


class UserTests(Base):
    def test_allow_creates_an_enabled_user_without_touching_templates(self):
        self.server.enroll(7, "7", "Old Name")
        before = dict(self.server.templates)
        self.dev.allow(7, "Abel Tesfaye", date(2026, 3, 31))
        self.dev.allow(12, "New Person", None)
        self.assertEqual(self.server.users[7].name, "Abel Tesfaye")
        self.assertTrue(self.server.users[7].enabled)
        self.assertEqual(self.server.users[12].user_id, "12")   # machine id -> user_id and uid
        self.assertEqual(self.server.users[12].uid, 12)
        self.assertEqual(self.server.templates, before)
        self.assertSafe()

    def test_deny_disables_but_keeps_the_user_and_template_then_reallow_enables(self):
        self.server.enroll(7, "7", "Abel")
        self.dev.allow(7, "Abel", None)
        self.dev.deny(7)
        self.assertFalse(self.server.users[7].enabled)
        self.assertIn(7, self.server.templates)
        self.dev.allow(7, "Abel", date(2026, 4, 30))
        self.assertTrue(self.server.users[7].enabled)
        self.assertSafe()

    def test_deny_of_someone_not_on_the_device_creates_nothing(self):
        self.dev.deny(99)
        self.assertEqual(self.server.users, {})
        self.assertNotIn(z.CMD_USER_WRQ, self.server.commands)

    def test_a_device_admin_keeps_their_level(self):
        self.server.enroll(1, "1", "Boss", priv=14)
        self.dev.deny(1)
        self.assertEqual(self.server.users[1].privilege, 14 | 1)
        self.dev.allow(1, "Boss", None)
        self.assertEqual(self.server.users[1].privilege, 14)

    def test_uid_mapping_is_stable_and_avoids_collisions(self):
        self.server.enroll(5, "ABC", "Someone else holding uid 5")
        self.dev.allow(5, "Machine five", None)
        mine = [u for u in self.server.users.values() if u.user_id == "5"]
        self.assertEqual(len(mine), 1)
        self.assertNotEqual(mine[0].uid, 5)
        self.assertEqual(self.server.users[5].user_id, "ABC")   # the other person was not overwritten
        self.dev.allow(5, "Machine five renamed", None)         # same slot next time
        mine = [u for u in self.server.users.values() if u.user_id == "5"]
        self.assertEqual([u.name for u in mine], ["Machine five renamed"])
        self.assertEqual(len(self.server.users), 2)

    def test_unchanged_user_is_not_rewritten(self):
        self.dev.allow(3, "Same", None)
        n = self.server.commands.count(z.CMD_USER_WRQ)
        self.dev.allow(3, "Same", None)
        self.assertEqual(self.server.commands.count(z.CMD_USER_WRQ), n)

    def test_firmware_that_ignores_the_disabled_flag_is_reported(self):
        self.dev.allow(3, "A", None)
        self.server.ignore_disable_flag = True
        with self.assertRaises(AdapterError):
            self.dev.deny(3)


class ExpiryTests(Base):
    def test_expired_user_is_disabled_by_maintain_without_any_backend(self):
        self.server.enroll(4, "4", "Dawit")
        self.dev.allow(4, "Dawit", date(2026, 3, 10))
        self.clock.now = utc(2026, 3, 10, 12)             # still the last valid day
        self.assertEqual(self.dev.maintain(), 0)
        self.assertTrue(self.server.users[4].enabled)
        self.clock.now = utc(2026, 3, 11, 12)
        self.assertEqual(self.dev.maintain(), 1)
        self.assertFalse(self.server.users[4].enabled)
        self.assertIn(4, self.server.templates)
        self.assertSafe()

    def test_expiry_uses_the_device_local_day(self):
        self.dev.allow(4, "Dawit", date(2026, 3, 10))
        self.clock.now = utc(2026, 3, 10, 20, 59)         # 23:59 in Ethiopia
        self.assertEqual(self.dev.maintain(), 0)
        self.clock.now = utc(2026, 3, 10, 21, 0)          # 00:00 on the 11th in Ethiopia
        self.assertEqual(self.dev.maintain(), 1)

    def test_allow_with_an_already_past_date_writes_a_disabled_user(self):
        self.dev.allow(4, "Late", date(2026, 3, 1))
        self.assertFalse(self.server.users[4].enabled)

    def test_expiry_survives_a_restart_via_the_sidecar(self):
        self.dev.allow(4, "Dawit", date(2026, 3, 10))
        self.dev.close()
        again = self.make()
        self.clock.now = utc(2026, 3, 12)
        self.assertEqual(again.maintain(), 1)
        self.assertFalse(self.server.users[4].enabled)
        again.close()

    def test_extending_the_date_reenables(self):
        self.dev.allow(4, "Dawit", date(2026, 3, 10))
        self.clock.now = utc(2026, 3, 12)
        self.dev.maintain()
        self.dev.allow(4, "Dawit", date(2026, 4, 10))
        self.assertTrue(self.server.users[4].enabled)

    def test_denied_person_enrolled_afterwards_is_disabled_on_the_next_pass(self):
        self.dev.deny(8)                                   # nothing on the device yet
        self.server.enroll(8, "8", "Walked in and was enrolled")
        self.assertEqual(self.dev.maintain(), 1)
        self.assertFalse(self.server.users[8].enabled)

    def test_people_the_backend_never_mentioned_are_left_alone(self):
        self.server.enroll(50, "50", "Local staff")
        self.assertEqual(self.dev.maintain(), 0)
        self.assertTrue(self.server.users[50].enabled)


class EventTests(Base):
    def test_timezone_translation_and_result_shape(self):
        self.server.scan("7", datetime(2026, 3, 5, 9, 30, 15), verify=1)   # device local, UTC+3
        self.server.scan("7", datetime(2026, 3, 5, 9, 31, 0), verify=15)
        evs = self.dev.read_events(None)
        self.assertEqual([e.machine_id for e in evs], [7, 7])
        self.assertEqual(evs[0].at, utc(2026, 3, 5, 6, 30) + timedelta(seconds=15))
        self.assertTrue(evs[0].allowed)
        self.assertEqual([e.reason for e in evs], ["fingerprint", "face"])

    def test_after_filters_old_events_and_nothing_is_resent(self):
        self.server.scan("7", datetime(2026, 3, 5, 9, 0, 0))
        self.server.scan("8", datetime(2026, 3, 5, 9, 5, 0))
        first = self.dev.read_events(None)
        self.assertEqual(len(first), 2)
        self.assertEqual(self.dev.read_events(first[-1].at), [])
        self.assertEqual(self.dev.read_events(first[-1].at), [])        # cached empty read
        self.server.scan("9", datetime(2026, 3, 5, 9, 10, 0))
        new = self.dev.read_events(first[-1].at)
        self.assertEqual([e.machine_id for e in new], [9])

    def test_events_come_back_oldest_first_and_non_numeric_ids_are_skipped(self):
        self.server.scan("9", datetime(2026, 3, 5, 10, 0, 0))
        self.server.scan("staff-x", datetime(2026, 3, 5, 9, 0, 0))
        self.server.scan("3", datetime(2026, 3, 5, 8, 0, 0))
        self.assertEqual([e.machine_id for e in self.dev.read_events(None)], [3, 9])


class VariantTests(unittest.TestCase):
    """The same flows against other record layouts and transfer styles."""

    def run_case(self, forced=0, **kw):
        with tempfile.TemporaryDirectory() as tmp:
            srv = FakeZkServer(**kw).start()
            dev = ZkDevice(srv.host, srv.port, 0, 2, 180, str(Path(tmp) / "s.json"),
                           clock=Clock(utc(2026, 3, 5, 6)), user_record_size=forced)
            try:
                for i in range(1, 40):
                    dev.allow(i, f"Person {i}", None)
                dev.deny(5)
                self.assertFalse(srv.users[5].enabled)
                self.assertTrue(srv.users[6].enabled)
                self.assertEqual(len(srv.users), 39)
                srv.scan("6", datetime(2026, 3, 5, 9, 0, 0))
                srv.scan("7", datetime(2026, 3, 5, 9, 1, 0))
                self.assertEqual([e.machine_id for e in dev.read_events(None)], [6, 7])
                self.assertFalse({18, 19, 14, 15} & set(srv.commands))
            finally:
                dev.close()
                srv.stop()

    def test_old_28_byte_users_and_8_byte_attendance(self):
        self.run_case(forced=28, user_size=28, att_size=8)

    def test_16_byte_attendance(self):
        self.run_case(att_size=16)

    def test_data_returned_directly(self):
        self.run_case(direct_data=True)

    def test_data_split_over_many_packets(self):
        self.run_case(chunk=100)


class AuthTests(unittest.TestCase):
    def test_comm_key_is_used_and_a_wrong_one_fails_without_leaking_it(self):
        with tempfile.TemporaryDirectory() as tmp:
            srv = FakeZkServer(password=482913).start()
            try:
                good = ZkDevice(srv.host, srv.port, 482913, 2, state_file=str(Path(tmp) / "a.json"))
                self.assertTrue(good.ping())
                good.close()
                bad = ZkDevice(srv.host, srv.port, 111111, 2, state_file=str(Path(tmp) / "b.json"))
                with self.assertRaises(AdapterError) as cm:
                    bad.allow(1, "x", None)
                self.assertNotIn("111111", str(cm.exception))
                self.assertIn("comm key", str(cm.exception))
                bad.close()
            finally:
                srv.stop()


class OfflineTests(Base):
    def test_unreachable_device_raises_adapter_error(self):
        s = socket.socket()
        s.bind(("127.0.0.1", 0))
        port = s.getsockname()[1]
        s.close()                                           # nothing listens here now
        dev = self.make(port=port, timeout=0.5)
        for call in (lambda: dev.allow(1, "A", None), dev.maintain, lambda: dev.read_events(None)):
            with self.assertRaises(AdapterError):
                call()
        self.assertFalse(dev.ping())

    def test_reconnects_after_the_connection_is_reset(self):
        self.dev.allow(1, "A", None)
        self.dev._sock.close()               # simulate a dead connection
        self.dev.allow(2, "B", None)
        self.assertIn(2, self.server.users)

    def test_recovers_when_a_connection_attempt_is_refused_once(self):
        self.server.fail_connect = 1
        self.dev.allow(1, "A", None)
        self.assertIn(1, self.server.users)

    def test_sync_loop_treats_a_dead_device_as_offline_and_keeps_the_cursor(self):
        api = FakeApi()
        api.pages = [page(ident(1))]
        state = State(str(Path(self.tmp.name) / "bridge.json"))
        self.server.fail_connect = 10
        res = run_once(api, self.dev, state)
        self.assertFalse(res["device_online"])
        self.assertIsNone(state.cursor)
        self.server.fail_connect = 0
        api.pages = [page(ident(1))]
        res = run_once(api, self.dev, state)
        self.assertTrue(res["device_online"])
        self.assertIn(1, self.server.users)

    def test_expiry_still_enforced_when_the_backend_is_down(self):
        api = FakeApi()
        api.pages = [page(ident(1, until="2026-03-10"))]
        state = State(str(Path(self.tmp.name) / "bridge.json"))
        run_once(api, self.dev, state)
        self.assertTrue(self.server.users[1].enabled)
        api.fail_with = ApiError(0, "network down")
        self.clock.now = utc(2026, 3, 20)
        res = run_once(api, self.dev, state)
        self.assertFalse(res["online"])
        self.assertFalse(self.server.users[1].enabled)


if __name__ == "__main__":
    unittest.main()
