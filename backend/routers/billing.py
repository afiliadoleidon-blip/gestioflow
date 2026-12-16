"""Stripe subscription (claimable sandbox, TEST mode). Premium: 19,90 €/mes."""

import asyncio
import logging
import os
from datetime import datetime, timezone
from urllib.parse import urlparse

import stripe
from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel

from lib.auth import get_current_user, plan_status
from lib.common import ALLOWED_APP_ORIGINS, PUBLIC_APP_URL, log_activity, now_iso
from lib.db import db

router = APIRouter()
logger = logging.getLogger(__name__)

stripe.api_key = os.environ.get("STRIPE_SECRET_KEY") or "sk_test_emergent"
STRIPE_WEBHOOK_SECRET = os.environ.get("STRIPE_WEBHOOK_SECRET", "")
LOOKUP_KEY = "serviceflow_premium_monthly"
PLAN_PRICE = 19.90
# Sandbox account country does not support Stripe Tax (verified: stripe_tax_inactive) → payment only, no tax calc.
# Switch to "calc_only" once the claimed account supports Stripe Tax.
TAX_MODE = "diy"


class CheckoutIn(BaseModel):
    origin_url: str


class CheckoutOut(BaseModel):
    checkout_url: str
    session_id: str


class PaymentStatusOut(BaseModel):
    session_id: str
    status: str
    payment_status: str
    plan_status: str


class PlanOut(BaseModel):
    plan_status: str
    trial_ends_at: str
    premium_since: str | None = None
    cancel_at: str | None = None  # set when cancelled: premium stays active until this date
    price: float
    currency: str
    mode: str


# Stripe subscription statuses after which the customer must lose Premium (renewal failed for good).
ENDED_STATUSES = ("unpaid", "canceled", "incomplete_expired")


def _field(obj, name: str):
    """Read a Stripe object field; None when missing (works across stripe-python versions)."""
    if obj is None:
        return None
    try:
        return obj[name]
    except (KeyError, TypeError, AttributeError):
        return None


def _ts_iso(ts: int | None) -> str | None:
    return datetime.fromtimestamp(ts, timezone.utc).isoformat() if ts else None


def safe_origin(origin_url: str) -> str:
    """Where Stripe sends the user back: only our own app origins (or localhost in dev)."""
    origin = origin_url.strip().rstrip("/")
    host = urlparse(origin).hostname or ""
    if origin in ALLOWED_APP_ORIGINS or (origin.startswith("http://") and host in ("localhost", "127.0.0.1")):
        return origin
    return PUBLIC_APP_URL


async def cancel_subscription_now(subscription_id: str) -> None:
    """Immediate cancel (account deletion). A subscription Stripe no longer knows counts as cancelled."""
    try:
        await asyncio.to_thread(stripe.Subscription.cancel, subscription_id)
    except stripe.error.InvalidRequestError as e:
        logger.info("subscription %s already gone: %s", subscription_id, e.user_message)
    except stripe.error.StripeError as e:
        logger.error("cancel failed for %s: %s", subscription_id, e)
        raise HTTPException(502, "No se pudo cancelar la suscripción en Stripe. Inténtalo de nuevo en unos minutos.")


async def activate_premium(user_id: str, subscription_id: str | None) -> None:
    # Matches users not yet premium, or premium-but-cancelled (re-subscribing after cancel_at).
    res = await db.users.update_one(
        {"id": user_id, "$or": [{"plan": {"$ne": "premium"}}, {"cancel_at": {"$ne": None}}]},
        {"$set": {"plan": "premium", "premium_since": now_iso(), "stripe_subscription_id": subscription_id,
                  "cancel_at": None}})
    if res.modified_count:
        await log_activity(user_id, "suscripcion", "Plan Premium activado (19,90 €/mes)")


@router.get("/billing/plan", response_model=PlanOut)
async def get_plan(user: dict = Depends(get_current_user)):
    return {"plan_status": plan_status(user), "trial_ends_at": user["trial_ends_at"],
            "premium_since": user.get("premium_since"), "cancel_at": user.get("cancel_at"),
            "price": PLAN_PRICE, "currency": "eur",
            "mode": os.environ.get("STRIPE_MODE", "test")}


@router.post("/billing/checkout", response_model=CheckoutOut)
async def create_checkout(body: CheckoutIn, user: dict = Depends(get_current_user)):
    if not body.origin_url.startswith(("https://", "http://localhost")):
        raise HTTPException(400, "Origen no válido")
    origin = safe_origin(body.origin_url)
    if plan_status(user) == "premium":
        raise HTTPException(409, "Ya tienes el plan Premium activo")
    prices = (await asyncio.to_thread(stripe.Price.list, lookup_keys=[LOOKUP_KEY], active=True, limit=1)).data
    if not prices:
        raise HTTPException(500, "Plan no configurado en Stripe")
    price = prices[0]
    kwargs = dict(
        line_items=[{"price": price.id, "quantity": 1}], mode="subscription", customer_email=user["email"],
        success_url=f"{origin}/pago/exito?session_id={{CHECKOUT_SESSION_ID}}",
        cancel_url=f"{origin}/pago/cancelado",
        metadata={"user_id": user["id"], "lookup_key": LOOKUP_KEY}, locale="es",
    )
    try:
        if TAX_MODE != "calc_only":
            raise stripe.error.InvalidRequestError("tax calc disabled", None)
        session = await asyncio.to_thread(stripe.checkout.Session.create, **kwargs,
                                          automatic_tax={"enabled": True}, billing_address_collection="required")
    except stripe.error.InvalidRequestError as e:
        logger.warning("automatic_tax unavailable (%s); creating session without tax calc", e.user_message)
        session = await asyncio.to_thread(stripe.checkout.Session.create, **kwargs)
    now = datetime.now(timezone.utc)
    await db.payment_transactions.insert_one({
        "session_id": session.id, "user_id": user["id"], "lookup_key": LOOKUP_KEY,
        "amount": PLAN_PRICE, "currency": "eur", "status": "initiated", "payment_status": "pending",
        "created_at": now, "updated_at": now})
    return {"checkout_url": session.url, "session_id": session.id}


@router.get("/billing/status/{session_id}", response_model=PaymentStatusOut)
async def payment_status(session_id: str, user: dict = Depends(get_current_user)):
    rec = await db.payment_transactions.find_one({"session_id": session_id, "user_id": user["id"]})
    if not rec:
        raise HTTPException(404, "Transacción no encontrada")
    if rec.get("payment_status") != "paid":
        try:
            s = await asyncio.to_thread(stripe.checkout.Session.retrieve, session_id)
            if s.payment_status == "paid" or s.status == "complete":
                await db.payment_transactions.update_one(
                    {"session_id": session_id, "payment_status": {"$ne": "paid"}},
                    {"$set": {"status": "completed", "payment_status": "paid", "stripe_subscription_id": s.subscription,
                              "updated_at": datetime.now(timezone.utc)}})
                await activate_premium(user["id"], s.subscription)
            elif s.status == "expired":
                await db.payment_transactions.update_one({"session_id": session_id},
                                                         {"$set": {"status": "expired", "payment_status": "expired"}})
            rec = await db.payment_transactions.find_one({"session_id": session_id})
        except stripe.error.StripeError:
            pass
    fresh = await db.users.find_one({"id": user["id"]}, {"_id": 0})
    return {"session_id": session_id, "status": rec["status"], "payment_status": rec["payment_status"],
            "plan_status": plan_status(fresh)}


@router.post("/billing/cancel")
async def cancel_subscription(user: dict = Depends(get_current_user)):
    sub = user.get("stripe_subscription_id")
    if plan_status(user) != "premium":
        raise HTTPException(400, "No tienes una suscripción activa")
    if user.get("cancel_at"):
        raise HTTPException(409, "Tu suscripción ya está cancelada")
    if sub:
        # Cancel at the END of the paid period: the customer keeps Premium for the month already paid.
        try:
            s = await asyncio.to_thread(stripe.Subscription.modify, sub, cancel_at_period_end=True)
            items = _field(_field(s, "items"), "data") or [None]
            ends = _field(s, "cancel_at") or _field(s, "current_period_end") or _field(items[0], "current_period_end")
            cancel_at = _ts_iso(ends)
            if cancel_at:
                await db.users.update_one({"id": user["id"]}, {"$set": {"cancel_at": cancel_at}})
                await log_activity(user["id"], "suscripcion", "Suscripción Premium cancelada: sigue activa hasta el fin del periodo pagado")
                return {"ok": True, "cancel_at": cancel_at}
        except stripe.error.InvalidRequestError as e:  # Stripe no longer has it → just end it here
            logger.info("subscription %s not found on cancel: %s", sub, e.user_message)
        except stripe.error.StripeError as e:
            logger.error("cancel failed: %s", e)
            raise HTTPException(502, "No se pudo cancelar en Stripe. Inténtalo de nuevo en unos minutos.")
    await db.users.update_one({"id": user["id"]}, {"$set": {"plan": "cancelled"}})
    await log_activity(user["id"], "suscripcion", "Suscripción Premium cancelada")
    return {"ok": True, "cancel_at": None}


@router.post("/stripe/webhook")
async def stripe_webhook(request: Request):
    payload = await request.body()
    sig = request.headers.get("stripe-signature", "")
    try:
        event = stripe.Webhook.construct_event(payload, sig, STRIPE_WEBHOOK_SECRET)
    except (stripe.error.SignatureVerificationError, ValueError):
        raise HTTPException(400, "Invalid signature")
    obj, t = event["data"]["object"], event["type"]
    now = datetime.now(timezone.utc)
    if t == "checkout.session.completed":
        await db.payment_transactions.update_one(
            {"session_id": obj["id"], "payment_status": {"$ne": "paid"}},
            {"$set": {"status": "completed", "payment_status": obj.get("payment_status", "paid"),
                      "stripe_subscription_id": obj.get("subscription"), "updated_at": now}})
        uid = (obj.get("metadata") or {}).get("user_id")
        if uid:
            await activate_premium(uid, obj.get("subscription"))
    elif t == "checkout.session.expired":
        await db.payment_transactions.update_one({"session_id": obj["id"]},
                                                 {"$set": {"status": "expired", "payment_status": "expired", "updated_at": now}})
    elif t == "customer.subscription.deleted":
        await db.users.update_one({"stripe_subscription_id": obj["id"]}, {"$set": {"plan": "cancelled", "cancel_at": None}})
    elif t == "customer.subscription.updated":
        # Renewal failed and Stripe gave up retrying (status unpaid/canceled) → Premium ends.
        # "past_due" is left alone: Stripe is still retrying the card.
        status = _field(obj, "status")
        if status in ENDED_STATUSES:
            await db.users.update_one({"stripe_subscription_id": obj["id"]}, {"$set": {"plan": "cancelled", "cancel_at": None}})
        elif status == "active" and not _field(obj, "cancel_at_period_end"):
            # Customer reactivated from Stripe → clear the pending cancellation.
            await db.users.update_one({"stripe_subscription_id": obj["id"], "plan": "premium"}, {"$set": {"cancel_at": None}})
    return {"status": "ok"}
