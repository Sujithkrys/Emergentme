"""Postgres access (psycopg 3, async pool). Tables: supabase/migrations/20261214000000_init.sql."""

from __future__ import annotations

import asyncio
import os
import socket
import sys
from typing import Any
from urllib.parse import urlsplit
from uuid import UUID, uuid4

from psycopg.rows import dict_row
from psycopg.types.json import Jsonb
from psycopg_pool import AsyncConnectionPool

from .config import get_settings

Row = dict[str, Any]

_pool: AsyncConnectionPool | None = None

# This backend process. Pipelines it runs are leased to it in `pipeline_runs` (heartbeat), so other
# processes (a restart, an overlapping deploy) can tell live work from abandoned work.
INSTANCE_ID = os.environ.get("API_INSTANCE_ID") or f"{socket.gethostname()}-{os.getpid()}-{uuid4().hex[:6]}"


def _uses_transaction_pooler(conninfo: str) -> bool:
    """Supabase's transaction pooler (port 6543) cannot keep server-side prepared statements."""
    try:
        return urlsplit(conninfo).port == 6543
    except ValueError:
        return False


def check_event_loop() -> None:
    """psycopg async cannot run on Windows' ProactorEventLoop; fail with a clear message."""
    if sys.platform == "win32" and isinstance(asyncio.get_running_loop(), asyncio.ProactorEventLoop):
        raise RuntimeError(
            "psycopg needs the selector event loop on Windows. Start the API with "
            "`uv run uvicorn app.main:app --reload --port 8000` or add `--loop app.loop:selector_loop`."
        )


async def open_pool(conninfo: str | None = None) -> AsyncConnectionPool:
    global _pool
    check_event_loop()
    if _pool is None:
        url = conninfo or get_settings().database_url
        kwargs: dict[str, Any] = {"autocommit": True, "row_factory": dict_row}
        if _uses_transaction_pooler(url):
            # psycopg prepares a query after 5 runs; the SSE and job polls repeat every second.
            # (Prefer the session pooler or a direct connection: the backend is long-running.)
            kwargs["prepare_threshold"] = None
        _pool = AsyncConnectionPool(
            url,
            min_size=1,
            max_size=10,
            timeout=5.0,
            open=False,
            kwargs=kwargs,
        )
        await _pool.open(wait=False)
    return _pool


async def close_pool() -> None:
    global _pool
    if _pool is not None:
        await _pool.close()
        _pool = None


def pool() -> AsyncConnectionPool:
    if _pool is None:
        raise RuntimeError("database pool is not open")
    return _pool


async def fetchone(sql: str, params: Any = None) -> Row | None:
    async with pool().connection() as conn:
        cur = await conn.execute(sql, params)
        return await cur.fetchone()


async def fetchall(sql: str, params: Any = None) -> list[Row]:
    async with pool().connection() as conn:
        cur = await conn.execute(sql, params)
        return await cur.fetchall()


async def ping(timeout: float = 2.0) -> bool:
    try:
        async with asyncio.timeout(timeout):
            row = await fetchone("select 1 as ok")
        return bool(row and row["ok"] == 1)
    except Exception:  # noqa: BLE001 - any failure means "not reachable"
        return False


# ---------------------------------------------------------------- projects


async def create_project(title: str, prompt: str, template_id: str | None, settings: dict) -> Row:
    """Insert a `working` project and lease its pipeline to this process, in one statement."""
    row = await fetchone(
        """with p as (
             insert into projects (title, prompt, template_id, settings, status)
             values (%s, %s, %s, %s, 'working') returning *
           ), r as (
             insert into pipeline_runs (project_id, owner) select id, %s from p
           )
           select * from p""",
        (title, prompt, template_id, Jsonb(settings), INSTANCE_ID),
    )
    assert row is not None
    return row


async def get_project(project_id: UUID | str) -> Row | None:
    return await fetchone("select * from projects where id = %s", (str(project_id),))


async def list_projects(limit: int = 200) -> list[Row]:
    return await fetchall(
        """select p.id, p.title, p.status, p.updated_at,
                  (select v.poster_url from videos v where v.project_id = p.id
                    order by v.version desc limit 1) as poster_url
             from projects p order by p.updated_at desc limit %s""",
        (limit,),
    )


async def update_project(project_id: UUID | str, **fields: Any) -> None:
    allowed = {"title", "status", "error"}
    keys = [k for k in fields if k in allowed]
    if not keys:
        return
    sets = ", ".join(f"{k} = %s" for k in keys)
    await fetchone(
        f"update projects set {sets} where id = %s returning id",
        (*[fields[k] for k in keys], str(project_id)),
    )


async def try_start_work(project_id: UUID | str) -> bool:
    """Atomically move a project to `working` unless it already is, and lease its pipeline to this
    process. Returns False if busy."""
    row = await fetchone(
        """with p as (
             update projects set status = 'working', error = null
              where id = %s and status <> 'working' returning id
           )
           insert into pipeline_runs (project_id, owner)
           select id, %s from p
           on conflict (project_id) do update
             set owner = excluded.owner, started_at = now(), heartbeat_at = now()
           returning project_id""",
        (str(project_id), INSTANCE_ID),
    )
    return row is not None


async def count_working() -> int:
    row = await fetchone("select count(*) as n from projects where status = 'working'")
    return int(row["n"]) if row else 0


# ---------------------------------------------------------------- pipeline leases


async def heartbeat_pipelines(owner: str = INSTANCE_ID) -> int:
    """Refresh the lease of every pipeline this process runs. Returns how many."""
    rows = await fetchall(
        "update pipeline_runs set heartbeat_at = now() where owner = %s returning project_id", (owner,)
    )
    return len(rows)


async def end_pipeline(project_id: UUID | str, owner: str = INSTANCE_ID) -> None:
    await fetchall(
        "delete from pipeline_runs where project_id = %s and owner = %s returning project_id",
        (str(project_id), owner),
    )


async def fingerprint(project_id: UUID | str) -> str | None:
    """A cheap change marker for SSE: changes whenever anything shown in the Project changes."""
    row = await fetchone(
        """select p.updated_at as p_upd, p.status, p.title,
                  (select max(c.updated_at)::text || ':' || count(*) from chat_items c
                    where c.project_id = p.id) as chat,
                  (select max(s.version) from spec_versions s where s.project_id = p.id) as spec,
                  (select count(*) from frames f where f.project_id = p.id) as frames,
                  (select count(*) from videos v where v.project_id = p.id) as videos
             from projects p where p.id = %s""",
        (str(project_id),),
    )
    if row is None:
        return None
    return "|".join(str(row[k]) for k in ("p_upd", "status", "title", "chat", "spec", "frames", "videos"))


# ---------------------------------------------------------------- spec versions


async def insert_spec_version(project_id: UUID | str, spec: dict, source: str, notes: str | None) -> Row:
    async with pool().connection() as conn, conn.transaction():
        # Serialise version numbering per project.
        await conn.execute("select id from projects where id = %s for update", (str(project_id),))
        cur = await conn.execute(
            """insert into spec_versions (project_id, version, spec, source, notes)
               values (%s, coalesce((select max(version) from spec_versions where project_id = %s), 0) + 1,
                       %s, %s, %s)
               returning *""",
            (str(project_id), str(project_id), Jsonb(spec), source, notes),
        )
        row = await cur.fetchone()
    assert row is not None
    return row


async def latest_spec_version(project_id: UUID | str) -> Row | None:
    return await fetchone(
        "select * from spec_versions where project_id = %s order by version desc limit 1",
        (str(project_id),),
    )


# ---------------------------------------------------------------- chat


async def add_chat_item(project_id: UUID | str, payload: dict) -> Row:
    """Insert a chat item; the payload's `id` is set to the row id."""
    item_id = uuid4()
    payload = {**payload, "id": str(item_id)}
    row = await fetchone(
        "insert into chat_items (id, project_id, payload) values (%s, %s, %s) returning *",
        (str(item_id), str(project_id), Jsonb(payload)),
    )
    assert row is not None
    return row


async def update_chat_item(item_id: UUID | str, payload: dict) -> None:
    await fetchone(
        "update chat_items set payload = %s where id = %s returning id", (Jsonb(payload), str(item_id))
    )


async def list_chat_items(project_id: UUID | str) -> list[Row]:
    return await fetchall("select * from chat_items where project_id = %s order by seq", (str(project_id),))


# ---------------------------------------------------------------- jobs


async def create_job(project_id: UUID | str, spec_version_id: UUID | str, kind: str, params: dict) -> Row:
    row = await fetchone(
        """insert into jobs (project_id, spec_version_id, kind, params)
           values (%s, %s, %s, %s) returning *""",
        (str(project_id), str(spec_version_id), kind, Jsonb(params)),
    )
    assert row is not None
    return row


async def get_job(job_id: UUID | str) -> Row | None:
    return await fetchone("select * from jobs where id = %s", (str(job_id),))


async def worker_active(window_s: int = 120) -> bool:
    """True when some job is running and was touched recently (the worker is alive but busy)."""
    row = await fetchone(
        """select exists (select 1 from jobs where status = 'running'
                            and updated_at > now() - make_interval(secs => %s)) as busy""",
        (window_s,),
    )
    return bool(row and row["busy"])


async def cancel_jobs(project_id: UUID | str, reason: str) -> int:
    """Cancel a project's unfinished jobs (nobody waits for them any more). A running job's worker
    notices on its next heartbeat and stops. Returns how many were cancelled."""
    rows = await fetchall(
        """update jobs set status = 'error', error = %s
            where project_id = %s and status in ('queued', 'running') returning id""",
        (reason, str(project_id)),
    )
    return len(rows)


async def recover_interrupted(message: str, stale_s: float = 60.0) -> list[str]:
    """Projects left `working` whose pipeline lease is missing or stale (the process running it died)
    can never finish: mark them failed, cancel their unfinished jobs and say so in their chat.
    Projects leased to a live process (this one or another instance) are left alone.
    Returns the project ids."""
    rows = await fetchall(
        """update projects p set status = 'error', error = %s
            where p.status = 'working'
              and not exists (select 1 from pipeline_runs r
                               where r.project_id = p.id
                                 and r.heartbeat_at > now() - make_interval(secs => %s))
           returning id""",
        (message, float(stale_s)),
    )
    ids = [str(r["id"]) for r in rows]
    if ids:
        await fetchall(
            "delete from pipeline_runs where project_id = any(%s::uuid[]) returning project_id", (ids,)
        )
        await fetchall(
            """update jobs set status = 'error', error = 'cancelled: the API process running it stopped'
                where status in ('queued', 'running') and project_id = any(%s::uuid[]) returning id""",
            (ids,),
        )
        for pid in ids:
            await add_chat_item(
                pid, {"type": "agent-text", "text": f"Sorry, I couldn't finish this video. {message}"}
            )
    return ids


# ---------------------------------------------------------------- frames and videos


async def insert_frames(project_id: UUID | str, spec_version_id: UUID | str, frames: list[dict]) -> None:
    if not frames:
        return
    async with pool().connection() as conn, conn.transaction():
        await conn.execute("delete from frames where spec_version_id = %s", (str(spec_version_id),))
        for f in frames:
            await conn.execute(
                "insert into frames (project_id, spec_version_id, scene_id, url) values (%s, %s, %s, %s)",
                (str(project_id), str(spec_version_id), str(f["sceneId"]), str(f["url"])),
            )


async def latest_frames(project_id: UUID | str) -> tuple[Row | None, list[Row]]:
    """Frames of the newest spec version that has any frames: `(spec_version_row, frame_rows)`."""
    sv = await fetchone(
        """select s.* from spec_versions s
            where s.project_id = %s and exists (select 1 from frames f where f.spec_version_id = s.id)
            order by s.version desc limit 1""",
        (str(project_id),),
    )
    if sv is None:
        return None, []
    rows = await fetchall(
        "select * from frames where spec_version_id = %s order by created_at", (str(sv["id"]),)
    )
    return sv, rows


async def frames_for_version(spec_version_id: UUID | str) -> list[Row]:
    return await fetchall(
        "select * from frames where spec_version_id = %s order by created_at", (str(spec_version_id),)
    )


async def insert_video(
    project_id: UUID | str,
    spec_version_id: UUID | str,
    url: str,
    poster_url: str | None,
    duration_sec: float,
    width: int,
    height: int,
    aspect: str,
) -> Row:
    async with pool().connection() as conn, conn.transaction():
        await conn.execute("select id from projects where id = %s for update", (str(project_id),))
        cur = await conn.execute(
            """insert into videos (project_id, spec_version_id, version, url, poster_url,
                                       duration_sec, width, height, aspect)
                   values (%s, %s, coalesce((select max(version) from videos where project_id = %s), 0) + 1,
                           %s, %s, %s, %s, %s, %s)
                   returning *""",
            (
                str(project_id),
                str(spec_version_id),
                str(project_id),
                url,
                poster_url,
                duration_sec,
                width,
                height,
                aspect,
            ),
        )
        row = await cur.fetchone()
    assert row is not None
    return row


async def list_videos(project_id: UUID | str) -> list[Row]:
    return await fetchall(
        """select v.*, s.spec->'meta'->>'resolution' as resolution
             from videos v join spec_versions s on s.id = v.spec_version_id
            where v.project_id = %s order by v.version""",
        (str(project_id),),
    )
