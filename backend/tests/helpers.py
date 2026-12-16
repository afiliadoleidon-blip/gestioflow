"""Shared helpers for tscheck backend tests."""
import uuid

import httpx

from .conftest import API_URL


def unique_suffix() -> str:
    return uuid.uuid4().hex[:8]


def register_fresh_user(client: httpx.Client, prefix: str = "tscheck") -> dict:
    """Registers a brand-new tscheck- user and wires the session cookie onto `client`.

    The backend issues the session cookie with Secure=True; httpx (like a real browser) will
    not re-attach a Secure cookie to a plain http:// request, so we forward it explicitly via a
    default header instead of relying on the cookie jar.
    """
    suffix = unique_suffix()
    email = f"{prefix}-{suffix}@example.com"
    password = "Demo12345!"
    resp = client.post("/auth/register", json={
        "name": f"TsCheck {suffix}",
        "business_name": "TsCheck Business",
        "email": email,
        "password": password,
        "accept_terms": True,
    })
    assert resp.status_code == 200, resp.text
    token = resp.cookies.get("sf_session")
    assert token, "no session cookie returned by /auth/register"
    client.headers["Cookie"] = f"sf_session={token}"
    return {"email": email, "password": password, "user": resp.json(), "token": token}
