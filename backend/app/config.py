"""Settings, read from the repo-root .env (see .env.example). Real environment variables win."""

from __future__ import annotations

import os
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path

from dotenv import load_dotenv

BACKEND_DIR = Path(__file__).resolve().parents[1]
REPO_ROOT = BACKEND_DIR.parent

load_dotenv(REPO_ROOT / ".env", override=False)


def _float(name: str, default: float) -> float:
    try:
        return float(os.environ.get(name, "") or default)
    except ValueError:
        return default


@dataclass(frozen=True)
class Settings:
    database_url: str
    supabase_url: str
    anthropic_api_key: str
    director_mode: str  # resolved: "claude" | "mock"
    director_mode_raw: str  # as configured: auto | claude | mock
    director_model: str
    web_origins: tuple[str, ...]
    node_bin: str
    spec_cli: Path
    spec_schema: Path
    spec_catalog: Path
    director_manual: Path
    job_poll_s: float
    job_queue_timeout_s: float
    stills_timeout_s: float
    render_timeout_s: float
    job_max_wait_s: float
    cli_timeout_s: float
    pipeline_stale_s: float
    max_active_projects: int


def resolve_director_mode(raw: str, has_key: bool) -> str:
    raw = (raw or "auto").strip().lower()
    if raw == "mock":
        return "mock"
    if raw == "claude":
        return "claude" if has_key else "mock"
    return "claude" if has_key else "mock"


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    key = os.environ.get("ANTHROPIC_API_KEY", "").strip()
    raw_mode = os.environ.get("DIRECTOR_MODE", "auto")
    origins = os.environ.get("WEB_ORIGIN", "http://localhost:3000")
    spec_dir = REPO_ROOT / "packages" / "spec"
    return Settings(
        database_url=os.environ.get(
            "DATABASE_URL", "postgresql://postgres:postgres@127.0.0.1:54322/postgres"
        ),
        supabase_url=os.environ.get("SUPABASE_URL", "http://127.0.0.1:54321"),
        anthropic_api_key=key,
        director_mode=resolve_director_mode(raw_mode, bool(key)),
        director_mode_raw=raw_mode,
        director_model=os.environ.get("DIRECTOR_MODEL", "").strip() or "claude-opus-5-5",
        web_origins=tuple(o.strip().rstrip("/") for o in origins.split(",") if o.strip()),
        node_bin=os.environ.get("NODE_BIN", "node"),
        spec_cli=spec_dir / "dist" / "cli.mjs",
        spec_schema=spec_dir / "generated" / "videospec.schema.json",
        spec_catalog=spec_dir / "generated" / "catalog.json",
        director_manual=REPO_ROOT / "docs" / "DIRECTOR-AGENT.md",
        job_poll_s=_float("JOB_POLL_INTERVAL", 1.0),
        job_queue_timeout_s=_float("JOB_QUEUE_TIMEOUT", 120.0),
        stills_timeout_s=_float("STILLS_TIMEOUT", 600.0),
        render_timeout_s=_float("RENDER_TIMEOUT", 1800.0),
        job_max_wait_s=_float("JOB_MAX_WAIT", 3 * 3600.0),
        cli_timeout_s=_float("SPEC_CLI_TIMEOUT", 30.0),
        pipeline_stale_s=_float("PIPELINE_STALE_AFTER", 60.0),
        max_active_projects=int(_float("MAX_ACTIVE_PROJECTS", 4)),
    )
