"""Session auth: bcrypt hashes, JWT in an httpOnly cookie, per-user dependency."""

import os
from datetime import datetime, timedelta, timezone

import bcrypt
import jwt
from fastapi import Depends, HTTPException, Request, Response

from lib.common import parse_iso
from lib.db import db

JWT_SECRET = os.environ["JWT_SECRET"]
COOKIE = "sf_session"
SESSION_DAYS = 7
TRIAL_DAYS = 14


def hash_password(p: str) -> str:
    return bcrypt.hashpw(p.encode(), bcrypt.gensalt()).decode()


def verify_password(p: str, h: str) -> bool:
    try:
        return bcrypt.checkpw(p.encode(), h.encode())
    except ValueError:
        return False


def set_session(resp: Response, user_id: str, session_v: int = 0) -> None:
    # `v` = the user's session version; bumping users.session_v (password change/reset)
    # invalidates every older cookie. Old cookies without `v` count as 0, so nobody is logged out.
    exp = datetime.now(timezone.utc) + timedelta(days=SESSION_DAYS)
    token = jwt.encode({"sub": user_id, "exp": exp, "v": session_v}, JWT_SECRET, algorithm="HS256")
    resp.set_cookie(COOKIE, token, httponly=True, secure=True, samesite="lax",
                    max_age=SESSION_DAYS * 86400, path="/")


def clear_session(resp: Response) -> None:
    resp.delete_cookie(COOKIE, path="/", secure=True, samesite="lax")


async def get_current_user(request: Request) -> dict:
    token = request.cookies.get(COOKIE)
    if not token:
        raise HTTPException(401, "No has iniciado sesión")
    try:
        payload = jwt.decode(token, JWT_SECRET, algorithms=["HS256"])
    except jwt.PyJWTError:
        raise HTTPException(401, "Sesión caducada, vuelve a iniciar sesión")
    user = await db.users.find_one({"id": payload.get("sub")}, {"_id": 0})
    if not user:
        raise HTTPException(401, "Usuario no encontrado")
    if payload.get("v", 0) != user.get("session_v", 0):
        raise HTTPException(401, "Sesión caducada, vuelve a iniciar sesión")
    return user


def plan_status(user: dict) -> str:
    if user.get("plan") == "premium":
        # Cancelled at period end: premium until `cancel_at`, even if the Stripe webhook never arrives.
        cancel_at = user.get("cancel_at")
        if not cancel_at or parse_iso(cancel_at) > datetime.now(timezone.utc):
            return "premium"
    if parse_iso(user["trial_ends_at"]) > datetime.now(timezone.utc):
        return "trial"
    return "expired"


async def require_active_plan(user: dict = Depends(get_current_user)) -> dict:
    if plan_status(user) == "expired":
        raise HTTPException(402, "Tu prueba gratuita ha terminado. Activa el plan Premium para continuar.")
    return user


def user_out(user: dict) -> dict:
    hidden = {"password_hash", "plan", "budget_seq", "stripe_subscription_id", "session_v"}
    out = {k: v for k, v in user.items() if k not in hidden}
    out["plan_status"] = plan_status(user)
    return out
