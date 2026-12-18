"""Calls into @mintframe/spec through its CLI: `node packages/spec/dist/cli.mjs <command>`.

JSON goes in on stdin and comes out on stdout. The CLI exits 0 whenever it wrote JSON (including
`ok: false`), 1 on a crash and 2 on an unknown command (see docs/ARCHITECTURE.md, "CLI").

`subprocess.run` in a worker thread is used instead of asyncio subprocesses: on Windows psycopg
needs the selector event loop, which cannot spawn asyncio subprocesses.
"""

from __future__ import annotations

import asyncio
import json
import subprocess
from typing import Any

from .config import get_settings

FIXTURES = ("ledgerly", "nimbus-ai", "pulseboard")


class SpecCliError(RuntimeError):
    """The CLI could not be run or did not return JSON."""


def _run_sync(args: list[str], payload: Any | None, timeout: float) -> dict[str, Any]:
    s = get_settings()
    if not s.spec_cli.exists():
        raise SpecCliError(
            f"Spec CLI not found at {s.spec_cli}. Build it: cd packages/spec && npm install && npm run build"
        )
    stdin = json.dumps(payload, ensure_ascii=False) if payload is not None else ""
    try:
        proc = subprocess.run(
            [s.node_bin, str(s.spec_cli), *args],
            input=stdin.encode("utf-8"),
            capture_output=True,
            timeout=timeout,
            check=False,
        )
    except FileNotFoundError as e:
        raise SpecCliError(f"Could not run node ({s.node_bin}): {e}") from e
    except subprocess.TimeoutExpired as e:
        raise SpecCliError(f"Spec CLI '{' '.join(args)}' timed out after {timeout:.0f} s") from e
    out = proc.stdout.decode("utf-8", errors="replace").strip()
    err = proc.stderr.decode("utf-8", errors="replace").strip()
    if proc.returncode != 0:
        raise SpecCliError(f"Spec CLI '{' '.join(args)}' exited {proc.returncode}: {(err or out)[-800:]}")
    try:
        data = json.loads(out)
    except json.JSONDecodeError as e:
        raise SpecCliError(f"Spec CLI '{' '.join(args)}' returned invalid JSON: {out[:300]!r}") from e
    if not isinstance(data, dict):
        raise SpecCliError(f"Spec CLI '{' '.join(args)}' returned {type(data).__name__}, expected an object")
    return data


async def run(args: list[str], payload: Any | None = None, timeout: float | None = None) -> dict[str, Any]:
    t = timeout if timeout is not None else get_settings().cli_timeout_s
    return await asyncio.to_thread(_run_sync, args, payload, t)


async def validate(spec: Any) -> dict[str, Any]:
    """`{ ok, errors, warnings, spec }`; `spec` is normalised (null defaults filled)."""
    res = await run(["validate"], spec)
    res.setdefault("errors", [])
    res.setdefault("warnings", [])
    return res


async def timeline(spec: Any) -> dict[str, Any]:
    """`buildTimeline(spec)`; raises SpecCliError when the spec fails the schema."""
    res = await run(["timeline"], spec)
    if res.get("ok") is False:
        raise SpecCliError("timeline: spec failed the schema: " + "; ".join(res.get("errors") or [])[:800])
    return res


async def fixture(name: str) -> dict[str, Any]:
    res = await run(["fixture", name])
    if res.get("ok") is False:
        raise SpecCliError("; ".join(res.get("errors") or [f"unknown fixture {name}"]))
    return res
