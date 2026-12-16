"""Criterion: Presupuestos (crear, totales, numero, editar, duplicar, estado, eliminar)."""
import httpx

from .conftest import API_URL
from .helpers import register_fresh_user, unique_suffix


def _make_client(c: httpx.Client, name: str) -> dict:
    resp = c.post("/clients", json={
        "name": name, "phone": "611222333", "email": "cliente@example.com",
        "address": "Calle Test 1",
    })
    assert resp.status_code == 200, resp.text
    return resp.json()


def test_budget_create_totals_number_and_lifecycle():
    with httpx.Client(base_url=API_URL, timeout=30.0) as c:
        register_fresh_user(c, prefix="tscheck-budget")
        suffix = unique_suffix()
        client_obj = _make_client(c, f"tscheck-cliente-{suffix}")

        payload = {
            "client_id": client_obj["id"],
            "title": f"tscheck-presupuesto-{suffix}",
            "materials": [{"description": "Cable", "quantity": 10, "unit": "m", "unit_price": 2.0}],
            "labor_hours": 2,
            "labor_rate": 35.0,
            "additional_costs": [{"description": "Desplazamiento", "amount": 10.0}],
            "discount_percent": 10,
            "vat_percent": 21,
            "issue_date": "2026-11-11",
            "valid_until": "2026-12-11",
        }
        create_resp = c.post("/budgets", json=payload)
        assert create_resp.status_code == 200, create_resp.text
        budget = create_resp.json()
        budget_id = budget["id"]

        # Number format P-AAAA-NNNN
        assert budget["number"].startswith("P-"), budget["number"]
        parts = budget["number"].split("-")
        assert len(parts) == 3 and len(parts[1]) == 4 and len(parts[2]) == 4, budget["number"]

        # Totals server-computed: materials 20, labor 70, additional 10 -> subtotal 100
        # discount 10% -> 10, taxable base 90, vat 21% -> 18.9, total 108.9
        totals = budget["totals"]
        assert totals["materials_total"] == 20.0
        assert totals["labor_total"] == 70.0
        assert totals["additional_total"] == 10.0
        assert totals["subtotal"] == 100.0
        assert totals["discount_amount"] == 10.0
        assert totals["taxable_base"] == 90.0
        assert abs(totals["vat_amount"] - 18.9) < 0.01
        assert abs(totals["total"] - 108.9) < 0.01
        assert budget["status"] == "borrador"

        # Detail matches list/create totals
        detail = c.get(f"/budgets/{budget_id}")
        assert detail.status_code == 200, detail.text
        assert detail.json()["totals"] == totals

        # Edit
        edit_payload = dict(payload)
        edit_payload["title"] = f"{payload['title']}-editado"
        edit_resp = c.put(f"/budgets/{budget_id}", json=edit_payload)
        assert edit_resp.status_code == 200, edit_resp.text
        assert edit_resp.json()["title"].endswith("-editado")

        # Duplicate -> new budget in borrador
        dup_resp = c.post(f"/budgets/{budget_id}/duplicate")
        assert dup_resp.status_code == 200, dup_resp.text
        dup = dup_resp.json()
        assert dup["id"] != budget_id
        assert dup["status"] == "borrador"

        # Status change through lifecycle
        for status in ["enviado", "aceptado"]:
            st_resp = c.patch(f"/budgets/{budget_id}/status", json={"status": status})
            assert st_resp.status_code == 200, st_resp.text
            assert st_resp.json()["status"] == status

        # Delete the duplicate (row this test created)
        del_resp = c.delete(f"/budgets/{dup['id']}")
        assert del_resp.status_code == 200, del_resp.text
        assert c.get(f"/budgets/{dup['id']}").status_code == 404


def test_budget_pdf_and_share():
    with httpx.Client(base_url=API_URL, timeout=30.0) as c:
        register_fresh_user(c, prefix="tscheck-pdfshare")
        suffix = unique_suffix()
        client_obj = _make_client(c, f"tscheck-cliente-{suffix}")
        create_resp = c.post("/budgets", json={
            "client_id": client_obj["id"],
            "title": f"tscheck-pdf-{suffix}",
            "materials": [{"description": "Cable", "quantity": 5, "unit": "m", "unit_price": 3.0}],
            "labor_hours": 1, "labor_rate": 35.0, "vat_percent": 21,
            "issue_date": "2026-11-11", "valid_until": "2026-12-11",
        })
        assert create_resp.status_code == 200, create_resp.text
        budget = create_resp.json()

        pdf_resp = c.get(f"/budgets/{budget['id']}/pdf")
        assert pdf_resp.status_code == 200, pdf_resp.text
        assert pdf_resp.headers["content-type"] == "application/pdf", pdf_resp.headers

        share_resp = c.get(f"/budgets/{budget['id']}/share")
        assert share_resp.status_code == 200, share_resp.text
        share = share_resp.json()
        assert share["whatsapp_url"].startswith("https://wa.me/34"), share
        assert "pdf_url" in share and share["pdf_url"], share

        # Public PDF url must be downloadable without session
        # pdf_url points at the public domain (gestioflow.app); fetch the same path from the
        # backend under test so the check works locally and in any environment.
        public_path = share["pdf_url"].split("/api", 1)[1]
        with httpx.Client(timeout=30.0) as anon:
            public_resp = anon.get(f"{API_URL}{public_path}")
            assert public_resp.status_code == 200, public_resp.text
            assert public_resp.headers["content-type"] == "application/pdf"
