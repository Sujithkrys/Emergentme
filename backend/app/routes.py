"""HTTP API (docs/ARCHITECTURE.md, "Backend")."""

from __future__ import annotations

import asyncio
import hashlib
import json
import logging
import time
from typing import Any, Literal
from uuid import UUID

from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel, Field
from sse_starlette import EventSourceResponse

from . import db, pipeline
from .chatfmt import timestamp_user
from .config import get_settings
from .director.mock import short_title
from .mapping import load_project

log = logging.getLogger("mintframe.api")

router = APIRouter(prefix="/api")

SSE_POLL_S = 1.0
SSE_PING_S = 15.0


class VideoSettingsIn(BaseModel):
    resolution: Literal["auto", "720p", "1080p"] = "auto"
    format: Literal["auto", "9:16", "3:4", "1:1", "16:9"] = "auto"


class CreateProjectIn(BaseModel):
    prompt: str = Field(min_length=1, max_length=20000)
    templateId: str | None = None
    settings: VideoSettingsIn = Field(default_factory=VideoSettingsIn)


class MessageIn(BaseModel):
    text: str = Field(min_length=1, max_length=20000)


def _project_id(value: str) -> str:
    try:
        return str(UUID(value))
    except ValueError:
        raise HTTPException(status_code=404, detail="Project not found") from None


async def _load_or_404(project_id: str) -> dict[str, Any]:
    project = await load_project(project_id)
    if project is None:
        raise HTTPException(status_code=404, detail="Project not found")
    return project


@router.get("/health")
async def health() -> dict[str, Any]:
    return {"ok": True, "directorMode": get_settings().director_mode, "db": await db.ping()}


async def _check_capacity() -> None:
    """Cheap guard against runaway cost (each project = director calls + minutes of render CPU).
    Not a substitute for auth: see docs/ARCHITECTURE.md ("Before a public deploy")."""
    limit = get_settings().max_active_projects
    if limit > 0 and await db.count_working() >= limit:
        raise HTTPException(
            status_code=429,
            detail=f"{limit} videos are already being made. Wait for one to finish, then try again.",
        )


@router.post("/projects")
async def create_project(body: CreateProjectIn) -> dict[str, Any]:
    prompt = body.prompt.strip()
    if not prompt:
        raise HTTPException(status_code=422, detail="Prompt is empty")
    await _check_capacity()
    template_id = body.templateId if body.templateId == "saas-launch" else None
    row = await db.create_project(short_title(prompt), prompt, template_id, body.settings.model_dump())
    project_id = str(row["id"])
    await db.add_chat_item(project_id, {"type": "user", "text": prompt, "timestamp": timestamp_user()})
    pipeline.spawn(pipeline.run_new_project(project_id))
    return await _load_or_404(project_id)


@router.get("/projects")
async def list_projects() -> list[dict[str, Any]]:
    rows = await db.list_projects()
    return [
        {
            "id": str(r["id"]),
            "title": r["title"],
            "status": r["status"],
            "posterUrl": r["poster_url"],
            "updatedAt": r["updated_at"].isoformat(),
        }
        for r in rows
    ]


@router.get("/projects/{project_id}")
async def get_project(project_id: str) -> dict[str, Any]:
    return await _load_or_404(_project_id(project_id))


@router.post("/projects/{project_id}/messages")
async def post_message(project_id: str, body: MessageIn) -> dict[str, Any]:
    pid = _project_id(project_id)
    text = body.text.strip()
    if not text:
        raise HTTPException(status_code=422, detail="Message is empty")
    if await db.get_project(pid) is None:
        raise HTTPException(status_code=404, detail="Project not found")
    await _check_capacity()
    if not await db.try_start_work(pid):
        raise HTTPException(
            status_code=409, detail="The director is still working on this video. Wait for it to finish."
        )
    await db.add_chat_item(pid, {"type": "user", "text": text, "timestamp": timestamp_user()})
    pipeline.spawn(pipeline.run_edit(pid, text))
    return await _load_or_404(pid)


@router.get("/projects/{project_id}/events")
async def project_events(project_id: str, request: Request) -> EventSourceResponse:
    pid = _project_id(project_id)
    if await db.get_project(pid) is None:
        raise HTTPException(status_code=404, detail="Project not found")

    async def stream():
        last_fp: str | None = None
        last_hash: str | None = None
        last_ping = time.monotonic()
        while True:
            if await request.is_disconnected():
                break
            try:
                fp = await db.fingerprint(pid)
                if fp is None:
                    yield {"event": "error", "data": json.dumps({"detail": "Project not found"})}
                    break
                if fp != last_fp:
                    project = await load_project(pid)
                    if project is not None:
                        last_fp = fp
                        data = json.dumps(project, ensure_ascii=False, separators=(",", ":"), default=str)
                        digest = hashlib.sha256(data.encode("utf-8")).hexdigest()
                        if digest != last_hash:
                            last_hash = digest
                            yield {"event": "project", "data": data}
            except Exception:
                log.warning("SSE poll failed for %s", pid, exc_info=True)
            now = time.monotonic()
            if now - last_ping >= SSE_PING_S:
                last_ping = now
                yield {"event": "ping", "data": ""}
            await asyncio.sleep(SSE_POLL_S)

    return EventSourceResponse(
        stream(), ping=0, headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"}
    )
