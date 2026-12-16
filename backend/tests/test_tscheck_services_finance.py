"""Criterion: Servicios y finanzas.

Create a service, mark it as paid, verify /finance/summary and /dashboard reflect it.
"""
import httpx

from .conftest import API_URL
from .helpers import register_fresh_user, unique_suffix


def test_service_payment_updates_finance_and_dashboard():
    with httpx.Client(base_url=API_URL, timeout=30.0) as c:
        register_fresh_user(c, prefix="tscheck-finance")
        suffix = unique_suffix()
        # Use the server's "today" so the test works whatever day it runs.
        today = c.get("/dashboard").json()["today"]
        month = today[:7]

        client_resp = c.post("/clients", json={"name": f"tscheck-cliente-{suffix}", "phone": "611222333"})
        assert client_resp.status_code == 200, client_resp.text
        client_obj = client_resp.json()

        expense_resp = c.post("/expenses", json={
            "concept": f"tscheck-gasto-{suffix}", "category": "combustible", "amount": 20.0, "date": today,
        })
        assert expense_resp.status_code == 200, expense_resp.text

        service_resp = c.post("/services", json={
            "client_id": client_obj["id"], "description": f"tscheck-servicio-{suffix}",
            "date": today, "price": 200.0, "status": "completado",
        })
        assert service_resp.status_code == 200, service_resp.text
        service = service_resp.json()
        assert service["payment_status"] == "pendiente"

        # Check pending shows up in finance summary before marking paid
        summary_before = c.get(f"/finance/summary?month={month}").json()
        assert summary_before["pending_payments"] >= 200.0, summary_before

        pay_resp = c.patch(f"/services/{service['id']}/payment", json={
            "payment_status": "cobrado", "paid_date": today,
        })
        assert pay_resp.status_code == 200, pay_resp.text
        assert pay_resp.json()["payment_status"] == "cobrado"

        summary = c.get(f"/finance/summary?month={month}")
        assert summary.status_code == 200, summary.text
        data = summary.json()
        assert data["income"] >= 200.0, data
        assert data["expenses"] >= 20.0, data
        assert abs(data["estimated_profit"] - (data["income"] - data["expenses"])) < 0.01, data

        dashboard = c.get("/dashboard")
        assert dashboard.status_code == 200, dashboard.text
        dash = dashboard.json()
        assert dash["month_revenue"] >= 200.0, dash
