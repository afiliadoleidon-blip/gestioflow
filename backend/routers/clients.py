import re
from typing import List

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from lib.auth import get_current_user
from lib.common import log_activity, new_id, now_iso
from lib.db import db
from models.business import Budget, Client, ClientIn, Service

router = APIRouter()


class ClientHistory(BaseModel):
    client: Client
    budgets: List[Budget]
    services: List[Service]
    total_billed: float
    total_pending: float


async def get_owned_client(user_id: str, client_id: str) -> dict:
    c = await db.clients.find_one({"id": client_id, "user_id": user_id}, {"_id": 0})
    if not c:
        raise HTTPException(404, "Cliente no encontrado")
    return c


@router.get("/clients", response_model=List[Client])
async def list_clients(q: str = "", user: dict = Depends(get_current_user)):
    f: dict = {"user_id": user["id"]}
    if q.strip():
        rx = {"$regex": re.escape(q.strip()), "$options": "i"}
        f["$or"] = [{"name": rx}, {"phone": rx}, {"email": rx}, {"address": rx}, {"nif": rx}]
    return await db.clients.find(f, {"_id": 0}).sort("name", 1).to_list(2000)


@router.post("/clients", response_model=Client)
async def create_client(body: ClientIn, user: dict = Depends(get_current_user)):
    doc = {**body.model_dump(), "id": new_id(), "user_id": user["id"], "created_at": now_iso()}
    await db.clients.insert_one(doc)
    await log_activity(user["id"], "cliente", f"Nuevo cliente: {body.name}", "client", doc["id"])
    return doc


@router.get("/clients/{client_id}", response_model=ClientHistory)
async def client_history(client_id: str, user: dict = Depends(get_current_user)):
    c = await get_owned_client(user["id"], client_id)
    f = {"user_id": user["id"], "client_id": client_id}
    budgets = await db.budgets.find(f, {"_id": 0}).sort("created_at", -1).to_list(500)
    services = await db.services.find(f, {"_id": 0}).sort("date", -1).to_list(500)
    billed = sum(s["price"] for s in services if s["payment_status"] == "cobrado")
    pending = sum(s["price"] for s in services if s["payment_status"] == "pendiente" and s["status"] == "completado")
    return {"client": c, "budgets": budgets, "services": services,
            "total_billed": round(billed, 2), "total_pending": round(pending, 2)}


@router.put("/clients/{client_id}", response_model=Client)
async def update_client(client_id: str, body: ClientIn, user: dict = Depends(get_current_user)):
    c = await get_owned_client(user["id"], client_id)
    await db.clients.update_one({"id": client_id, "user_id": user["id"]}, {"$set": body.model_dump()})
    f = {"user_id": user["id"], "client_id": client_id}
    await db.budgets.update_many(f, {"$set": {"client_name": body.name}})
    await db.services.update_many(f, {"$set": {"client_name": body.name}})
    return {**c, **body.model_dump()}


@router.delete("/clients/{client_id}")
async def delete_client(client_id: str, user: dict = Depends(get_current_user)):
    c = await get_owned_client(user["id"], client_id)
    await db.clients.delete_one({"id": client_id, "user_id": user["id"]})
    await log_activity(user["id"], "cliente", f"Cliente eliminado: {c['name']}", "client", client_id)
    return {"ok": True}
