import hashlib
import logging
import secrets
from datetime import datetime, timedelta, timezone
from html import escape

from fastapi import APIRouter, Depends, HTTPException, Request, Response

from lib import ratelimit
from lib.auth import (TRIAL_DAYS, clear_session, get_current_user, hash_password, set_session,
                      user_out, verify_password)
from lib.common import app_base_url, clean, log_activity, new_id, now_iso, parse_iso
from lib.db import db
from lib.email import button, email_layout, send_email
from routers.billing import cancel_subscription_now
from models.auth import (ChangePasswordIn, DeleteAccountIn, ForgotIn, LoginIn, MessageOut, ProfileUpdate,
                         RegisterIn, ResetIn, UserOut)

router = APIRouter()
logger = logging.getLogger(__name__)

USER_COLLECTIONS = ["clients", "budgets", "services", "expenses", "activity", "ai_requests",
                    "payment_transactions", "password_resets"]

# Brute-force limits. Only FAILED password checks count, so normal use is never blocked.
LOGIN_FAILS, LOGIN_WINDOW = 8, 15 * 60          # 8 wrong passwords per email / 15 min
FORGOT_MAX, FORGOT_WINDOW = 3, 15 * 60          # 3 reset emails per address / 15 min
PWCHECK_FAILS, PWCHECK_WINDOW = 5, 15 * 60      # 5 wrong current-passwords per user / 15 min


@router.post("/auth/register", response_model=UserOut)
async def register(body: RegisterIn, response: Response):
    if not body.accept_terms:
        raise HTTPException(400, "Debes aceptar la política de privacidad y las condiciones")
    email = body.email.lower()
    if await db.users.find_one({"email": email}):
        raise HTTPException(409, "Ya existe una cuenta con este email")
    now = datetime.now(timezone.utc)
    user = {
        **ProfileUpdate(name=body.name, business_name=body.business_name).model_dump(),
        "id": new_id(), "email": email, "password_hash": hash_password(body.password),
        "plan": "trial", "trial_ends_at": (now + timedelta(days=TRIAL_DAYS)).isoformat(),
        "premium_since": None, "budget_seq": 0, "created_at": now.isoformat(),
        "terms_accepted_at": now.isoformat(),
    }
    await db.users.insert_one(user)
    await log_activity(user["id"], "cuenta", "Cuenta creada. ¡Bienvenido a GestioFlow!")
    set_session(response, user["id"], 0)
    return user_out(clean(user))


@router.post("/auth/login", response_model=UserOut)
async def login(body: LoginIn, response: Response):
    email = body.email.lower()
    key = f"login:{email}"
    ratelimit.check(key, LOGIN_FAILS, LOGIN_WINDOW)
    user = await db.users.find_one({"email": email}, {"_id": 0})
    if not user or not verify_password(body.password, user["password_hash"]):
        ratelimit.hit(key, LOGIN_WINDOW)
        raise HTTPException(401, "Email o contraseña incorrectos")
    ratelimit.reset(key)
    set_session(response, user["id"], user.get("session_v", 0))
    return user_out(user)


@router.post("/auth/logout", response_model=MessageOut)
async def logout(response: Response):
    clear_session(response)
    return {"message": "Sesión cerrada"}


@router.get("/auth/me", response_model=UserOut)
async def me(user: dict = Depends(get_current_user)):
    return user_out(user)


@router.post("/auth/forgot-password", response_model=MessageOut)
async def forgot_password(body: ForgotIn, request: Request):
    generic = {"message": "Si el email está registrado, recibirás un enlace para restablecer tu contraseña."}
    # Keyed by address whether or not it exists, so the limit reveals nothing about registered emails.
    ratelimit.limit(f"forgot:{body.email.lower()}", FORGOT_MAX, FORGOT_WINDOW)
    user = await db.users.find_one({"email": body.email.lower()}, {"_id": 0})
    if not user:
        return generic
    token = secrets.token_urlsafe(32)
    await db.password_resets.insert_one({
        "id": new_id(), "user_id": user["id"], "token_hash": hashlib.sha256(token.encode()).hexdigest(),
        "expires_at": (datetime.now(timezone.utc) + timedelta(hours=1)).isoformat(), "used": False,
        "created_at": now_iso(),
    })
    link = f"{app_base_url(request)}/restablecer-contrasena?token={token}"
    html = email_layout(
        "Restablece tu contraseña",
        f'<p>Hola {escape(user["name"])},</p><p>Hemos recibido una solicitud para restablecer la contraseña '
        'de tu cuenta. Pulsa el botón para elegir una nueva. El enlace caduca en 1 hora.</p>'
        + button(link, "Elegir nueva contraseña")
        + '<p style="font-size:13px;color:#4B615E">Si no lo has solicitado, ignora este mensaje: tu contraseña no cambiará.</p>',
    )
    try:
        await send_email(to=user["email"], subject="Restablece tu contraseña de GestioFlow", html=html)
    except HTTPException as e:
        logger.warning("reset email not sent: %s", e.detail)
        raise HTTPException(503, "No hemos podido enviar el email ahora mismo. Inténtalo de nuevo en unos minutos.")
    return generic


@router.post("/auth/reset-password", response_model=MessageOut)
async def reset_password(body: ResetIn):
    h = hashlib.sha256(body.token.encode()).hexdigest()
    rec = await db.password_resets.find_one({"token_hash": h, "used": False})
    if not rec or parse_iso(rec["expires_at"]) < datetime.now(timezone.utc):
        raise HTTPException(400, "El enlace no es válido o ha caducado. Solicita uno nuevo.")
    # $inc session_v: every session opened with the old password is logged out.
    await db.users.update_one({"id": rec["user_id"]},
                              {"$set": {"password_hash": hash_password(body.password)}, "$inc": {"session_v": 1}})
    await db.password_resets.update_many({"user_id": rec["user_id"]}, {"$set": {"used": True}})
    return {"message": "Contraseña actualizada. Ya puedes iniciar sesión."}


@router.put("/auth/profile", response_model=UserOut)
async def update_profile(body: ProfileUpdate, user: dict = Depends(get_current_user)):
    await db.users.update_one({"id": user["id"]}, {"$set": body.model_dump()})
    return user_out({**user, **body.model_dump()})


@router.post("/auth/change-password", response_model=MessageOut)
async def change_password(body: ChangePasswordIn, response: Response, user: dict = Depends(get_current_user)):
    key = f"pwcheck:{user['id']}"
    ratelimit.check(key, PWCHECK_FAILS, PWCHECK_WINDOW)
    if not verify_password(body.current_password, user["password_hash"]):
        ratelimit.hit(key, PWCHECK_WINDOW)
        raise HTTPException(400, "La contraseña actual no es correcta")
    new_v = user.get("session_v", 0) + 1
    await db.users.update_one({"id": user["id"]},
                              {"$set": {"password_hash": hash_password(body.new_password), "session_v": new_v}})
    set_session(response, user["id"], new_v)  # this device stays logged in; every other session ends
    return {"message": "Contraseña actualizada"}


@router.get("/account/export")
async def export_data(user: dict = Depends(get_current_user)):
    """RGPD art. 20 — portabilidad: todos los datos del usuario en JSON."""
    data = {"perfil": user_out(user)}
    for col in ["clients", "budgets", "services", "expenses", "activity"]:
        data[col] = await db[col].find({"user_id": user["id"]}, {"_id": 0}).to_list(10000)
    return data


@router.delete("/account", response_model=MessageOut)
async def delete_account(body: DeleteAccountIn, response: Response, user: dict = Depends(get_current_user)):
    """RGPD art. 17 — derecho de supresión."""
    key = f"pwcheck:{user['id']}"
    ratelimit.check(key, PWCHECK_FAILS, PWCHECK_WINDOW)
    if not verify_password(body.password, user["password_hash"]):
        ratelimit.hit(key, PWCHECK_WINDOW)
        raise HTTPException(400, "La contraseña no es correcta")
    # Stop the Stripe subscription first: a deleted account must never keep being charged.
    # If Stripe can't be reached, nothing is deleted and the user can retry.
    if user.get("stripe_subscription_id"):
        await cancel_subscription_now(user["stripe_subscription_id"])
    for col in USER_COLLECTIONS:
        await db[col].delete_many({"user_id": user["id"]})
    await db.users.delete_one({"id": user["id"]})
    clear_session(response)
    return {"message": "Cuenta y datos eliminados"}
