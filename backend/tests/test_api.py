"""API tests against the real local database (skipped when Supabase is not running).

The render worker is stubbed: a fake worker claims this test's jobs and marks them done with fake
results (or failed). Run these with the real worker stopped, or it may claim the jobs first.
"""

from __future__ import annotations

import asyncio
import dataclasses
import json
import time
import uuid
from typing import Any

import httpx
import pytest
from psycopg.types.json import Jsonb

from app import db, pipeline
from app.director import set_director
from app.director.mock import MockDirector
from app.main import app
from app.routes import project_events

PROMPT = "Launch video for Tallyhawk, an AI bookkeeping app"


class FakeWorker:
    def __init__(self, fail_kind: str | None = None):
        self.project_ids: set[str] = set()
        self.fail_kind = fail_kind
        self.claimed: list[str] = []
        self._task: asyncio.Task | None = None

    async def _loop(self) -> None:
        while True:
            row = None
            if self.project_ids:
                row = await db.fetchone(
                    """update jobs set status = 'running', locked_by = 'pytest', locked_at = now(),
                              attempts = attempts + 1
                        where id = (select id from jobs where status = 'queued' and project_id = any(%s::uuid[])
                                    order by created_at for update skip locked limit 1)
                        returning *""",
                    (list(self.project_ids),),
                )
            if row is None:
                await asyncio.sleep(0.05)
                continue
            self.claimed.append(row["kind"])
            await db.fetchone("update jobs set progress = 0.5 where id = %s returning id", (row["id"],))
            await asyncio.sleep(0.25)
            if row["kind"] == self.fail_kind:
                await db.fetchone(
                    "update jobs set status = 'error', error = 'ffmpeg exploded', attempts = 2 where id = %s returning id",
                    (row["id"],),
                )
                continue
            sv = await db.fetchone("select * from spec_versions where id = %s", (row["spec_version_id"],))
            base = (
                f"http://127.0.0.1:54321/storage/v1/object/public/media/{row['project_id']}/v{sv['version']}"
            )
            if row["kind"] == "stills":
                result: dict[str, Any] = {
                    "frames": [
                        {"sceneId": s["id"], "url": f"{base}/frames/{s['id']}.png", "frame": 30}
                        for s in sv["spec"]["scenes"]
                    ]
                }
            else:
                w, h = {"16:9": (1280, 720), "9:16": (720, 1280), "1:1": (720, 720)}[
                    sv["spec"]["meta"]["aspect"]
                ]
                result = {
                    "url": f"{base}/video.mp4",
                    "posterUrl": f"{base}/poster.jpg",
                    "srtUrl": f"{base}/vo-script.srt",
                    "durationSec": 40.0,
                    "width": w,
                    "height": h,
                }
            await db.fetchone(
                "update jobs set status = 'done', progress = 1, result = %s where id = %s returning id",
                (Jsonb(result), row["id"]),
            )

    def start(self) -> None:
        self._task = asyncio.create_task(self._loop())

    async def stop(self) -> None:
        if self._task:
            self._task.cancel()
            await asyncio.gather(self._task, return_exceptions=True)


@pytest.fixture
async def env():
    await db.open_pool()
    if not await db.ping():
        await db.close_pool()
        pytest.skip("local Supabase database not reachable")
    set_director(MockDirector())
    created: list[str] = []
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://test", timeout=30) as client:
        yield client, created
    await pipeline.shutdown()
    for pid in created:
        await db.fetchone("delete from projects where id = %s returning id", (pid,))
    set_director(None)
    await db.close_pool()


async def wait_until_settled(client: httpx.AsyncClient, pid: str, timeout: float = 90) -> dict:
    deadline = time.monotonic() + timeout
    while time.monotonic() < deadline:
        p = (await client.get(f"/api/projects/{pid}")).json()
        if p["status"] != "working":
            return p
        await asyncio.sleep(0.2)
    raise AssertionError(f"project {pid} still working after {timeout} s")


async def create(client, created, worker, prompt=PROMPT, fmt="16:9") -> dict:
    r = await client.post(
        "/api/projects",
        json={
            "prompt": prompt,
            "templateId": "saas-launch",
            "settings": {"resolution": "720p", "format": fmt},
        },
    )
    assert r.status_code == 200, r.text
    p = r.json()
    created.append(p["id"])
    worker.project_ids.add(p["id"])
    return p


async def test_health(env) -> None:
    client, _ = env
    r = await client.get("/api/health")
    assert r.status_code == 200
    assert r.json() == {"ok": True, "directorMode": "mock", "db": True}


async def test_create_then_edit(env) -> None:
    client, created = env
    worker = FakeWorker()
    worker.start()
    try:
        p = await create(client, created, worker)
        assert p["status"] == "working"
        assert p["chat"][0]["type"] == "user" and p["chat"][0]["text"] == PROMPT
        assert p["chat"][0]["timestamp"]

        p = await wait_until_settled(client, p["id"])
        assert p["status"] == "idle", p.get("error")
        assert p["error"] is None
        assert p["title"] == "Tallyhawk launch"
        assert p["canvasVersion"] == 1
        assert [c["type"] for c in p["chat"]] == ["user", "agent-run", "agent-text", "video-result"]
        run = p["chat"][1]
        assert [s["kind"] for s in run["steps"]] == ["skill", "file", "canvas", "read", "video", "audio"]
        assert run["steps"][0]["label"] == "Loaded SaaS launch template"
        assert run["durationLabel"].endswith("s") and run["summary"]
        assert p["chat"][2]["text"].startswith("A 40-second launch film for Tallyhawk")
        (video,) = p["videos"]
        assert video["version"] == 1 and video["resolution"] == "720p" and video["durationLabel"] == "00:40"
        assert video["media"]["kind"] == "video" and video["media"]["src"].endswith("/video.mp4")
        assert p["chat"][3]["video"] == video
        assert all(m.get("src") for m in p["frames"][0]["frames"])
        assert all(s["media"].get("src") for s in p["scenes"])
        assert p["script"]["orientation"] == "Landscape" and p["script"]["beats"]
        assert worker.claimed == ["stills", "render"]

        listing = (await client.get("/api/projects")).json()
        row = next(x for x in listing if x["id"] == p["id"])
        assert row["status"] == "idle" and row["posterUrl"].endswith("/poster.jpg") and row["updatedAt"]

        r = await client.post(
            f"/api/projects/{p['id']}/messages", json={"text": "Make a vertical version for Reels"}
        )
        assert r.status_code == 200
        assert r.json()["status"] == "working"
        busy = await client.post(f"/api/projects/{p['id']}/messages", json={"text": "and lighter"})
        assert busy.status_code == 409

        p = await wait_until_settled(client, p["id"])
        assert p["status"] == "idle", p.get("error")
        assert p["canvasVersion"] == 2
        assert p["script"]["orientation"] == "Portrait"
        assert [v["version"] for v in p["videos"]] == [1, 2]
        assert p["videos"][1]["media"]["aspect"] == 720 / 1280
        assert [c["type"] for c in p["chat"]][4:] == ["user", "agent-run", "agent-text", "video-result"]
        assert [s["kind"] for s in p["chat"][5]["steps"]] == ["file", "canvas", "read", "video", "audio"]
        assert p["chat"][6]["text"].startswith("Here is the updated cut")
        sources = await db.fetchall(
            "select source from spec_versions where project_id = %s order by version", (p["id"],)
        )
        assert [s["source"] for s in sources] == ["director", "edit"]
    finally:
        await worker.stop()


async def test_render_failure_is_reported_in_chat(env) -> None:
    client, created = env
    worker = FakeWorker(fail_kind="render")
    worker.start()
    try:
        p = await create(client, created, worker)
        p = await wait_until_settled(client, p["id"])
        assert p["status"] == "error"
        assert "ffmpeg exploded" in p["error"]
        last = p["chat"][-1]
        assert last["type"] == "agent-text" and last["text"].startswith(
            "Sorry, I couldn't finish this video."
        )
        assert p["videos"] == []
        assert not any(c["type"] == "video-result" for c in p["chat"])
        # A failed project accepts a new message.
        r = await client.post(f"/api/projects/{p['id']}/messages", json={"text": "try again"})
        assert r.status_code == 200
        p = await wait_until_settled(client, p["id"])
        assert p["status"] == "error" and p["chat"][-1]["text"].endswith("Your previous video is unchanged.")
    finally:
        await worker.stop()


async def test_not_found_and_validation(env) -> None:
    client, _ = env
    assert (await client.get(f"/api/projects/{uuid.uuid4()}")).status_code == 404
    assert (await client.get("/api/projects/not-a-uuid")).status_code == 404
    assert (
        await client.post(f"/api/projects/{uuid.uuid4()}/messages", json={"text": "hi"})
    ).status_code == 404
    assert (await client.post("/api/projects", json={"prompt": "", "templateId": None})).status_code == 422
    bad = {"prompt": "x", "templateId": None, "settings": {"resolution": "4k", "format": "auto"}}
    assert (await client.post("/api/projects", json=bad)).status_code == 422


class _Req:
    async def is_disconnected(self) -> bool:
        return False


async def test_sse_sends_project_then_changes(env) -> None:
    client, created = env
    worker = FakeWorker()
    p = await create(client, created, worker)  # worker not started: the pipeline waits on the stills job
    resp = await project_events(p["id"], _Req())
    it = aiter(resp.body_iterator)
    try:
        first = await asyncio.wait_for(anext(it), 10)
        assert first["event"] == "project"
        data = json.loads(first["data"])
        assert data["id"] == p["id"] and data["status"] == "working"
        # The live agent-run item changes as the pipeline moves on, so another event follows.
        second = await asyncio.wait_for(anext(it), 15)
        assert second["event"] == "project"
        assert json.loads(second["data"]) != data
    finally:
        await it.aclose()


# ---------------------------------------------------------------- robustness


async def _project_with_job(title: str, status: str = "queued") -> tuple[str, str]:
    p = await db.create_project(title, "prompt", None, {})
    pid = str(p["id"])
    sv = await db.insert_spec_version(pid, {"stub": True}, "director", None)
    job = await db.create_job(pid, sv["id"], "stills", {})
    if status != "queued":
        await db.fetchone(
            "update jobs set status = %s, locked_by = 'pytest', locked_at = now() where id = %s returning id",
            (status, job["id"]),
        )
    return pid, str(job["id"])


async def test_recovery_only_fails_projects_with_stale_leases(env) -> None:
    _, created = env
    live, live_job = await _project_with_job("Live elsewhere")
    dead, dead_job = await _project_with_job("Dead owner", status="running")
    created += [live, dead]
    # `live` is leased to another, healthy instance; `dead`'s owner stopped heartbeating.
    await db.fetchone(
        "update pipeline_runs set owner = 'other-instance' where project_id = %s returning project_id",
        (live,),
    )
    await db.fetchone(
        "update pipeline_runs set heartbeat_at = now() - interval '5 minutes' where project_id = %s "
        "returning project_id",
        (dead,),
    )
    ids = await db.recover_interrupted(pipeline.INTERRUPTED, stale_s=60)
    assert dead in ids and live not in ids
    assert (await db.get_project(live))["status"] == "working"
    assert (await db.get_job(live_job))["status"] == "queued"
    d = await db.get_project(dead)
    assert d["status"] == "error" and d["error"] == pipeline.INTERRUPTED
    j = await db.get_job(dead_job)
    assert j["status"] == "error" and j["error"].startswith("cancelled")
    assert await db.fetchone("select 1 from pipeline_runs where project_id = %s", (dead,)) is None
    # The live one's lease is refreshed by its owner's heartbeat.
    assert await db.heartbeat_pipelines("other-instance") >= 1


async def test_failed_pipeline_cancels_its_jobs(env) -> None:
    _, created = env
    pid, job_id = await _project_with_job("Gives up")
    created.append(pid)
    await pipeline.fail(
        pid, None, pipeline.PipelineError("The render worker didn't pick up the job."), "create"
    )
    job = await db.get_job(job_id)
    assert job["status"] == "error" and job["error"].startswith("cancelled: the pipeline stopped")
    assert (await db.get_project(pid))["status"] == "error"


async def test_queue_time_does_not_count_against_the_run_timeout(env, monkeypatch) -> None:
    _, created = env
    pid, job_id = await _project_with_job("Queued behind others")
    created.append(pid)
    s = dataclasses.replace(pipeline.get_settings(), job_poll_s=0.05, job_queue_timeout_s=0.2)
    monkeypatch.setattr(pipeline, "get_settings", lambda: s)

    async def busy_worker() -> bool:  # another project's render is running
        return True

    monkeypatch.setattr(db, "worker_active", busy_worker)

    async def worker() -> None:
        await asyncio.sleep(0.8)  # queued for longer than both timeouts below
        await db.fetchone("update jobs set status = 'running' where id = %s returning id", (job_id,))
        await asyncio.sleep(0.2)
        await db.fetchone(
            "update jobs set status = 'done', result = '{}'::jsonb where id = %s returning id", (job_id,)
        )

    t = asyncio.create_task(worker())
    done = await pipeline.wait_for_job(job_id, "stills", timeout_s=0.5)
    await t
    assert done["status"] == "done"

    # A run that really exceeds the timeout still fails.
    pid2, job2 = await _project_with_job("Runs too long", status="running")
    created.append(pid2)
    with pytest.raises(pipeline.PipelineError, match="took longer"):
        await pipeline.wait_for_job(job2, "stills", timeout_s=0.3)


async def test_worker_down_is_measured_from_when_the_job_was_last_queued(env, monkeypatch) -> None:
    _, created = env
    pid, job_id = await _project_with_job("Worker down")
    created.append(pid)
    s = dataclasses.replace(pipeline.get_settings(), job_poll_s=0.05, job_queue_timeout_s=0.3)
    monkeypatch.setattr(pipeline, "get_settings", lambda: s)

    async def idle_worker() -> bool:
        return False

    monkeypatch.setattr(db, "worker_active", idle_worker)
    with pytest.raises(pipeline.PipelineError, match="didn't pick up"):
        await pipeline.wait_for_job(job_id, "stills", timeout_s=60)


async def test_capacity_limit_returns_429(env, monkeypatch) -> None:
    client, created = env
    pid, _ = await _project_with_job("Busy")
    created.append(pid)
    from app import routes

    s = dataclasses.replace(routes.get_settings(), max_active_projects=1)
    monkeypatch.setattr(routes, "get_settings", lambda: s)
    r = await client.post("/api/projects", json={"prompt": "One more", "templateId": None})
    assert r.status_code == 429 and "already being made" in r.json()["detail"]
