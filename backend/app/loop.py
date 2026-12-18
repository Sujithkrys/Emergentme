"""Selector event loop for uvicorn (psycopg async cannot use Windows' default ProactorEventLoop).

    uv run uvicorn app.main:app --port 8000 --loop app.loop:selector_loop

uvicorn uses a custom `--loop` import string directly as the loop factory. `--reload` already picks
the selector loop on Windows, so the flag only matters without `--reload`.
"""

from __future__ import annotations

import asyncio


def selector_loop() -> asyncio.AbstractEventLoop:
    return asyncio.SelectorEventLoop()
