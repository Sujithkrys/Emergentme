from __future__ import annotations

import asyncio
import os
import sys

# Fast polling and the mock director for every test; set before the settings are first read.
os.environ["JOB_POLL_INTERVAL"] = "0.1"
os.environ["DIRECTOR_MODE"] = "mock"

from app import config

config.get_settings.cache_clear()


def pytest_asyncio_loop_factories(config, item):
    # psycopg async needs the selector loop on Windows.
    if sys.platform == "win32":
        return {"selector": asyncio.SelectorEventLoop}
    return None


def fixture_spec(name: str) -> dict:
    import json
    import subprocess

    s = config.get_settings()
    out = subprocess.run(
        [s.node_bin, str(s.spec_cli), "fixture", name], capture_output=True, check=True, timeout=30
    ).stdout
    return json.loads(out)
