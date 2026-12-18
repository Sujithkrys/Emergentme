"""New-project and edit-turn pipelines (docs/ARCHITECTURE.md, "Pipeline for a new project").

Each pipeline runs as an asyncio background task. It keeps one `agent-run` chat item updated live,
creates worker jobs and waits for them by polling the jobs row, records frames and videos from job
results, and ends with an `agent-text` reply plus a `video-result` item. Any failure becomes a
friendly `agent-text` error and project status `error`.
"""

from __future__ import annotations

import asyncio
import json
import logging
import time
from collections.abc import Awaitable, Callable, Coroutine
from typing import Any

from . import db, spec_cli
from .chatfmt import run_duration, timestamp_result
from .config import get_settings
from .director import Director, DirectorError, get_director
from .mapping import gradient_for, timeline_for, video_version

log = logging.getLogger("mintframe.pipeline")

TICK_S = 5.0
LEASE_S = 15.0  # pipeline lease heartbeat (pipeline_runs); stale after PIPELINE_STALE_AFTER (60 s)
RECOVER_S = 30.0
INTERRUPTED = "The server restarted while this video was being made. Send a message to try again."


class PipelineError(Exception):
    """A failure with a message that is safe to show in chat."""

    def __init__(self, user_message: str, detail: str | None = None):
        super().__init__(detail or user_message)
        self.user_message = user_message


class JobError(PipelineError):
    pass


# ---------------------------------------------------------------- background tasks

_tasks: set[asyncio.Task[Any]] = set()


def spawn(coro: Coroutine[Any, Any, Any]) -> asyncio.Task[Any]:
    task = asyncio.create_task(coro)
    _tasks.add(task)
    task.add_done_callback(_tasks.discard)
    return task


async def shutdown() -> None:
    for t in list(_tasks):
        t.cancel()
    if _tasks:
        await asyncio.gather(*_tasks, return_exceptions=True)


async def recover_once() -> list[str]:
    s = get_settings()
    ids = await db.recover_interrupted(INTERRUPTED, stale_s=s.pipeline_stale_s)
    if ids:
        log.warning("marked %d interrupted project(s) as failed: %s", len(ids), ", ".join(ids))
    return ids


async def lease_loop() -> None:
    """Keep this process's pipeline leases fresh, and fail projects whose owning process died
    (its lease went stale). Runs for the life of the API process."""
    last_recover = 0.0
    while True:
        try:
            await db.heartbeat_pipelines()
            now = time.monotonic()
            if now - last_recover >= RECOVER_S:
                last_recover = now
                await recover_once()
        except asyncio.CancelledError:
            raise
        except Exception:  # the DB may be briefly unreachable; try again next round
            log.warning("pipeline lease/recovery round failed", exc_info=True)
        await asyncio.sleep(LEASE_S)


# ---------------------------------------------------------------- live agent-run item


class AgentRun:
    """One `agent-run` chat item, updated as the pipeline moves through its steps."""

    def __init__(self, project_id: str):
        self.project_id = project_id
        self.item_id: str | None = None
        self.steps: list[dict[str, Any]] = []
        self.summary: str | None = None
        self.t0 = time.monotonic()
        self._last_flush = 0.0
        self._ticker: asyncio.Task[None] | None = None
        self._lock = asyncio.Lock()

    def payload(self) -> dict[str, Any]:
        p: dict[str, Any] = {
            "id": self.item_id or "",
            "type": "agent-run",
            "durationLabel": run_duration(time.monotonic() - self.t0),
            "steps": self.steps,
        }
        if self.summary:
            p["summary"] = self.summary
        return p

    async def start(self) -> None:
        row = await db.add_chat_item(self.project_id, self.payload())
        self.item_id = str(row["id"])
        self._last_flush = time.monotonic()
        self._ticker = asyncio.create_task(self._tick())

    async def _tick(self) -> None:
        """Keep durationLabel moving while a long step (director call, render) runs."""
        while True:
            await asyncio.sleep(TICK_S)
            try:
                await self.flush(force=False)
            except Exception:  # never let the ticker kill the pipeline
                log.debug("agent-run tick failed", exc_info=True)

    async def flush(self, force: bool = True) -> None:
        if self.item_id is None:
            return
        async with self._lock:  # serialise writes so an older payload never lands last
            now = time.monotonic()
            if not force and now - self._last_flush < 2.0:
                return
            self._last_flush = now
            await db.update_chat_item(self.item_id, self.payload())

    async def step(self, kind: str, label: str, detail: dict[str, str] | None = None) -> int:
        st: dict[str, Any] = {"id": f"st{len(self.steps) + 1}", "kind": kind, "label": label}
        if detail:
            st["detail"] = detail
        self.steps.append(st)
        await self.flush()
        return len(self.steps) - 1

    async def update(
        self, idx: int, label: str | None = None, detail: dict[str, str] | None = None, force: bool = True
    ) -> None:
        if label is not None:
            self.steps[idx]["label"] = label
        if detail is not None:
            self.steps[idx]["detail"] = detail
        await self.flush(force)

    async def finish(self, summary: str | None = None) -> None:
        if self._ticker is not None:
            self._ticker.cancel()
            await asyncio.gather(self._ticker, return_exceptions=True)
            self._ticker = None
        self.summary = summary
        await self.flush()


# ---------------------------------------------------------------- jobs


async def wait_for_job(
    job_id: str,
    kind: str,
    timeout_s: float,
    on_progress: Callable[[float], Awaitable[None]] | None = None,
) -> dict[str, Any]:
    """Poll the jobs row until it is done; raises JobError/PipelineError on failure or timeout.

    `timeout_s` limits one *run* of the job (measured from when it starts running, reset on a retry),
    so time spent queued behind other projects never counts. While queued, the job only fails if no
    worker is active for JOB_QUEUE_TIMEOUT (measured from when it last became queued), or after the
    JOB_MAX_WAIT overall cap.
    """
    s = get_settings()
    start = time.monotonic()
    error_since: float | None = None
    last_progress: float | None = None
    last_status: str | None = None
    queued_since = start
    running_since: float | None = None
    what = "look frames" if kind == "stills" else "video"
    while True:
        job = await db.get_job(job_id)
        if job is None:
            raise PipelineError(f"The {what} job disappeared.")
        status = job["status"]
        now = time.monotonic()
        if status != last_status:
            if status == "queued":
                queued_since = now
            elif status == "running":
                running_since = now
            last_status = status
        if status == "done":
            return job
        if status == "error":
            # The worker retries a failed job once; give it a moment to requeue before giving up.
            error_since = error_since or now
            if (job.get("attempts") or 0) >= 2 or now - error_since >= 3.0:
                raise JobError(
                    f"Rendering the {what} failed: {(job.get('error') or 'unknown error').strip()[:300]}",
                    job.get("error"),
                )
        else:
            error_since = None
        if status == "queued" and now - queued_since > s.job_queue_timeout_s and not await db.worker_active():
            raise PipelineError(
                "The render worker didn't pick up the job. Start it with `cd worker && npm run worker`, "
                "then send a message to try again."
            )
        if status == "running" and running_since is not None and now - running_since > timeout_s:
            raise PipelineError(
                f"Rendering the {what} took longer than {timeout_s / 60:.0f} minutes. Try again."
            )
        if now - start > s.job_max_wait_s:
            raise PipelineError(
                f"The {what} waited too long for the render worker ({s.job_max_wait_s / 60:.0f} minutes). "
                "Try again later."
            )
        progress = float(job.get("progress") or 0.0)
        if on_progress is not None and status == "running" and progress != last_progress:
            last_progress = progress
            await on_progress(progress)
        await asyncio.sleep(s.job_poll_s)


def _pct(p: float) -> str:
    return f"{max(0, min(100, round(p * 100)))}%"


async def look_frames_and_qa(
    run: AgentRun,
    director: Director,
    project_id: str,
    sv: dict[str, Any],
    max_rounds: int,
) -> dict[str, Any]:
    """Stills job -> frames rows -> vision QA; on fail the director fixes the spec (qa-fix) and repeats.

    Returns the spec version to render.
    """
    s = get_settings()
    rounds = 0
    while True:
        idx = await run.step("canvas", "Rendering look frames")

        async def progress(p: float, idx: int = idx) -> None:
            await run.update(idx, label=f"Rendering look frames ({_pct(p)})", force=False)

        job = await db.create_job(project_id, sv["id"], "stills", {})
        done = await wait_for_job(str(job["id"]), "stills", s.stills_timeout_s, progress)
        frames = [
            f for f in ((done.get("result") or {}).get("frames") or []) if f.get("sceneId") and f.get("url")
        ]
        await db.insert_frames(project_id, sv["id"], frames)
        await run.update(idx, label=f"Rendered {len(frames)} look frames")

        if rounds >= max_rounds and rounds > 0:
            break  # the last fix is rendered; no further QA round
        ridx = await run.step("read", "Checking the look frames")
        timeline = await timeline_for(sv)
        try:
            verdict = await director.qa(sv["spec"], timeline or {"scenes": []}, frames) if timeline else None
        except DirectorError as e:
            log.warning("vision QA failed, rendering anyway: %s", e)
            await run.update(
                ridx,
                label="Skipped the vision check",
                detail={"title": "Vision check", "body": e.user_message},
            )
            break
        if verdict is None:
            label = (
                "Skipped the vision check (mock director)"
                if director.mode == "mock"
                else "Skipped the vision check"
            )
            await run.update(ridx, label=label)
            break
        if verdict.passed:
            await run.update(ridx, label="Checked the look frames: all clear")
            break
        body = "\n".join(f"{i['sceneId']}: {i['problem']} Fix: {i['fix']}" for i in verdict.issues)
        n = len(verdict.issues)
        await run.update(
            ridx,
            label=f"Found {n} issue{'s' if n != 1 else ''} in the look frames",
            detail={"title": "Vision check", "body": body},
        )
        if rounds >= max_rounds:
            break
        rounds += 1
        fidx = await run.step("file", "Fixing the look-frame issues")
        result = await director.fix_qa(sv["spec"], verdict.issues)
        sv = await db.insert_spec_version(project_id, result.spec, "qa-fix", result.notes)
        await run.update(
            fidx,
            label=f"Revised the video plan (v{sv['version']})",
            detail={"title": "Fixes", "body": result.notes or body},
        )
    return sv


async def render_video(run: AgentRun, project_id: str, sv: dict[str, Any]) -> dict[str, Any]:
    s = get_settings()
    spec = sv["spec"]
    vidx = await run.step("video", "Rendering the video")

    async def progress(p: float) -> None:
        await run.update(vidx, label=f"Rendering the video ({_pct(p)})", force=False)

    job = await db.create_job(project_id, sv["id"], "render", {"quality": "final"})
    done = await wait_for_job(str(job["id"]), "render", s.render_timeout_s, progress)
    r = done.get("result") or {}
    if not r.get("url"):
        raise JobError("The render finished without a video file.", json.dumps(r)[:500])
    row = await db.insert_video(
        project_id,
        sv["id"],
        url=r["url"],
        poster_url=r.get("posterUrl"),
        duration_sec=float(r.get("durationSec") or 0),
        width=int(r.get("width") or 0),
        height=int(r.get("height") or 0),
        aspect=spec["meta"]["aspect"],
    )
    row = {**row, "resolution": spec["meta"]["resolution"]}
    await run.update(
        vidx,
        label=f"Rendered video v{row['version']}",
        detail={
            "title": "Render",
            "body": json.dumps(
                {
                    "quality": "final",
                    "size": f"{row['width']}x{row['height']}",
                    "durationSec": round(float(row["duration_sec"]), 2),
                    "aspect": row["aspect"],
                },
                indent=2,
            ),
        },
    )
    music = spec["music"]
    await run.step(
        "audio",
        "Scored the music and sound effects",
        detail={
            "title": "Soundtrack",
            "body": f"Synthesised {music['mood']} score at {music['bpm']} bpm, mastered to -14 LUFS; "
            "sound effects placed on the timeline events.",
        },
    )
    return row


async def finish_with_video(
    run: AgentRun, director: Director, project_id: str, sv: dict[str, Any], video: dict[str, Any], kind: str
) -> None:
    project = await db.get_project(project_id)
    title = (project or {}).get("title") or "Untitled video"
    frames = sum(1 for st in run.steps if st["kind"] == "canvas")
    plans = sum(1 for st in run.steps if st["kind"] == "file")
    await run.finish(
        f"Wrote {plans} plan{'s' if plans != 1 else ''}, rendered look frames {frames} time"
        f"{'s' if frames != 1 else ''}, rendered 1 video"
    )
    text = await director.reply(sv["spec"], float(video["duration_sec"]), kind)
    await db.add_chat_item(project_id, {"type": "agent-text", "text": text})
    await db.add_chat_item(
        project_id,
        {
            "type": "video-result",
            "video": video_version(video, title, gradient_for(sv["spec"])),
            "timestamp": timestamp_result(),
        },
    )
    await db.update_project(project_id, status="idle", error=None)


# ---------------------------------------------------------------- failure


def friendly(exc: BaseException) -> str:
    if isinstance(exc, DirectorError):
        return exc.user_message
    if isinstance(exc, PipelineError):
        return exc.user_message
    if isinstance(exc, spec_cli.SpecCliError):
        return "The spec tools failed on our side. Check that packages/spec is built, then try again."
    return "Something went wrong on our side. Please try again."


async def fail(project_id: str, run: AgentRun | None, exc: BaseException, kind: str) -> None:
    message = friendly(exc)
    log.error("pipeline %s failed for %s: %r", kind, project_id, exc, exc_info=exc)
    try:
        # Nobody waits for this project's jobs any more: don't let the worker render orphans.
        cancelled = await db.cancel_jobs(project_id, f"cancelled: the pipeline stopped ({message[:200]})")
        if cancelled:
            log.info("cancelled %d unfinished job(s) of %s", cancelled, project_id)
        if run is not None:
            await run.finish()
        tail = " Your previous video is unchanged." if kind == "edit" else ""
        await db.add_chat_item(
            project_id,
            {"type": "agent-text", "text": f"Sorry, I couldn't finish this video. {message}{tail}"},
        )
        await db.update_project(project_id, status="error", error=message)
    except Exception:  # the DB itself may be the problem
        log.exception("could not record the failure for %s", project_id)


# ---------------------------------------------------------------- pipelines


async def run_new_project(project_id: str, extra_request: str | None = None) -> None:
    run: AgentRun | None = None
    director = get_director()
    try:
        project = await db.get_project(project_id)
        if project is None:
            return
        prompt = project["prompt"]
        if extra_request:
            prompt = f"{prompt}\n\nFollow-up from the user: {extra_request}"
        template_id = project.get("template_id")
        run = AgentRun(project_id)
        await run.start()
        i1 = await run.step(
            "skill", "Loaded SaaS launch template" if template_id == "saas-launch" else "Reading the brief"
        )
        i2 = await run.step("file", "Writing the video plan")
        result = await director.plan(prompt, template_id, project.get("settings") or {})
        spec = result.spec
        await run.update(
            i1,
            label="Loaded SaaS launch template"
            if spec["meta"]["template"] == "saas-launch"
            else "Planned a custom video",
        )
        sv = await db.insert_spec_version(project_id, spec, "director", result.notes)
        await db.update_project(project_id, title=spec["meta"]["title"])
        await run.update(
            i2,
            label="Wrote the video plan",
            detail={"title": "VideoSpec", "body": plan_summary(spec, result.warnings)},
        )
        sv = await look_frames_and_qa(run, director, project_id, sv, max_rounds=2)
        video = await render_video(run, project_id, sv)
        await finish_with_video(run, director, project_id, sv, video, "create")
    except asyncio.CancelledError:
        await _interrupted(project_id, run, "create")
        raise
    except Exception as e:  # noqa: BLE001 - every failure becomes a chat error
        await fail(project_id, run, e, "create")
    finally:
        await _end_lease(project_id)


async def run_edit(project_id: str, request: str) -> None:
    run: AgentRun | None = None
    director = get_director()
    try:
        current = await db.latest_spec_version(project_id)
        if current is None:
            # No plan yet (the first run failed early): plan from scratch with the follow-up.
            await run_new_project(project_id, extra_request=request)
            return
        run = AgentRun(project_id)
        await run.start()
        idx = await run.step("file", "Revising the video plan")
        result = await director.revise(current["spec"], request)
        sv = await db.insert_spec_version(project_id, result.spec, "edit", result.notes)
        await db.update_project(project_id, title=result.spec["meta"]["title"])
        await run.update(
            idx,
            label=f"Revised the video plan (v{sv['version']})",
            detail={"title": "Change note", "body": result.notes or "No notes."},
        )
        sv = await look_frames_and_qa(run, director, project_id, sv, max_rounds=1)
        video = await render_video(run, project_id, sv)
        await finish_with_video(run, director, project_id, sv, video, "edit")
    except asyncio.CancelledError:
        await _interrupted(project_id, run, "edit")
        raise
    except Exception as e:  # noqa: BLE001 - every failure becomes a chat error
        await fail(project_id, run, e, "edit")
    finally:
        await _end_lease(project_id)


async def _end_lease(project_id: str) -> None:
    try:
        await asyncio.shield(db.end_pipeline(project_id))
    except BaseException:  # a stale lease is harmless: recovery only touches `working` projects
        log.debug("could not end the pipeline lease for %s", project_id, exc_info=True)


async def _interrupted(project_id: str, run: AgentRun | None, kind: str) -> None:
    try:
        await asyncio.shield(fail(project_id, run, PipelineError(INTERRUPTED), kind))
    except BaseException:
        log.debug("could not record the interruption for %s", project_id, exc_info=True)


def plan_summary(spec: dict[str, Any], warnings: list[str]) -> str:
    meta = spec["meta"]
    total_beats = sum(s["beats"] for s in spec["scenes"])
    secs = total_beats * 60 / spec["music"]["bpm"]
    lines = [
        (
            f"{meta['title']} · {meta['aspect']} · {meta['resolution']} · {spec['style']['preset']} · "
            f"{len(spec['scenes'])} scenes · {secs:.0f} s"
        ),
        "",
    ]
    for s in spec["scenes"]:
        lines.append(f"{s['id']}  {s['type']:<14} {s['beats']:>2} beats  {s['transition']}")
    if warnings:
        lines += ["", "Warnings kept:"] + [f"- {w}" for w in warnings]
    return "\n".join(lines)
