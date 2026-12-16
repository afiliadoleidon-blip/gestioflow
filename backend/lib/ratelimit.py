"""Small in-memory rate limiter (per process, no extra dependency).

Keys are emails or user ids, never the client IP: behind the platform proxy every request can
share one IP, and an IP key would lock all users out at once.
"""

import time
from collections import defaultdict, deque

from fastapi import HTTPException

TOO_MANY = "Demasiados intentos. Espera unos minutos e inténtalo de nuevo."

_hits: dict[str, deque] = defaultdict(deque)


def _window(key: str, seconds: float) -> deque:
    now = time.monotonic()
    q = _hits[key]
    while q and now - q[0] > seconds:
        q.popleft()
    if len(_hits) > 50_000:  # bound memory: drop keys with no recent hits
        for k in [k for k, v in _hits.items() if not v]:
            _hits.pop(k, None)
    return q


def check(key: str, limit: int, seconds: float, message: str = TOO_MANY) -> None:
    """Raise 429 if `key` already has `limit` hits inside the window (does not record a hit)."""
    if len(_window(key, seconds)) >= limit:
        raise HTTPException(429, message)


def hit(key: str, seconds: float) -> None:
    """Record one hit for `key`."""
    _window(key, seconds).append(time.monotonic())


def limit(key: str, limit_: int, seconds: float, message: str = TOO_MANY) -> None:
    """check + hit in one call: for actions where every attempt counts."""
    check(key, limit_, seconds, message)
    hit(key, seconds)


def reset(key: str) -> None:
    _hits.pop(key, None)
