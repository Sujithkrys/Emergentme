"""Mintframe API. Run: `cd backend && uv run uvicorn app.main:app --reload --port 8000`."""

from __future__ import annotations

import asyncio
import logging
from contextlib import asynccontextmanager

import psycopg
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from psycopg_pool import PoolTimeout

from . import db, pipeline
from .config import get_settings
from .routes import router

log = logging.getLogger("mintframe")


@asynccontextmanager
async def lifespan(app: FastAPI):
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
    s = get_settings()
    log.info("director mode: %s (model %s)", s.director_mode, s.director_model)
    await db.open_pool()
    log.info("instance %s", db.INSTANCE_ID)
    try:
        # Only projects whose pipeline lease is stale are failed, so an overlapping deploy or a
        # second instance never fails live work; the lease loop catches the rest within a minute.
        await asyncio.wait_for(pipeline.recover_once(), timeout=6)
    except Exception as e:  # noqa: BLE001 - the API still starts; /api/health reports db: false
        log.warning("database not reachable at startup: %r", e)
    lease = asyncio.create_task(pipeline.lease_loop())
    try:
        yield
    finally:
        lease.cancel()
        await asyncio.gather(lease, return_exceptions=True)
        await pipeline.shutdown()
        await db.close_pool()


app = FastAPI(title="Mintframe API", version="0.1.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=list(get_settings().web_origins),
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(PoolTimeout)
@app.exception_handler(psycopg.OperationalError)
async def db_unavailable(request: Request, exc: Exception) -> JSONResponse:
    log.warning("database unavailable: %r", exc)
    return JSONResponse(
        status_code=503,
        content={"detail": "Database unavailable. Is local Supabase running? (npx supabase start)"},
    )


app.include_router(router)
