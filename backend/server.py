import asyncio
from contextlib import asynccontextmanager, suppress
from fastapi import FastAPI, APIRouter
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
import os
import logging
from pathlib import Path


ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
from lib.db import client, ensure_indexes
from routers import ai, auth, billing, budgets, clients, finance, services


@asynccontextmanager
async def lifespan(app: FastAPI):
    app.state.index_task = asyncio.create_task(ensure_indexes())  # background: a big index build must not block boot
    yield
    app.state.index_task.cancel()
    with suppress(asyncio.CancelledError):
        await app.state.index_task
    client.close()


app = FastAPI(lifespan=lifespan, title="GestioFlow API")

api_router = APIRouter(prefix="/api")


@api_router.get("/")
async def root():
    return {"message": "GestioFlow API", "status": "ok"}


for r in (auth, clients, budgets, services, finance, ai, billing):
    api_router.include_router(r.router)

# Include the router in the main app
app.include_router(api_router)

def cors_origins() -> list[str]:
    """Explicit allow-list. "*" with credentials would let ANY site call the API with the user's
    cookie, so "*" (or unset) falls back to the app's own origins instead."""
    raw = [o.strip().rstrip("/") for o in os.environ.get("CORS_ORIGINS", "").split(",") if o.strip()]
    if not raw or "*" in raw:
        public = os.environ.get("PUBLIC_APP_URL", "https://gestioflow.app").rstrip("/")
        allowed = [o.strip().rstrip("/") for o in os.environ.get("ALLOWED_APP_ORIGINS", "").split(",") if o.strip()]
        raw = list(dict.fromkeys([public, *allowed, "http://localhost:3000", "http://127.0.0.1:3000"]))
    return raw


app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=cors_origins(),
    allow_methods=["*"],
    allow_headers=["*"],
)

logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)
