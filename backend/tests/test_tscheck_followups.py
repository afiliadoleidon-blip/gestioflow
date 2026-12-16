"""Criterion: Seguimiento automático (followups).

A budget in 'enviado' status with sent_at older than followup_days should appear in
GET /api/followups with a suggested message; marking it done should hide it again.
"""
import os
from datetime import datetime, timedelta, timezone

import httpx
import pymongo

from .conftest import API_URL
from .helpers import register_fresh_user, unique_suffix

# Same database the backend under test uses (backend/.env), not a hard-coded local one.
from lib import db as _app_db  # noqa: E402  (loads backend/.env)

MONGO_URL = os.environ["MONGO_URL"]
DB_NAME = os.environ["DB_NAME"]


def test_followup_appears_after_backdating_sent_at_and_hides_when_done():
    with httpx.Client(base_url=API_URL, timeout=30.0) as c:
        reg = register_fresh_user(c, prefix="tscheck-followup")
        suffix = unique_suffix()

        client_resp = c.post("/clients", json={
            "name": f"tscheck-cliente-{suffix}", "phone": "611222333",
        })
        assert client_resp.status_code == 200, client_resp.text
        client_obj = client_resp.json()

        budget_resp = c.post("/budgets", json={
            "client_id": client_obj["id"], "title": f"tscheck-budget-{suffix}",
            "materials": [{"description": "Cable", "quantity": 1, "unit": "ud", "unit_price": 10.0}],
            "issue_date": "2026-11-11", "valid_until": "2026-12-11",
        })
        assert budget_resp.status_code == 200, budget_resp.text
        budget = budget_resp.json()

        st_resp = c.patch(f"/budgets/{budget['id']}/status", json={"status": "enviado"})
        assert st_resp.status_code == 200, st_resp.text

        # Backdate sent_at for THIS fixture budget only (own row, by its own id).
        mongo = pymongo.MongoClient(MONGO_URL)
        try:
            old_sent_at = (datetime.now(timezone.utc) - timedelta(days=10)).isoformat()
            result = mongo[DB_NAME].budgets.update_one(
                {"id": budget["id"], "user_id": reg["user"]["id"]},
                {"$set": {"sent_at": old_sent_at}},
            )
            assert result.modified_count == 1
        finally:
            mongo.close()

        followups_resp = c.get("/followups")
        assert followups_resp.status_code == 200, followups_resp.text
        followups = followups_resp.json()
        matches = [f for f in followups if f["budget_id"] == budget["id"]]
        assert len(matches) == 1, followups
        assert matches[0]["suggested_message"], matches[0]
        assert matches[0]["days_waiting"] >= 3

        done_resp = c.post(f"/budgets/{budget['id']}/followup-done")
        assert done_resp.status_code == 200, done_resp.text

        followups_after = c.get("/followups").json()
        assert all(f["budget_id"] != budget["id"] for f in followups_after), followups_after
