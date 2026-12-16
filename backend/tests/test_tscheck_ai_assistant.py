"""Criterion: Asistente IA (Gemini real) genera borrador de presupuesto con materiales."""
import httpx

from .conftest import API_URL
from .helpers import register_fresh_user


def test_ai_budget_draft_returns_materials():
    with httpx.Client(base_url=API_URL, timeout=60.0) as c:
        register_fresh_user(c, prefix="tscheck-ai")

        resp = c.post("/ai/budget-draft", json={
            "description": "Instalar un cuadro eléctrico nuevo con 2 diferenciales y 6 magnetotérmicos en una vivienda",
        })
        assert resp.status_code == 200, resp.text
        draft = resp.json()
        assert draft["title"], draft
        assert isinstance(draft["materials"], list) and len(draft["materials"]) > 0, draft
        for m in draft["materials"]:
            assert m["description"]
            assert m["unit_price"] >= 0
        assert draft["labor_hours"] >= 0
