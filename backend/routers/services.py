from typing import List

from fastapi import APIRouter, Depends, HTTPException

from lib.auth import get_current_user
from lib.common import eur, log_activity, new_id, now_iso
from lib.dates import today_iso
from lib.db import db
from models.business import PaymentIn, Service, ServiceIn
from routers.clients import get_owned_client

router = APIRouter()

STATUS = {"programado": "Programado", "en_curso": "En curso", "completado": "Completado", "cancelado": "Cancelado"}


async def get_owned_service(user_id: str, sid: str) -> dict:
    s = await db.services.find_one({"id": sid, "user_id": user_id}, {"_id": 0})
    if not s:
        raise HTTPException(404, "Servicio no encontrado")
    return s


def derived(body: ServiceIn) -> dict:
    d = body.model_dump()
    d["materials_cost"] = round(sum(m.quantity * m.unit_price for m in body.materials), 2)
    if d["payment_status"] == "cobrado" and not d["paid_date"]:
        d["paid_date"] = today_iso()
    if d["payment_status"] == "pendiente":
        d["paid_date"] = None
    return d


@router.get("/services", response_model=List[Service])
async def list_services(status: str = "", user: dict = Depends(get_current_user)):
    f: dict = {"user_id": user["id"]}
    if status:
        f["status"] = status
    return await db.services.find(f, {"_id": 0}).sort([("date", -1), ("time", -1)]).to_list(3000)


@router.post("/services", response_model=Service)
async def create_service(body: ServiceIn, user: dict = Depends(get_current_user)):
    client = await get_owned_client(user["id"], body.client_id)
    doc = {**derived(body), "id": new_id(), "user_id": user["id"], "client_name": client["name"],
           "budget_id": None, "created_at": now_iso()}
    await db.services.insert_one(doc)
    doc.pop("_id", None)
    await log_activity(user["id"], "servicio", f"Servicio {STATUS[body.status].lower()} para {client['name']} ({eur(body.price)})", "service", doc["id"])
    return doc


@router.put("/services/{sid}", response_model=Service)
async def update_service(sid: str, body: ServiceIn, user: dict = Depends(get_current_user)):
    s = await get_owned_service(user["id"], sid)
    client = await get_owned_client(user["id"], body.client_id)
    upd = {**derived(body), "client_name": client["name"]}
    await db.services.update_one({"id": sid, "user_id": user["id"]}, {"$set": upd})
    if s["status"] != body.status:
        await log_activity(user["id"], "servicio", f"Servicio de {client['name']} → {STATUS[body.status]}", "service", sid)
    return {**s, **upd}


@router.patch("/services/{sid}/payment", response_model=Service)
async def set_payment(sid: str, body: PaymentIn, user: dict = Depends(get_current_user)):
    s = await get_owned_service(user["id"], sid)
    upd = {"payment_status": body.payment_status,
           "paid_date": (body.paid_date or today_iso()) if body.payment_status == "cobrado" else None}
    await db.services.update_one({"id": sid, "user_id": user["id"]}, {"$set": upd})
    if body.payment_status == "cobrado":
        await log_activity(user["id"], "cobro", f"Cobro recibido de {s['client_name']}: {eur(s['price'])}", "service", sid)
    return {**s, **upd}


@router.delete("/services/{sid}")
async def delete_service(sid: str, user: dict = Depends(get_current_user)):
    await get_owned_service(user["id"], sid)
    await db.services.delete_one({"id": sid, "user_id": user["id"]})
    await db.budgets.update_many({"user_id": user["id"], "service_id": sid}, {"$set": {"service_id": None}})
    return {"ok": True}
