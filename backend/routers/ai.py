from fastapi import APIRouter, Depends, HTTPException

from lib import ratelimit
from lib.ai import ask_gemini, extract_json
from lib.auth import require_active_plan
from lib.common import eur, fmt_date, new_id, now_iso
from lib.db import db
from models.business import AIDraft, AIDraftIn, AIMessageIn, AIMessageOut, MaterialLine

router = APIRouter()

# Each AI call spends paid credits: cap it per user (generous for real use, stops abuse and loops).
AI_MAX, AI_WINDOW = 30, 10 * 60
AI_LIMIT_MSG = "Has hecho muchas peticiones al asistente seguidas. Espera unos minutos y vuelve a intentarlo."

DRAFT_SYSTEM = (
    "Eres un profesional técnico de servicios en España (electricidad, fontanería, climatización, "
    "instalaciones, mantenimiento y reparaciones) experto en elaborar presupuestos conforme a la normativa "
    "española aplicable. Respondes SOLO con JSON válido, sin texto adicional ni markdown. Usa precios de "
    "referencia de mercado en España, en euros y SIN IVA, para materiales profesionales del oficio que corresponda."
)

DRAFT_PROMPT = """Actividad del profesional: {trade}.
Descripción del trabajo del cliente:
\"\"\"{desc}\"\"\"

Tarifa de mano de obra del profesional: {rate} €/h.

Devuelve un JSON con esta forma exacta:
{{"title": "título corto y profesional del trabajo",
 "description": "descripción técnica profesional (2-4 frases) del alcance del trabajo",
 "materials": [{{"description": "material concreto con sus características técnicas", "quantity": número, "unit": "ud|m|h|kit", "unit_price": número}}],
 "labor_hours": número estimado de horas,
 "notes": "observaciones o supuestos (1-2 frases)"}}
Incluye entre 3 y 12 materiales realistas. Usa punto como separador decimal en los números."""

PURPOSES = {
    "seguimiento": "un mensaje de seguimiento cordial y no insistente para un presupuesto enviado sin respuesta",
    "envio": "un mensaje para enviar el presupuesto al cliente",
    "aceptacion": "un mensaje de agradecimiento por aceptar el presupuesto y proponer fecha de inicio",
    "recordatorio_pago": "un recordatorio de pago amable y profesional",
    "cita": "un mensaje para confirmar una cita/visita técnica",
    "libre": "un mensaje profesional para el cliente",
}


@router.post("/ai/budget-draft", response_model=AIDraft)
async def budget_draft(body: AIDraftIn, user: dict = Depends(require_active_plan)):
    ratelimit.limit(f"ai:{user['id']}", AI_MAX, AI_WINDOW, AI_LIMIT_MSG)
    text = await ask_gemini(DRAFT_SYSTEM, DRAFT_PROMPT.format(trade=user.get("trade") or "deducir del trabajo descrito", desc=body.description, rate=user.get("labor_rate", 35)))
    data = extract_json(text)
    try:
        materials = [MaterialLine(description=str(m["description"])[:200], quantity=float(m.get("quantity", 1)),
                                  unit=str(m.get("unit", "ud"))[:10], unit_price=float(m.get("unit_price", 0)))
                     for m in data.get("materials", [])]
        draft = AIDraft(title=str(data.get("title", "Presupuesto"))[:150], description=str(data.get("description", ""))[:3000],
                        materials=materials, labor_hours=float(data.get("labor_hours", 0)), notes=str(data.get("notes", ""))[:2000])
    except (KeyError, TypeError, ValueError):
        raise HTTPException(502, "La IA devolvió un formato inesperado. Inténtalo de nuevo.")
    await db.ai_requests.insert_one({"id": new_id(), "user_id": user["id"], "kind": "budget_draft",
                                     "input": body.description, "output": draft.model_dump(), "created_at": now_iso()})
    return draft


@router.post("/ai/message", response_model=AIMessageOut)
async def ai_message(body: AIMessageIn, user: dict = Depends(require_active_plan)):
    ratelimit.limit(f"ai:{user['id']}", AI_MAX, AI_WINDOW, AI_LIMIT_MSG)
    ctx = []
    client_name = ""
    if body.budget_id:
        b = await db.budgets.find_one({"id": body.budget_id, "user_id": user["id"]}, {"_id": 0})
        if not b:
            raise HTTPException(404, "Presupuesto no encontrado")
        client_name = b["client_name"]
        ctx.append(f"Presupuesto {b['number']} «{b['title']}», total {eur(b['totals']['total'])} IVA incl., "
                   f"estado {b['status']}, válido hasta {fmt_date(b['valid_until'])}.")
        if b.get("sent_at"):
            ctx.append(f"Enviado el {fmt_date(b['sent_at'][:10])}.")
    if body.client_id and not client_name:
        c = await db.clients.find_one({"id": body.client_id, "user_id": user["id"]}, {"_id": 0})
        if not c:
            raise HTTPException(404, "Cliente no encontrado")
        client_name = c["name"]
    if client_name:
        ctx.append(f"Cliente: {client_name}.")
    ctx.append(f"Remitente: {user['name']} de {user.get('business_name') or user['name']} ({user.get('trade') or 'profesional de servicios'}).")
    if body.instructions:
        ctx.append(f"Indicaciones adicionales: {body.instructions}")
    system = ("Eres un asistente de comunicación para profesionales autónomos y pequeñas empresas de servicios en España. Escribes en español de España, "
              "con tono profesional, cercano y breve (máx. 90 palabras), apto para WhatsApp o email. Trata al cliente de usted. "
              "Devuelve solo el texto del mensaje, sin comillas ni explicaciones. No inventes datos que no se indiquen.")
    msg = await ask_gemini(system, f"Redacta {PURPOSES[body.purpose]}.\nContexto:\n" + "\n".join(ctx))
    await db.ai_requests.insert_one({"id": new_id(), "user_id": user["id"], "kind": f"message:{body.purpose}",
                                     "input": body.model_dump(), "output": msg, "created_at": now_iso()})
    return {"message": msg.strip().strip('"')}
