"""Criterion: Aislamiento de datos entre usuarios.

A freshly registered user must not see demo@serviceflow.es's clients/budgets.
"""
import httpx

from .conftest import API_URL
from .helpers import register_fresh_user


def test_new_user_does_not_see_demo_data():
    with httpx.Client(base_url=API_URL, timeout=30.0) as c:
        register_fresh_user(c, prefix="tscheck-isolation")

        clients_resp = c.get("/clients")
        assert clients_resp.status_code == 200, clients_resp.text
        clients = clients_resp.json()
        assert all(cl["name"] != "Cliente Prueba" for cl in clients), clients
        assert clients == [], f"new user should start with no clients, got {clients}"

        budgets_resp = c.get("/budgets")
        assert budgets_resp.status_code == 200, budgets_resp.text
        budgets = budgets_resp.json()
        assert budgets == [], f"new user should start with no budgets, got {budgets}"
        assert all(b["number"] not in ("P-2026-0001", "P-2026-0002") for b in budgets)


def test_new_user_cannot_fetch_demo_client_by_id():
    # Known seeded client id for demo@serviceflow.es (read-only lookup, no mutation).
    demo_client_id = "162b1f75-574b-4fdd-b58a-6c1642e2bfa2"
    with httpx.Client(base_url=API_URL, timeout=30.0) as c:
        register_fresh_user(c, prefix="tscheck-isolation2")
        resp = c.get(f"/clients/{demo_client_id}")
        assert resp.status_code == 404, resp.text
