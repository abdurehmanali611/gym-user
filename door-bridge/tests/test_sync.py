import tempfile
import unittest
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

from bridge.adapters.simulated import SimulatedDevice
from bridge.api import ApiError
from bridge.sync import State, push_events, run_once, sync_allow_list


class FakeApi:
    def __init__(self):
        self.pages = []       # list of responses to return, one per allow_list call
        self.calls = []
        self.sent = []
        self.fail_with = None

    def heartbeat(self):
        if self.fail_with:
            raise self.fail_with
        return {"status": "ok"}

    def allow_list(self, cursor=None, full=False):
        self.calls.append((cursor, full))
        if self.fail_with:
            raise self.fail_with
        return self.pages.pop(0)

    def send_events(self, events):
        if self.fail_with:
            raise self.fail_with
        self.sent.extend(events)
        return {"stored": len(events)}


def page(*idents, cursor="2026-03-01T00:00:00.000000Z", frozen=False, more=False):
    return {"frozen": frozen, "cursor": cursor, "more": more, "identities": list(idents)}


def ident(mid, allowed=True, until="2026-03-31", name="Abel"):
    return {"machine_id": mid, "person_type": "member", "name": name, "allowed": allowed, "valid_until": until}


class SyncTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.state = State(str(Path(self.tmp.name) / "state.json"))
        self.api, self.device = FakeApi(), SimulatedDevice()

    def tearDown(self):
        self.tmp.cleanup()

    def test_first_run_fetches_the_full_list_and_writes_validity_to_the_device(self):
        self.api.pages = [page(ident(1), ident(2, allowed=False))]
        n = sync_allow_list(self.api, self.device, self.state)
        self.assertEqual(n, 2)
        self.assertEqual(self.api.calls, [(None, True)])
        self.assertTrue(self.device.would_open(1, today=date(2026, 3, 10)))
        self.assertFalse(self.device.would_open(1, today=date(2026, 4, 1)))  # expired on the device itself
        self.assertFalse(self.device.would_open(2, today=date(2026, 3, 10)))

    def test_later_runs_use_the_saved_cursor(self):
        self.api.pages = [page(ident(1), cursor="C1"), page(cursor="C1")]
        sync_allow_list(self.api, self.device, self.state)
        sync_allow_list(self.api, self.device, self.state)
        self.assertEqual(self.api.calls[1], ("C1", False))
        self.assertEqual(State(str(self.state.path)).cursor, "C1")  # survives a restart

    def test_a_locked_branch_leaves_the_device_untouched(self):
        self.api.pages = [page(ident(1))]
        sync_allow_list(self.api, self.device, self.state)
        self.api.pages = [page(frozen=True)]
        sync_allow_list(self.api, self.device, self.state)
        self.assertTrue(self.device.would_open(1, today=date(2026, 3, 10)))

    def test_a_person_who_stops_being_allowed_is_denied_but_not_forgotten(self):
        self.api.pages = [page(ident(1), cursor="C1"), page(ident(1, allowed=False), cursor="C2")]
        sync_allow_list(self.api, self.device, self.state)
        sync_allow_list(self.api, self.device, self.state)
        self.assertFalse(self.device.would_open(1, today=date(2026, 3, 10)))
        self.assertIn(1, self.device.users)  # template kept for a later re-allow

    def test_paging_continues_until_no_more(self):
        self.api.pages = [page(ident(1), cursor="C1", more=True), page(ident(2), cursor="C2")]
        self.assertEqual(sync_allow_list(self.api, self.device, self.state), 2)
        self.assertEqual(self.state.cursor, "C2")

    def test_scans_are_pushed_once_and_the_marker_advances(self):
        t0 = datetime(2026, 3, 5, 8, 0, tzinfo=timezone.utc)
        self.device.users[1] = {"name": "A", "enabled": True, "valid_until": None}
        self.device.scan(1, at=t0)
        self.device.scan(9, at=t0 + timedelta(minutes=1))  # unknown person: denied
        self.assertEqual(push_events(self.api, self.device, self.state), 2)
        self.assertEqual(push_events(self.api, self.device, self.state), 0)
        self.assertEqual([e["result"] for e in self.api.sent], ["allow", "deny"])

    def test_events_are_kept_when_the_backend_is_unreachable(self):
        self.device.users[1] = {"name": "A", "enabled": True, "valid_until": None}
        self.device.scan(1, at=datetime(2026, 3, 5, 8, 0, tzinfo=timezone.utc))
        self.api.fail_with = ApiError(0, "network down")
        result = run_once(self.api, self.device, self.state)
        self.assertFalse(result["online"])
        self.assertIsNone(self.state.event_marker)
        self.api.fail_with = None
        self.api.pages = [page()]
        self.assertEqual(run_once(self.api, self.device, self.state)["events"], 1)

    def test_going_offline_does_not_change_the_device(self):
        self.api.pages = [page(ident(1))]
        run_once(self.api, self.device, self.state)
        self.api.fail_with = ApiError(0, "network down")
        run_once(self.api, self.device, self.state)
        self.assertTrue(self.device.would_open(1, today=date(2026, 3, 10)))


if __name__ == "__main__":
    unittest.main()
