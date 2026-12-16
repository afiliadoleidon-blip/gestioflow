"""Shared Mongo handle — import `client`/`db` from here (server.py, routers, seed.py)."""

import logging
import os
from pathlib import Path

from dotenv import load_dotenv
from motor.motor_asyncio import AsyncIOMotorClient
from pymongo import ASCENDING, DESCENDING, IndexModel

load_dotenv(Path(__file__).parent.parent / ".env")

mongo_url = os.environ["MONGO_URL"]
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ["DB_NAME"]]

logger = logging.getLogger(__name__)

# One entry per collection: every field a route filters, sorts, or dedupes on. Applied by ensure_indexes() at startup.
INDEXES: dict[str, list[IndexModel]] = {
    "users": [IndexModel([("id", ASCENDING)], name="id", unique=True),
              IndexModel([("email", ASCENDING)], name="email", unique=True),
              IndexModel([("stripe_subscription_id", ASCENDING)], name="sub")],
    "clients": [IndexModel([("id", ASCENDING)], name="id", unique=True),
                IndexModel([("user_id", ASCENDING), ("name", ASCENDING)], name="user_name")],
    "budgets": [IndexModel([("id", ASCENDING)], name="id", unique=True),
                IndexModel([("share_token", ASCENDING)], name="share_token", unique=True),
                IndexModel([("user_id", ASCENDING), ("created_at", DESCENDING)], name="user_created"),
                IndexModel([("user_id", ASCENDING), ("status", ASCENDING), ("sent_at", ASCENDING)], name="user_status_sent"),
                IndexModel([("user_id", ASCENDING), ("client_id", ASCENDING)], name="user_client")],
    "services": [IndexModel([("id", ASCENDING)], name="id", unique=True),
                 IndexModel([("user_id", ASCENDING), ("date", DESCENDING)], name="user_date"),
                 IndexModel([("user_id", ASCENDING), ("client_id", ASCENDING)], name="user_client")],
    "expenses": [IndexModel([("id", ASCENDING)], name="id", unique=True),
                 IndexModel([("user_id", ASCENDING), ("date", DESCENDING)], name="user_date")],
    "activity": [IndexModel([("user_id", ASCENDING), ("created_at", DESCENDING)], name="user_created")],
    "ai_requests": [IndexModel([("user_id", ASCENDING), ("created_at", DESCENDING)], name="user_created")],
    "password_resets": [IndexModel([("token_hash", ASCENDING)], name="token_hash"),
                        IndexModel([("user_id", ASCENDING)], name="user")],
    "payment_transactions": [IndexModel([("session_id", ASCENDING)], name="session_id", unique=True)],
}


async def ensure_indexes() -> None:
    for collection, models in INDEXES.items():
        for model in models:  # one at a time so a bad spec skips only itself
            try:
                await db[collection].create_indexes([model])
            except Exception as exc:  # never block boot on an index; the log line names what to fix
                logger.error("ensure_indexes(%s.%s): %s", collection, model.document["name"], exc)
