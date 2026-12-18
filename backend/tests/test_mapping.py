"""The mapping must produce exactly the frontend shape in web/src/lib/types.ts."""

from __future__ import annotations

import re
from datetime import UTC, datetime
from pathlib import Path
from uuid import uuid4

from app import spec_cli
from app.chatfmt import clock_label, run_duration, timestamp_result, timestamp_user
from app.config import REPO_ROOT
from app.mapping import build_project

TYPES_TS = REPO_ROOT / "web" / "src" / "lib" / "types.ts"


def ts_interfaces(path: Path) -> dict[str, tuple[set[str], set[str]]]:
    """`{ name: (required_fields, all_fields) }` for every top-level `export interface`."""
    src = path.read_text(encoding="utf-8")
    src = re.sub(r"/\*.*?\*/", "", src, flags=re.DOTALL)
    src = re.sub(r"//[^\n]*", "", src)
    out: dict[str, tuple[set[str], set[str]]] = {}
    for m in re.finditer(r"export interface (\w+)\s*\{", src):
        i, depth = m.end(), 1
        while depth:
            depth += {"{": 1, "}": -1}.get(src[i], 0)
            i += 1
        body = src[m.end() : i - 1]
        # only depth-0 fields
        flat, d = [], 0
        for ch in body:
            d += {"{": 1, "}": -1}.get(ch, 0)
            flat.append(ch if d == 0 or ch in "{}" else " ")
        fields = re.findall(r"(\w+)(\??):", "".join(flat))
        out[m.group(1)] = ({f for f, opt in fields if not opt}, {f for f, _ in fields})
    return out


IFACES = ts_interfaces(TYPES_TS)


def assert_shape(obj: dict, iface: str) -> None:
    required, allowed = IFACES[iface]
    keys = set(obj)
    assert required <= keys, f"{iface} missing {required - keys}"
    assert keys <= allowed, f"{iface} has extra {keys - allowed}"


async def _fixture_project(with_media: bool):
    spec = await spec_cli.fixture("ledgerly")
    tl = await spec_cli.timeline(spec)
    pid, svid = uuid4(), uuid4()
    now = datetime.now(UTC)
    project = {
        "id": pid,
        "title": "Ledgerly launch",
        "prompt": "p",
        "status": "idle",
        "error": None,
        "settings": {"resolution": "auto", "format": "auto"},
    }
    spec_row = {"id": svid, "version": 2, "spec": spec}
    chat = [
        {"id": uuid4(), "payload": {"id": "", "type": "user", "text": "hi", "timestamp": "6 Dec, 11:13 PM"}},
        {
            "id": uuid4(),
            "payload": {
                "id": "",
                "type": "agent-run",
                "durationLabel": "1m 2s",
                "steps": [{"id": "st1", "kind": "skill", "label": "Loaded"}],
            },
        },
        {"id": uuid4(), "payload": {"id": "", "type": "agent-text", "text": "done"}},
    ]
    frames = (
        [{"scene_id": s["id"], "url": f"http://x/{s['id']}.png", "created_at": now} for s in spec["scenes"]]
        if with_media
        else []
    )
    videos = (
        [
            {
                "id": uuid4(),
                "version": 1,
                "url": "http://x/v.mp4",
                "poster_url": "http://x/p.jpg",
                "duration_sec": 40.0,
                "width": 1920,
                "height": 1080,
                "aspect": "16:9",
                "resolution": "1080p",
            }
        ]
        if with_media
        else []
    )
    return spec, tl, build_project(project, chat, spec_row, tl, frames, videos), chat


async def test_project_shape_matches_types_ts() -> None:
    spec, tl, p, chat = await _fixture_project(with_media=True)
    assert_shape(p, "Project")
    assert p["credits"] == 100 and p["canvasVersion"] == 2 and p["status"] == "idle"

    s = p["script"]
    assert_shape(s, "Script")
    assert s["title"] == "Ledgerly launch" and s["orientation"] == "Landscape" and s["approved"] is True
    assert s["durationSec"] == 40
    assert len(s["beats"]) == len(spec["scenes"])
    for beat, ts, sc in zip(s["beats"], tl["scenes"], spec["scenes"], strict=True):
        assert_shape(beat, "ScriptBeat")
        assert beat["start"] == ts["from"] / 30 and beat["visual"] == ts["summary"]
        assert beat.get("voiceover") == (sc["vo"] or None)
    assert s["beats"][-1]["end"] == 40

    assert [g["title"] for g in p["frames"]] == ["Look frames"]
    for g in p["frames"]:
        assert_shape(g, "FrameGroup")
        for m in g["frames"]:
            assert_shape(m, "Media")
            assert m["kind"] == "image" and m["src"].endswith(".png") and m["aspect"] == 16 / 9

    assert [sc["id"] for sc in p["scenes"]] == [x["id"] for x in spec["scenes"]]
    for i, sc in enumerate(p["scenes"]):
        assert_shape(sc, "Scene")
        assert_shape(sc["media"], "Media")
        assert sc["index"] == i + 1 and sc["media"]["src"]

    (v,) = p["videos"]
    assert_shape(v, "VideoVersion")
    assert_shape(v["media"], "Media")
    assert v["durationLabel"] == "00:40" and v["resolution"] == "1080p" and v["title"] == "Ledgerly launch v1"
    assert v["media"] == {
        "gradient": v["media"]["gradient"],
        "aspect": 16 / 9,
        "src": "http://x/v.mp4",
        "kind": "video",
        "poster": "http://x/p.jpg",
    }

    assert [c["id"] for c in p["chat"]] == [str(r["id"]) for r in chat]
    assert [c["type"] for c in p["chat"]] == ["user", "agent-run", "agent-text"]
    for st in p["chat"][1]["steps"]:
        assert_shape(st, "ToolStep")


async def test_pending_media_falls_back_to_gradients() -> None:
    _, _, p, _ = await _fixture_project(with_media=False)
    assert p["videos"] == []
    for m in p["frames"][0]["frames"]:
        assert set(m) == {"gradient", "aspect", "label"} and m["gradient"].startswith("linear-gradient(")
    for sc in p["scenes"]:
        assert "src" not in sc["media"]


def test_project_without_spec() -> None:
    project = {
        "id": uuid4(),
        "title": "Untitled",
        "prompt": "make a video",
        "status": "working",
        "error": None,
        "settings": {"resolution": "auto", "format": "9:16"},
    }
    p = build_project(project, [], None, None, [], [])
    assert_shape(p, "Project")
    assert_shape(p["script"], "Script")
    assert p["script"]["orientation"] == "Portrait" and p["script"]["beats"] == []
    assert p["frames"] == [] and p["scenes"] == [] and p["canvasVersion"] == 0


def test_chat_formats() -> None:
    d = datetime(2026, 12, 6, 23, 13).astimezone()
    assert timestamp_user(d) == "6 Dec, 11:13 PM"
    assert timestamp_result(d) == "6 Dec '26, 11:13 PM"
    assert timestamp_user(datetime(2026, 1, 9, 0, 5).astimezone()) == "9 Jan, 12:05 AM"
    assert run_duration(62) == "1m 2s" and run_duration(15) == "15s" and run_duration(142) == "2m 22s"
    assert clock_label(16) == "00:16" and clock_label(64.4) == "01:04"
