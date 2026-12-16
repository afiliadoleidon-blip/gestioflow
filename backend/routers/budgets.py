import re
import secrets
from datetime import datetime, timedelta, timezone
from html import escape
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.responses import Response

from lib.auth import get_current_user
from lib.common import PUBLIC_APP_URL, app_base_url, eur, fmt_date, log_activity, new_id, now_iso, parse_iso, whatsapp_url
from lib.dates import today_iso
from lib.db import db
from lib.email import button, email_layout, send_email
from lib.pdf import STATUS_LABEL, budget_pdf
from models.business import (Budget, BudgetIn, BudgetStatusIn, FollowUp, Service, ShareOut, compute_totals)
from routers.clients import get_owned_client

router = APIRouter()


async def get_owned_budget(user_id: str, budget_id: str) -> dict:
    b = await db.budgets.find_one({"id": budget_id, "user_id": user_id}, {"_id": 0})
    if not b:
        raise HTTPException(404, "Presupuesto no encontrado")
    return b


async def next_number(user_id: str) -> str:
    u = await db.users.find_one_and_update({"id": user_id}, {"$inc": {"budget_seq": 1}}, return_document=True)
    return f"P-{today_iso()[:4]}-{u['budget_seq']:04d}"


async def expire_overdue(user_id: str) -> None:
    await db.budgets.update_many(
        {"user_id": user_id, "status": "enviado", "valid_until": {"$lt": today_iso()}},
        {"$set": {"status": "caducado", "updated_at": now_iso()}})


def pdf_url(b: dict, base: str = PUBLIC_APP_URL) -> str:
    return f"{base}/api/public/budgets/{b['share_token']}/pdf"


def biz_name(user: dict) -> str:
    return user.get("business_name") or user["name"]


def share_message(b: dict, user: dict, base: str = PUBLIC_APP_URL) -> str:
    return (f"Hola {b['client_name']}, le envío el presupuesto {b['number']} «{b['title']}» "
            f"por un total de {eur(b['totals']['total'])} (IVA incluido), válido hasta el "
            f"{fmt_date(b['valid_until'])}. Puede consultarlo aquí: {pdf_url(b, base)}\n"
            f"Quedo a su disposición para cualquier duda. Un saludo, {user['name']} – {biz_name(user)}.")


def followup_message(b: dict, user: dict, days: int, base: str = PUBLIC_APP_URL) -> str:
    return (f"Hola {b['client_name']}, ¿qué tal? Le escribo para saber si ha podido revisar el presupuesto "
            f"{b['number']} «{b['title']}» de {eur(b['totals']['total'])} que le envié hace {days} días. "
            f"Si tiene cualquier duda o quiere ajustar algo, estaré encantado de ayudarle. "
            f"Puede verlo aquí: {pdf_url(b, base)}\nUn saludo, {user['name']} – {biz_name(user)}.")


@router.get("/budgets", response_model=List[Budget])
async def list_budgets(status: str = "", q: str = "", user: dict = Depends(get_current_user)):
    await expire_overdue(user["id"])
    f: dict = {"user_id": user["id"]}
    if status:
        f["status"] = status
    if q.strip():
        rx = {"$regex": re.escape(q.strip()), "$options": "i"}
        f["$or"] = [{"title": rx}, {"client_name": rx}, {"number": rx}]
    return await db.budgets.find(f, {"_id": 0}).sort("created_at", -1).to_list(2000)


@router.post("/budgets", response_model=Budget)
async def create_budget(body: BudgetIn, user: dict = Depends(get_current_user)):
    client = await get_owned_client(user["id"], body.client_id)
    now = now_iso()
    doc = {**body.model_dump(), "id": new_id(), "user_id": user["id"], "number": await next_number(user["id"]),
           "client_name": client["name"], "status": "borrador", "totals": compute_totals(body).model_dump(),
           "share_token": secrets.token_urlsafe(18), "sent_at": None, "last_followup_at": None,
           "followup_snoozed_until": None, "service_id": None, "created_at": now, "updated_at": now}
    await db.budgets.insert_one(doc)
    doc.pop("_id", None)
    await log_activity(user["id"], "presupuesto", f"Presupuesto {doc['number']} creado para {client['name']} ({eur(doc['totals']['total'])})", "budget", doc["id"])
    return doc


@router.get("/budgets/{budget_id}", response_model=Budget)
async def get_budget(budget_id: str, user: dict = Depends(get_current_user)):
    return await get_owned_budget(user["id"], budget_id)


@router.put("/budgets/{budget_id}", response_model=Budget)
async def update_budget(budget_id: str, body: BudgetIn, user: dict = Depends(get_current_user)):
    b = await get_owned_budget(user["id"], budget_id)
    client = await get_owned_client(user["id"], body.client_id)
    upd = {**body.model_dump(), "client_name": client["name"], "totals": compute_totals(body).model_dump(),
           "updated_at": now_iso()}
    await db.budgets.update_one({"id": budget_id, "user_id": user["id"]}, {"$set": upd})
    return {**b, **upd}


@router.delete("/budgets/{budget_id}")
async def delete_budget(budget_id: str, user: dict = Depends(get_current_user)):
    b = await get_owned_budget(user["id"], budget_id)
    await db.budgets.delete_one({"id": budget_id, "user_id": user["id"]})
    await log_activity(user["id"], "presupuesto", f"Presupuesto {b['number']} eliminado", "budget", budget_id)
    return {"ok": True}


@router.post("/budgets/{budget_id}/duplicate", response_model=Budget)
async def duplicate_budget(budget_id: str, user: dict = Depends(get_current_user)):
    b = await get_owned_budget(user["id"], budget_id)
    today = today_iso()
    valid = (datetime.fromisoformat(today) + timedelta(days=user.get("budget_validity_days", 30))).strftime("%Y-%m-%d")
    data = BudgetIn(**{**b, "title": f"{b['title']} (copia)", "issue_date": today, "valid_until": valid})
    return await create_budget(data, user)


@router.patch("/budgets/{budget_id}/status", response_model=Budget)
async def change_status(budget_id: str, body: BudgetStatusIn, user: dict = Depends(get_current_user)):
    b = await get_owned_budget(user["id"], budget_id)
    upd: dict = {"status": body.status, "updated_at": now_iso()}
    if body.status == "enviado" and not b.get("sent_at"):
        upd["sent_at"] = now_iso()
    await db.budgets.update_one({"id": budget_id, "user_id": user["id"]}, {"$set": upd})
    await log_activity(user["id"], "estado", f"Presupuesto {b['number']} → {STATUS_LABEL[body.status]}", "budget", budget_id)
    return {**b, **upd}


@router.get("/budgets/{budget_id}/pdf")
async def download_pdf(budget_id: str, user: dict = Depends(get_current_user)):
    b = await get_owned_budget(user["id"], budget_id)
    client = await db.clients.find_one({"id": b["client_id"], "user_id": user["id"]}, {"_id": 0})
    pdf = budget_pdf(b, user, client)
    return Response(pdf, media_type="application/pdf",
                    headers={"Content-Disposition": f'inline; filename="Presupuesto-{b["number"]}.pdf"'})


@router.get("/public/budgets/{token}/pdf")
async def public_pdf(token: str):
    """Enlace compartible con el cliente final (token aleatorio no adivinable)."""
    b = await db.budgets.find_one({"share_token": token}, {"_id": 0})
    if not b:
        raise HTTPException(404, "Presupuesto no encontrado")
    user = await db.users.find_one({"id": b["user_id"]}, {"_id": 0})
    client = await db.clients.find_one({"id": b["client_id"], "user_id": b["user_id"]}, {"_id": 0})
    return Response(budget_pdf(b, user, client), media_type="application/pdf",
                    headers={"Content-Disposition": f'inline; filename="Presupuesto-{b["number"]}.pdf"'})


@router.get("/budgets/{budget_id}/share", response_model=ShareOut)
async def share_info(budget_id: str, request: Request, user: dict = Depends(get_current_user)):
    b = await get_owned_budget(user["id"], budget_id)
    client = await db.clients.find_one({"id": b["client_id"], "user_id": user["id"]}, {"_id": 0}) or {}
    base = app_base_url(request)
    msg = share_message(b, user, base)
    return {"pdf_url": pdf_url(b, base), "whatsapp_url": whatsapp_url(client.get("phone", ""), msg), "message": msg}


@router.post("/budgets/{budget_id}/send-email", response_model=Budget)
async def send_budget_email(budget_id: str, request: Request, user: dict = Depends(get_current_user)):
    b = await get_owned_budget(user["id"], budget_id)
    client = await db.clients.find_one({"id": b["client_id"], "user_id": user["id"]}, {"_id": 0})
    if not client or not client.get("email"):
        raise HTTPException(400, "El cliente no tiene email. Añádelo en su ficha.")
    biz = escape(biz_name(user))
    html = email_layout(
        f"Presupuesto {escape(b['number'])}",
        f"<p>Estimado/a {escape(client['name'])},</p>"
        f"<p>{biz} le envía el presupuesto <strong>«{escape(b['title'])}»</strong> por un importe total de "
        f"<strong>{eur(b['totals']['total'])}</strong> (IVA incluido), válido hasta el {fmt_date(b['valid_until'])}.</p>"
        + button(pdf_url(b, app_base_url(request)), "Ver presupuesto (PDF)")
        + f"<p>Para aceptarlo o resolver cualquier duda, responda a este email o contacte con {escape(user['name'])}"
        + (f" en el {escape(user['phone'])}" if user.get("phone") else "") + ".</p>",
    )
    await send_email(to=client["email"], subject=f"Presupuesto {b['number']} – {biz_name(user)}", html=html,
                     reply_to=user["email"])
    upd: dict = {"updated_at": now_iso()}
    if b["status"] == "borrador":
        upd["status"] = "enviado"
    if not b.get("sent_at"):
        upd["sent_at"] = now_iso()
    await db.budgets.update_one({"id": budget_id, "user_id": user["id"]}, {"$set": upd})
    await log_activity(user["id"], "envio", f"Presupuesto {b['number']} enviado por email a {client['email']}", "budget", budget_id)
    return {**b, **upd}


@router.post("/budgets/{budget_id}/to-service", response_model=Service)
async def budget_to_service(budget_id: str, user: dict = Depends(get_current_user)):
    b = await get_owned_budget(user["id"], budget_id)
    if b.get("service_id"):
        raise HTTPException(409, "Este presupuesto ya tiene un servicio asociado")
    materials_cost = sum(m["quantity"] * m["unit_price"] for m in b["materials"])
    doc = {"id": new_id(), "user_id": user["id"], "client_id": b["client_id"], "client_name": b["client_name"],
           "budget_id": b["id"], "description": b["title"] + (f" — {b['description']}" if b["description"] else ""),
           "date": today_iso(), "time": "", "materials": b["materials"],
           "labor_amount": b["totals"]["labor_total"], "price": b["totals"]["total"], "materials_cost": round(materials_cost, 2),
           "status": "programado", "payment_status": "pendiente", "paid_date": None,
           "notes": f"Generado desde el presupuesto {b['number']}", "created_at": now_iso()}
    await db.services.insert_one(doc)
    doc.pop("_id", None)
    await db.budgets.update_one({"id": budget_id}, {"$set": {"service_id": doc["id"], "status": "aceptado", "updated_at": now_iso()}})
    await log_activity(user["id"], "servicio", f"Servicio programado desde {b['number']}", "service", doc["id"])
    return doc


# ---------- Automatic follow-up ----------
async def pending_followups(user: dict, base: str = PUBLIC_APP_URL) -> list[dict]:
    if not user.get("followup_enabled", True):
        return []
    await expire_overdue(user["id"])
    now = datetime.now(timezone.utc)
    threshold = (now - timedelta(days=user.get("followup_days", 3))).isoformat()
    cursor = db.budgets.find({"user_id": user["id"], "status": "enviado", "sent_at": {"$ne": None, "$lte": threshold}},
                             {"_id": 0}).sort("sent_at", 1)
    clients = {c["id"]: c for c in await db.clients.find({"user_id": user["id"]}, {"_id": 0}).to_list(5000)}
    out = []
    for b in await cursor.to_list(500):
        if b.get("followup_snoozed_until") and parse_iso(b["followup_snoozed_until"]) > now:
            continue
        days = (now - parse_iso(b["sent_at"])).days
        phone = clients.get(b["client_id"], {}).get("phone", "")
        msg = followup_message(b, user, days, base)
        out.append({"budget_id": b["id"], "number": b["number"], "title": b["title"], "client_name": b["client_name"],
                    "client_phone": phone, "total": b["totals"]["total"], "sent_at": b["sent_at"], "days_waiting": days,
                    "suggested_message": msg, "whatsapp_url": whatsapp_url(phone, msg)})
    return out


@router.get("/followups", response_model=List[FollowUp])
async def list_followups(request: Request, user: dict = Depends(get_current_user)):
    return await pending_followups(user, app_base_url(request))


@router.post("/budgets/{budget_id}/followup-done", response_model=Budget)
async def followup_done(budget_id: str, snooze_days: Optional[int] = None, user: dict = Depends(get_current_user)):
    b = await get_owned_budget(user["id"], budget_id)
    days = snooze_days or user.get("followup_days", 3)
    upd = {"last_followup_at": now_iso(),
           "followup_snoozed_until": (datetime.now(timezone.utc) + timedelta(days=days)).isoformat()}
    await db.budgets.update_one({"id": budget_id, "user_id": user["id"]}, {"$set": upd})
    await log_activity(user["id"], "seguimiento", f"Seguimiento realizado: {b['number']} ({b['client_name']})", "budget", budget_id)
    return {**b, **upd}
