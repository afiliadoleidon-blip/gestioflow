from datetime import datetime
from typing import List

from fastapi import APIRouter, Depends, HTTPException

from lib.auth import get_current_user
from lib.common import eur, log_activity, new_id, now_iso
from lib.dates import today_iso
from lib.db import db
from models.business import Dashboard, Expense, ExpenseIn, FinanceSummary
from routers.budgets import expire_overdue, pending_followups

router = APIRouter()


def month_list(end_month: str, n: int = 6) -> list[str]:
    y, m = map(int, end_month.split("-"))
    out = []
    for _ in range(n):
        out.append(f"{y:04d}-{m:02d}")
        m -= 1
        if m == 0:
            y, m = y - 1, 12
    return out[::-1]


@router.get("/expenses", response_model=List[Expense])
async def list_expenses(user: dict = Depends(get_current_user)):
    return await db.expenses.find({"user_id": user["id"]}, {"_id": 0}).sort("date", -1).to_list(5000)


@router.post("/expenses", response_model=Expense)
async def create_expense(body: ExpenseIn, user: dict = Depends(get_current_user)):
    doc = {**body.model_dump(), "id": new_id(), "user_id": user["id"], "created_at": now_iso()}
    await db.expenses.insert_one(doc)
    doc.pop("_id", None)
    await log_activity(user["id"], "gasto", f"Gasto registrado: {body.concept} ({eur(body.amount)})", "expense", doc["id"])
    return doc


@router.put("/expenses/{eid}", response_model=Expense)
async def update_expense(eid: str, body: ExpenseIn, user: dict = Depends(get_current_user)):
    e = await db.expenses.find_one({"id": eid, "user_id": user["id"]}, {"_id": 0})
    if not e:
        raise HTTPException(404, "Gasto no encontrado")
    await db.expenses.update_one({"id": eid, "user_id": user["id"]}, {"$set": body.model_dump()})
    return {**e, **body.model_dump()}


@router.delete("/expenses/{eid}")
async def delete_expense(eid: str, user: dict = Depends(get_current_user)):
    res = await db.expenses.delete_one({"id": eid, "user_id": user["id"]})
    if not res.deleted_count:
        raise HTTPException(404, "Gasto no encontrado")
    return {"ok": True}


@router.get("/finance/summary", response_model=FinanceSummary)
async def finance_summary(month: str = "", user: dict = Depends(get_current_user)):
    month = month or today_iso()[:7]
    try:
        datetime.strptime(month, "%Y-%m")
    except ValueError:
        raise HTTPException(422, "Mes no válido (AAAA-MM)")
    uid = user["id"]
    services = await db.services.find({"user_id": uid}, {"_id": 0}).sort("date", -1).to_list(10000)
    expenses = await db.expenses.find({"user_id": uid}, {"_id": 0}).sort("date", -1).to_list(10000)
    received = [s for s in services if s["payment_status"] == "cobrado" and (s.get("paid_date") or "")[:7] == month]
    pending = [s for s in services if s["payment_status"] == "pendiente" and s["status"] == "completado"]
    month_exp = [e for e in expenses if e["date"][:7] == month]
    income = sum(s["price"] for s in received)
    exp_total = sum(e["amount"] for e in month_exp)
    billed = sum(s["price"] for s in services if s["status"] == "completado" and s["date"][:7] == month)
    series = []
    for m in month_list(month):
        inc = sum(s["price"] for s in services if s["payment_status"] == "cobrado" and (s.get("paid_date") or "")[:7] == m)
        ex = sum(e["amount"] for e in expenses if e["date"][:7] == m)
        series.append({"month": m, "income": round(inc, 2), "expenses": round(ex, 2), "profit": round(inc - ex, 2)})
    by_cat: dict[str, float] = {}
    for e in month_exp:
        by_cat[e["category"]] = round(by_cat.get(e["category"], 0) + e["amount"], 2)
    return {"month": month, "income": round(income, 2), "expenses": round(exp_total, 2),
            "estimated_profit": round(income - exp_total, 2), "pending_payments": round(sum(s["price"] for s in pending), 2),
            "billed": round(billed, 2), "received_list": received, "pending_list": pending, "expenses_list": month_exp,
            "series": series, "expenses_by_category": by_cat}


@router.get("/dashboard", response_model=Dashboard)
async def dashboard(user: dict = Depends(get_current_user)):
    uid = user["id"]
    today = today_iso()
    month = today[:7]
    await expire_overdue(uid)
    services = await db.services.find({"user_id": uid}, {"_id": 0}).to_list(10000)
    pending = [s for s in services if s["payment_status"] == "pendiente" and s["status"] == "completado"]
    sent = await db.budgets.find({"user_id": uid, "status": "enviado"}, {"_id": 0, "totals": 1}).to_list(5000)
    upcoming = sorted([s for s in services if s["status"] in ("programado", "en_curso") and s["date"] >= today],
                      key=lambda s: (s["date"], s.get("time", "")))[:5]
    activity = await db.activity.find({"user_id": uid}, {"_id": 0}).sort("created_at", -1).to_list(10)
    return {
        "today": today,
        "month_revenue": round(sum(s["price"] for s in services if s["payment_status"] == "cobrado" and (s.get("paid_date") or "")[:7] == month), 2),
        "pending_payments": round(sum(s["price"] for s in pending), 2),
        "pending_payments_count": len(pending),
        "pending_budgets_count": len(sent),
        "pending_budgets_amount": round(sum(b["totals"]["total"] for b in sent), 2),
        "completed_services_month": len([s for s in services if s["status"] == "completado" and s["date"][:7] == month]),
        "followups_count": len(await pending_followups(user)),
        "upcoming_services": upcoming,
        "recent_activity": activity,
        "clients_count": await db.clients.count_documents({"user_id": uid}),
        "budgets_count": await db.budgets.count_documents({"user_id": uid}),
        "services_count": len(services),
    }
