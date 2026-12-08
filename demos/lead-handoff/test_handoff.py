import unittest

from run import load, review, screen_drafts


class HandoffTests(unittest.TestCase):
    def setUp(self):
        self.db = load()
        self.addCleanup(self.db.close)

    def outcomes(self, *args):
        return {r["lead_id"]: r["outcome"] for r in review(self.db, *args)}

    def event(self, lead, kind, actor, time):
        self.db.execute("INSERT INTO activity VALUES (?,?,?,?)",
                        (lead, kind, actor, "2026-11-18 " + time))

    def test_all_twelve_reconcile(self):
        self.assertEqual(list(self.outcomes().values()), ["On time"] * 8 + [
            "Duplicate qualification", "With account owner", "Routing overdue", "Follow-up overdue"])

    def test_clock_boundary_is_inclusive(self):
        self.assertEqual(self.outcomes("2026-11-18 10:00:00")["L11"], "Awaiting assignment")
        self.assertEqual(self.outcomes("2026-11-18 13:00:00")["L12"], "Awaiting outreach")

    def test_future_outreach_cannot_rewrite_snapshot(self):
        self.event("L12", "outreach", "SDR-East", "15:05:00")
        self.assertEqual(self.outcomes()["L12"], "Follow-up overdue")
        self.assertEqual(self.outcomes("2026-11-18 16:00:00")["L12"], "Completed late")

    def test_wrong_owner_and_pre_assignment_contact_do_not_clear_queue(self):
        self.event("L12", "outreach", "SDR-West", "10:00:00")
        self.event("L12", "outreach", "SDR-East", "09:05:00")
        self.event("L11", "assigned", "SDR-West", "09:30:00")
        self.assertEqual(self.outcomes()["L12"], "Follow-up overdue")
        self.assertEqual(self.outcomes()["L11"], "Routing overdue")

    def test_unowned_existing_account_route_is_chased(self):
        self.db.execute("DELETE FROM activity WHERE lead_id='L10'")
        self.assertEqual(self.outcomes()["L10"], "Routing overdue")

    def test_existing_account_handoff_retains_late_assignment(self):
        self.db.execute("UPDATE activity SET occurred_at='2026-11-18 11:00:00' WHERE lead_id='L10'")
        self.assertEqual(self.outcomes("2026-11-18 10:15:00")["L10"], "Routing overdue")
        self.assertEqual(self.outcomes()["L10"], "With account owner (late)")

    def test_replayed_activity_does_not_double_count(self):
        before = self.outcomes()
        self.db.execute("INSERT INTO activity SELECT * FROM activity")
        self.assertEqual(self.outcomes(), before)
        self.assertEqual(len(review(self.db)), 12)

    def test_draft_gate_requires_current_basis_reviewer_and_unique_lead(self):
        draft = dict(lead_id="L12", basis="Follow-up overdue", reviewer="SDR lead", draft="Check activity")
        candidates = [dict(draft, reviewer="Marketing Operations"), draft, draft]
        states = [state for _, state, _ in screen_drafts(review(self.db), candidates)]
        self.assertEqual(states, ["WITHHOLD", "HUMAN REVIEW", "WITHHOLD"])
        self.event("L12", "outreach", "SDR-East", "14:45:00")
        self.assertEqual(list(screen_drafts(review(self.db), [draft]))[0][1], "WITHHOLD")
