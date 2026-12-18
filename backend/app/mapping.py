"""DB rows + latest spec + timeline -> the frontend `Project` (web/src/lib/types.ts).

Optional TypeScript fields are omitted rather than sent as null.
"""

from __future__ import annotations

import logging
import re
from collections import OrderedDict
from typing import Any

from . import db, spec_cli
from .chatfmt import clock_label

log = logging.getLogger("mintframe.mapping")

CREDITS = 100
FRAMES_GROUP = "Look frames"
DEFAULT_GRADIENT = "linear-gradient(160deg,#0f172a 0%,#475569 60%,#e2e8f0 100%)"
_HEX = re.compile(r"^#[0-9a-fA-F]{6}$")

ORIENTATION = {"16:9": "Landscape", "9:16": "Portrait", "1:1": "Square", "3:4": "Portrait"}
ASPECT_RATIO = {"16:9": 16 / 9, "9:16": 9 / 16, "1:1": 1.0, "3:4": 3 / 4}
LANGUAGES = {
    "en": "English",
    "en-US": "English (American)",
    "en-GB": "English (British)",
    "es": "Spanish",
    "fr": "French",
    "de": "German",
    "it": "Italian",
    "pt": "Portuguese",
    "pt-BR": "Portuguese (Brazil)",
    "nl": "Dutch",
    "sv": "Swedish",
    "da": "Danish",
    "no": "Norwegian",
    "fi": "Finnish",
    "pl": "Polish",
    "id": "Indonesian",
    "tr": "Turkish",
}
PRESET_NAMES = {
    "keynote-dark": "Keynote dark",
    "minimal-light": "Minimal light",
    "playful": "Playful",
    "social-reel": "Social reel",
}


def gradient_for(spec: dict[str, Any] | None) -> str:
    pal = ((spec or {}).get("brand") or {}).get("palette") or {}
    bg, surface, accent = pal.get("bg"), pal.get("surface"), pal.get("accent")
    if all(isinstance(c, str) and _HEX.match(c) for c in (bg, surface, accent)):
        return f"linear-gradient(160deg,{bg} 0%,{surface} 55%,{accent} 100%)"
    return DEFAULT_GRADIENT


def _r(x: float, nd: int = 2) -> float:
    v = round(float(x), nd)
    return int(v) if v == int(v) else v


def language_label(code: str | None) -> str:
    if not code:
        return "English"
    return LANGUAGES.get(code) or LANGUAGES.get(code.split("-")[0]) or code


def _media(
    gradient: str,
    aspect: float,
    label: str | None = None,
    src: str | None = None,
    poster: str | None = None,
    kind: str | None = None,
) -> dict[str, Any]:
    m: dict[str, Any] = {"gradient": gradient, "aspect": aspect}
    if label:
        m["label"] = label
    if src:
        m["src"] = src
        m["kind"] = kind or "image"
    if poster:
        m["poster"] = poster
    return m


def build_script(
    project: dict[str, Any], spec: dict[str, Any] | None, timeline: dict[str, Any] | None
) -> dict:
    if not spec or not timeline:
        fmt = (project.get("settings") or {}).get("format", "auto")
        return {
            "title": project.get("title") or "Untitled video",
            "durationSec": 0,
            "orientation": ORIENTATION.get(fmt, "Landscape"),
            "renderNote": "The director is writing the plan." if project.get("status") == "working" else "",
            "language": "English",
            "concept": project.get("prompt") or "",
            "style": "",
            "music": "",
            "beats": [],
            "approved": False,
        }
    meta, brand, style, music = spec["meta"], spec["brand"], spec["style"], spec["music"]
    fps = timeline["fps"]
    pal = brand.get("palette") or {}
    scenes_by_id = {s["id"]: s for s in spec["scenes"]}
    beats = []
    for ts in timeline["scenes"]:
        beat: dict[str, Any] = {
            "start": _r(ts["from"] / fps),
            "end": _r((ts["from"] + ts["durationInFrames"]) / fps),
            "visual": ts["summary"],
        }
        vo = (scenes_by_id.get(ts["id"]) or {}).get("vo")
        if vo:
            beat["voiceover"] = vo
        beats.append(beat)
    drop = music.get("dropSceneId")
    drop_idx = next((i for i, s in enumerate(spec["scenes"]) if s["id"] == drop), None)
    music_text = f"Synthesised {music['mood']} score at {music['bpm']} bpm"
    if drop_idx is not None:
        music_text += f", drop on scene {drop_idx + 1} ({spec['scenes'][drop_idx]['type']})"
    music_text += ". Sound effects follow the on-screen actions."
    style_text = (
        f"{PRESET_NAMES.get(style['preset'], style['preset'])}: {style['background']} background, "
        f"{style['motion']} motion{', film grain' if style.get('grain') else ''}. "
        f"Type {brand['fontDisplay']} / {brand['fontText']}, accent {pal.get('accent')}."
    )
    return {
        "title": meta["title"],
        "durationSec": _r(timeline["totalFrames"] / fps, 1),
        "orientation": ORIENTATION.get(meta["aspect"], "Landscape"),
        "renderNote": f"Renders at {timeline['width']}×{timeline['height']}, {fps} fps ({meta['resolution']})",
        "language": language_label(meta.get("language")),
        "concept": meta["concept"],
        "style": style_text,
        "music": music_text,
        "beats": beats,
        "approved": True,
    }


def video_version(row: dict[str, Any], project_title: str, gradient: str) -> dict[str, Any]:
    width, height = int(row["width"]), int(row["height"])
    resolution = row.get("resolution") or ("1080p" if min(width, height) >= 1080 else "720p")
    return {
        "id": str(row["id"]),
        "title": f"{project_title} v{row['version']}",
        "version": int(row["version"]),
        "resolution": resolution,
        "durationLabel": clock_label(float(row["duration_sec"])),
        "media": _media(
            gradient,
            width / height if height else 16 / 9,
            src=row["url"],
            poster=row.get("poster_url"),
            kind="video",
        ),
    }


def build_project(
    project: dict[str, Any],
    chat_rows: list[dict[str, Any]],
    spec_row: dict[str, Any] | None,
    timeline: dict[str, Any] | None,
    frame_rows: list[dict[str, Any]],
    video_rows: list[dict[str, Any]],
) -> dict[str, Any]:
    spec = spec_row["spec"] if spec_row else None
    gradient = gradient_for(spec)
    title = project.get("title") or "Untitled video"

    chat = []
    for row in chat_rows:
        item = dict(row["payload"])
        item["id"] = str(row["id"])
        chat.append(item)

    frames: list[dict[str, Any]] = []
    scenes: list[dict[str, Any]] = []
    if spec and timeline:
        aspect = timeline["width"] / timeline["height"]
        url_by_scene = {r["scene_id"]: r["url"] for r in frame_rows}
        group = []
        for i, ts in enumerate(timeline["scenes"]):
            src = url_by_scene.get(ts["id"])
            label = f"{i + 1}. {ts['type']}"
            group.append(_media(gradient, aspect, label=label, src=src))
            scenes.append(
                {
                    "id": ts["id"],
                    "index": i + 1,
                    "description": ts["summary"],
                    "media": _media(gradient, aspect, src=src),
                }
            )
        frames.append({"title": FRAMES_GROUP, "frames": group})

    out: dict[str, Any] = {
        "id": str(project["id"]),
        "title": title,
        "status": project.get("status") or "idle",
        "error": project.get("error"),
        "credits": CREDITS,
        "chat": chat,
        "script": build_script(project, spec, timeline),
        "frames": frames,
        "scenes": scenes,
        "videos": [video_version(v, title, gradient) for v in video_rows],
        "canvasVersion": int(spec_row["version"]) if spec_row else 0,
    }
    return out


# ---------------------------------------------------------------- loading


_timeline_cache: OrderedDict[str, dict[str, Any]] = OrderedDict()
_TIMELINE_CACHE_SIZE = 64


async def timeline_for(spec_row: dict[str, Any]) -> dict[str, Any] | None:
    key = str(spec_row["id"])
    if key in _timeline_cache:
        _timeline_cache.move_to_end(key)
        return _timeline_cache[key]
    try:
        tl = await spec_cli.timeline(spec_row["spec"])
    except spec_cli.SpecCliError as e:
        log.warning("timeline failed for spec version %s: %s", key, e)
        return None
    _timeline_cache[key] = tl
    while len(_timeline_cache) > _TIMELINE_CACHE_SIZE:
        _timeline_cache.popitem(last=False)
    return tl


async def load_project(project_id: str) -> dict[str, Any] | None:
    project = await db.get_project(project_id)
    if project is None:
        return None
    chat_rows = await db.list_chat_items(project_id)
    spec_row = await db.latest_spec_version(project_id)
    timeline = await timeline_for(spec_row) if spec_row else None
    _frames_version, frame_rows = await db.latest_frames(project_id)
    video_rows = await db.list_videos(project_id)
    return build_project(project, chat_rows, spec_row, timeline, frame_rows, video_rows)
