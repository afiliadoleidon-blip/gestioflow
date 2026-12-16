"""Small shared helpers: timestamps, activity log, money formatting, WhatsApp links."""

import os
import re
import uuid
from datetime import datetime, timezone
from urllib.parse import quote, urlparse

from fastapi import Request

from lib.db import db

PUBLIC_APP_URL = (os.environ.get("PUBLIC_APP_URL") or "https://gestioflow.app").rstrip("/")
ALLOWED_APP_ORIGINS = {o.strip().rstrip("/") for o in os.environ.get("ALLOWED_APP_ORIGINS", "").split(",") if o.strip()}
ALLOWED_APP_ORIGINS.add(PUBLIC_APP_URL)


def app_base_url(request: Request) -> str:
    """Base URL for links we hand out (PDF share, password reset).

    Uses the browser's Origin/Referer only when it exactly matches an allow-listed app origin
    (official domain, deployed host, preview), so a forged header can never redirect links
    to a foreign site. Falls back to the official domain.
    """
    for raw in (request.headers.get("origin"), request.headers.get("referer")):
        if raw:
            u = urlparse(raw)
            origin = f"{u.scheme}://{u.netloc}"
            if origin in ALLOWED_APP_ORIGINS:
                return origin
    return PUBLIC_APP_URL


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def new_id() -> str:
    return str(uuid.uuid4())


def parse_iso(s: str) -> datetime:
    dt = datetime.fromisoformat(s)
    return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)


def eur(x: float) -> str:
    s = f"{x:,.2f}".replace(",", "X").replace(".", ",").replace("X", ".")
    return f"{s} €"


def fmt_date(iso_date: str) -> str:
    """YYYY-MM-DD -> DD/MM/YYYY"""
    if not iso_date or len(iso_date) < 10:
        return iso_date or ""
    y, m, d = iso_date[:10].split("-")
    return f"{d}/{m}/{y}"


def whatsapp_url(phone: str, text: str) -> str | None:
    digits = re.sub(r"\D", "", phone or "")
    if not digits:
        return None
    if len(digits) == 9:  # Spanish national number
        digits = "34" + digits
    return f"https://wa.me/{digits}?text={quote(text)}"


async def log_activity(user_id: str, type_: str, message: str, entity: str = "", entity_id: str = "") -> None:
    await db.activity.insert_one({
        "id": new_id(), "user_id": user_id, "type": type_, "message": message,
        "entity": entity, "entity_id": entity_id, "created_at": now_iso(),
    })


def clean(doc: dict | None) -> dict | None:
    if doc is not None:
        doc.pop("_id", None)
    return doc
