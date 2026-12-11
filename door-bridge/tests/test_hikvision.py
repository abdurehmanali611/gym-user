import tempfile
import unittest
from datetime import date, datetime, timezone
from pathlib import Path

from bridge.adapters.base import AdapterError
from bridge.adapters.hikvision import HikvisionDevice
from bridge.sync import State, run_once
from tests.fake_hik_server import FakeHikServer
from tests.test_sync import FakeApi, ident, page

UTC = timezone.utc
MARCH = "2026-03-10T12:00:00"
APRIL = "2026-04-02T12:00:00"


class Base(unittest.TestCase):
    page_size = None

    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.server = FakeHikServer(page=self.page_size).start()
        self.now = datetime(2026, 3, 5, 6, 0, tzinfo=UTC)
        self.ticks = 0.0
        self.dev = self.make()

    def make(self, **kw):
        args = dict(host=self.server.host, port=self.server.port, password="test-only", timeout=2,
                    state_file=str(Path(self.tmp.name) / "hikvision-state.json"),
                    clock=lambda: self.now, monotonic=lambda: self.ticks)
        args.update(kw)
        return HikvisionDevice(**args)

    def tearDown(self):
        self.server.stop()
        self.tmp.cleanup()
        self.assertFalse([c for c in self.server.calls if c[0] == "DELETE" or "Delete" in c[1]],
                         "adapter sent a destructive command")


class PeopleTests(Base):
    def test_allow_creates_a_person_valid_until_the_end_of_the_day(self):
        self.dev.allow(7, "Abel Tesfaye", date(2026, 3, 31))
        self.assertEqual(self.server.users["7"]["name"], "Abel Tesfaye")
        self.assertTrue(self.server.would_open("7", "2026-03-31T23:00:00"))
        self.assertFalse(self.server.would_open("7", APRIL))        # expiry holds with no bridge

    def test_no_end_date_stays_open(self):
        self.dev.allow(7, "Abel", None)
        self.assertTrue(self.server.would_open("7", "2030-01-01T00:00:00"))

    def test_deny_closes_access_and_keeps_the_face(self):
        self.server.enroll("7", "Abel")
        self.dev.deny(7)
        self.assertFalse(self.server.would_open("7", MARCH))
        self.assertEqual(self.server.faces["7"], "face-data")
        self.dev.allow(7, "Abel", date(2026, 3, 31))
        self.assertTrue(self.server.would_open("7", MARCH))

    def test_denying_an_unknown_person_creates_nothing(self):
        self.dev.deny(9)
        self.assertEqual(self.server.users, {})

    def test_unchanged_person_is_not_written_again(self):
        self.dev.allow(7, "Abel", date(2026, 3, 31))
        self.server.calls.clear()
        self.dev.allow(7, "Abel", date(2026, 3, 31))
        self.assertEqual([c for c in self.server.calls if "Search" not in c[1]], [])

    def test_a_user_type_and_other_doors_set_at_the_terminal_survive(self):
        self.server.enroll("7", "Abel", doorRight="2", userType="visitor",
                           RightPlan=[{"doorNo": 2, "planTemplateNo": "3"}])
        self.dev.allow(7, "Abel", date(2026, 3, 31))
        user = self.server.users["7"]
        self.assertEqual((user["userType"], user["doorRight"]), ("visitor", "2,1"))
        self.assertEqual([p["doorNo"] for p in user["RightPlan"]], [2, 1])

    def test_long_names_are_cut_on_a_character_boundary(self):
        self.dev.allow(7, "አበበ " * 40, None)
        self.assertLessEqual(len(self.server.users["7"]["name"].encode()), 128)

    def test_a_device_that_ignores_the_period_fails_loudly(self):
        self.server.enroll("7", "Abel")
        self.server.ignore_validity = True
        with self.assertRaises(AdapterError):
            self.dev.deny(7)


class MaintainTests(Base):
    page_size = 2

    def test_someone_enrolled_after_being_denied_is_closed(self):
        self.dev.deny(7)
        for n in ("1", "2", "3"):
            self.server.enroll(n, "Other")
        self.server.enroll("7", "Abel")                   # added at the terminal: valid for ever
        self.assertEqual(self.dev.maintain(), 1)
        self.assertFalse(self.server.would_open("7", MARCH))
        self.assertTrue(self.server.would_open("1", MARCH))  # people we know nothing about are left alone
        self.assertEqual(self.dev.maintain(), 0)

    def test_a_longer_period_set_by_hand_is_shortened_and_never_extended(self):
        self.dev.allow(7, "Abel", date(2026, 3, 31))
        self.server.users["7"]["Valid"]["endTime"] = "2030-01-01T00:00:00"
        self.assertEqual(self.dev.maintain(), 1)
        self.assertEqual(self.server.users["7"]["Valid"]["endTime"], "2026-03-31T23:59:59")
        self.server.users["7"]["Valid"]["endTime"] = "2026-03-01T00:00:00"
        self.assertEqual(self.dev.maintain(), 0)

    def test_what_was_denied_is_remembered_across_restarts(self):
        self.dev.deny(7)
        self.server.enroll("7", "Abel")
        self.assertEqual(self.make().maintain(), 1)


class EventTests(Base):
    page_size = 2

    def test_scans_are_read_in_order_with_results_and_noise_is_skipped(self):
        self.server.scan("7", "2026-03-05T08:00:00+03:00", 75)
        self.server.scan("7", "2026-03-05T08:05:00+03:00", 38)
        self.server.scan("8", "2026-03-05T08:10:00+03:00", 8)
        self.server.scan("", "2026-03-05T08:11:00+03:00", 75)      # nobody
        self.server.scan("7", "2026-03-05T08:12:00+03:00", 21)     # door sensor
        events = self.dev.read_events(None)
        self.assertEqual([(e.machine_id, e.allowed, e.reason) for e in events],
                         [(7, True, "face"), (7, True, "fingerprint"), (8, False, "expired")])
        self.assertEqual(events[0].at, datetime(2026, 3, 5, 5, 0, tzinfo=UTC))
        self.assertEqual([e.machine_id for e in self.dev.read_events(events[1].at)], [8])
        self.assertEqual(self.dev.read_events(events[2].at), [])


class ConnectionTests(Base):
    def test_one_challenge_is_reused_and_a_stale_one_is_renewed(self):
        self.dev.allow(7, "Abel", None)
        self.server.nonce = "a-new-nonce"
        self.dev.deny(7)
        self.assertFalse(self.server.would_open("7", MARCH))
        self.assertEqual(self.server.failed_logins, 0)

    def test_a_wrong_password_is_tried_once_then_left_alone(self):
        dev = self.make(password="wrong")
        with self.assertRaisesRegex(AdapterError, "rejected the login") as caught:
            dev.allow(7, "Abel", None)
        self.assertNotIn("wrong", str(caught.exception))
        with self.assertRaises(AdapterError):
            dev.maintain()
        self.assertEqual(self.server.failed_logins, 1)     # the account must not get locked
        self.ticks += 16 * 60
        with self.assertRaises(AdapterError):
            dev.maintain()
        self.assertEqual(self.server.failed_logins, 2)

    def test_unreachable_device_is_an_adapter_error(self):
        dev = self.make(port=1)
        with self.assertRaisesRegex(AdapterError, "offline"):
            dev.allow(7, "Abel", None)
        self.assertFalse(dev.ping())

    def test_probe_reports_the_device(self):
        info = self.dev.probe()
        self.assertEqual((info["model"], info["serial"], info["people"]), ("DS-K1T-FAKE", "FAKE123", 0))
        self.assertNotIn("test-only", str(info))

    def test_a_whole_sync_pass(self):
        api, state = FakeApi(), State(str(Path(self.tmp.name) / "state.json"))
        api.pages = [page(ident(1), ident(2, allowed=False))]
        self.server.enroll("2", "Late payer")
        self.server.scan("1", "2026-03-05T08:00:00+03:00")
        result = run_once(api, self.dev, state)
        self.assertEqual((result["applied"], result["events"], result["device_online"]), (2, 1, True))
        self.assertTrue(self.server.would_open("1", MARCH))
        self.assertFalse(self.server.would_open("2", MARCH))
        self.assertEqual(api.sent[0]["result"], "allow")


if __name__ == "__main__":
    unittest.main()
