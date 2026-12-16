"""Idempotent Stripe catalog setup: GestioFlow Premium 19,90 €/mes. Run: python setup_stripe.py
Internal ids (emergent_product_id / lookup_key) keep their original values so existing payments keep working."""

import os

import stripe
from dotenv import load_dotenv

load_dotenv()
stripe.api_key = os.environ.get("STRIPE_SECRET_KEY") or "sk_test_emergent"

CATALOG = [{
    "emergent_product_id": "serviceflow_premium",
    "name": "GestioFlow Premium",
    "tax_code": "txcd_10103001",
    "prices": [{"lookup_key": "serviceflow_premium_monthly", "amount": 1990, "currency": "eur", "interval": "month"}],
}]


def get_or_create_product(entry):
    for p in stripe.Product.list(active=True).auto_paging_iter():
        if p.to_dict().get("metadata", {}).get("emergent_product_id") == entry["emergent_product_id"]:
            if p.name != entry["name"]:  # display-name only; ids, prices and lookup keys stay unchanged
                p = stripe.Product.modify(p.id, name=entry["name"])
            return p
    return stripe.Product.create(name=entry["name"], tax_code=entry.get("tax_code"),
                                 metadata={"managed_by": "emergent", "emergent_product_id": entry["emergent_product_id"]})


for entry in CATALOG:
    product = get_or_create_product(entry)
    for p in entry["prices"]:
        existing = stripe.Price.list(lookup_keys=[p["lookup_key"]], active=True, limit=1).data
        if existing and (existing[0].unit_amount != p["amount"] or existing[0].currency != p["currency"]):
            stripe.Price.modify(existing[0].id, active=False)
            existing = []
        if not existing:
            kwargs = dict(product=product.id, unit_amount=p["amount"], currency=p["currency"],
                          lookup_key=p["lookup_key"], transfer_lookup_key=True)
            if p.get("interval"):
                kwargs["recurring"] = {"interval": p["interval"]}
            stripe.Price.create(**kwargs)
        print("ok", p["lookup_key"])
