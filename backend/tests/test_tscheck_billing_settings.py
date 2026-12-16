"""Criterion: Suscripción (billing checkout) y ajustes (preferences persisted via profile)."""
import httpx

from .conftest import API_URL
from .helpers import register_fresh_user, unique_suffix


def test_billing_plan_and_checkout_redirects_to_stripe():
    with httpx.Client(base_url=API_URL, timeout=30.0) as c:
        register_fresh_user(c, prefix="tscheck-billing")

        plan_resp = c.get("/billing/plan")
        assert plan_resp.status_code == 200, plan_resp.text
        plan = plan_resp.json()
        assert plan["plan_status"] == "trial", plan
        assert plan["mode"] == "test", plan

        checkout_resp = c.post("/billing/checkout", json={"origin_url": "http://localhost:3000"})
        assert checkout_resp.status_code == 200, checkout_resp.text
        checkout = checkout_resp.json()
        assert checkout["checkout_url"].startswith("https://checkout.stripe.com"), checkout
        assert checkout["session_id"]


def test_settings_update_persists_business_and_preferences():
    with httpx.Client(base_url=API_URL, timeout=30.0) as c:
        register_fresh_user(c, prefix="tscheck-settings")
        suffix = unique_suffix()

        update = {
            "name": f"tscheck-nombre-{suffix}",
            "business_name": f"tscheck-negocio-{suffix}",
            "default_vat": 10,
            "labor_rate": 40,
            "followup_days": 5,
        }
        resp = c.put("/auth/profile", json=update)
        assert resp.status_code == 200, resp.text
        data = resp.json()
        assert data["business_name"] == update["business_name"]
        assert data["default_vat"] == 10
        assert data["labor_rate"] == 40
        assert data["followup_days"] == 5

        me = c.get("/auth/me")
        assert me.status_code == 200
        assert me.json()["followup_days"] == 5
