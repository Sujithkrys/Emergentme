"""Vision QA helpers: load the look frames and turn the verdict into a QAResult.

The prompt (checklist + JSON schema) lives in prompts.py; the Claude call in claude.py.
"""

from __future__ import annotations

import asyncio
import base64
import io
from typing import Any

import httpx

from .base import QAResult

MAX_EDGE = 1568  # the API downscales longer edges anyway
MAX_PNG_BYTES = 1_500_000  # keeps 14 stills well under the 32 MB request limit


def prepare_still(raw: bytes) -> tuple[str, str]:
    """Downscale a still when it is large; returns (base64, media_type)."""
    from PIL import Image

    with Image.open(io.BytesIO(raw)) as img:
        img.load()
        if max(img.size) <= MAX_EDGE and len(raw) <= MAX_PNG_BYTES:
            return base64.standard_b64encode(raw).decode("ascii"), "image/png"
        img = img.convert("RGB")
        img.thumbnail((MAX_EDGE, MAX_EDGE))
        buf = io.BytesIO()
        img.save(buf, format="PNG", optimize=True)
        if buf.tell() <= MAX_PNG_BYTES:
            return base64.standard_b64encode(buf.getvalue()).decode("ascii"), "image/png"
        buf = io.BytesIO()
        img.save(buf, format="JPEG", quality=90)
        return base64.standard_b64encode(buf.getvalue()).decode("ascii"), "image/jpeg"


async def fetch_stills(timeline: dict[str, Any], frames: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Fetch each scene's still over HTTP from its public URL, in scene order."""
    by_scene = {str(f["sceneId"]): f["url"] for f in frames}
    out: list[dict[str, Any]] = []
    async with httpx.AsyncClient(timeout=30.0, follow_redirects=True) as http:
        for scene in timeline["scenes"]:
            url = by_scene.get(scene["id"])
            if not url:
                continue
            r = await http.get(url)
            r.raise_for_status()
            data, media_type = await asyncio.to_thread(prepare_still, r.content)
            out.append(
                {
                    "sceneId": scene["id"],
                    "type": scene["type"],
                    "summary": scene["summary"],
                    "data": data,
                    "mediaType": media_type,
                }
            )
    return out


def parse_verdict(verdict: Any) -> QAResult:
    if not isinstance(verdict, dict):
        return QAResult(passed=True, issues=[])
    issues = [
        {
            "sceneId": str(i.get("sceneId", "")),
            "problem": str(i.get("problem", "")),
            "fix": str(i.get("fix", "")),
        }
        for i in verdict.get("issues") or []
        if isinstance(i, dict)
    ]
    return QAResult(passed=bool(verdict.get("pass")) or not issues, issues=issues)
