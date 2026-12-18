"""Shared director types and the template chat reply."""

from __future__ import annotations

import re
from dataclasses import dataclass, field
from typing import Any, Protocol


class DirectorError(Exception):
    """A director failure with a message that is safe and friendly to show in chat."""

    def __init__(self, user_message: str, detail: str | None = None):
        super().__init__(detail or user_message)
        self.user_message = user_message
        self.detail = detail


@dataclass
class DirectorResult:
    spec: dict[str, Any]
    warnings: list[str] = field(default_factory=list)
    repairs: int = 0  # validation repair rounds used

    @property
    def notes(self) -> str | None:
        return (self.spec.get("meta") or {}).get("notes")


@dataclass
class QAResult:
    passed: bool
    issues: list[dict[str, Any]]


class Director(Protocol):
    mode: str

    async def plan(
        self, prompt: str, template_id: str | None, settings: dict[str, Any]
    ) -> DirectorResult: ...

    async def revise(self, spec: dict[str, Any], request: str) -> DirectorResult: ...

    async def fix_qa(self, spec: dict[str, Any], issues: list[dict[str, Any]]) -> DirectorResult: ...

    async def qa(
        self, spec: dict[str, Any], timeline: dict[str, Any], frames: list[dict[str, Any]]
    ) -> QAResult | None: ...

    async def reply(self, spec: dict[str, Any], duration_sec: float, kind: str) -> str: ...


PRESET_LABELS = {
    "keynote-dark": "dark keynote",
    "minimal-light": "minimal light",
    "playful": "playful",
    "social-reel": "social reel",
}


def first_sentence(text: str | None) -> str:
    if not text:
        return ""
    m = re.match(r"(.+?[.!?])(\s|$)", text.strip())
    return (m.group(1) if m else text.strip())[:240]


def template_reply(spec: dict[str, Any], duration_sec: float, kind: str) -> str:
    """The chat reply (DIRECTOR-AGENT.md section 6) without a model call."""
    meta = spec.get("meta") or {}
    brand = spec.get("brand") or {}
    style = PRESET_LABELS.get((spec.get("style") or {}).get("preset", ""), "custom")
    secs = round(duration_sec)
    film = "launch film" if meta.get("template") == "saas-launch" else "film"
    if kind == "create":
        head = f"A {secs}-second {film} for {brand.get('name')}, {style} style, {meta.get('aspect')}."
    else:
        head = f"Here is the updated cut: {secs} seconds, {style} style, {meta.get('aspect')}."
    parts = [head]
    story = first_sentence(meta.get("concept"))
    if story and kind == "create":
        parts.append(story)
    notes = (meta.get("notes") or "").strip()
    if notes:
        parts.append(("Worth checking: " if kind == "create" else "What changed: ") + notes)
    nxt: list[str] = []
    if meta.get("aspect") != "9:16":
        nxt.append("Want a 9:16 cut for Reels?")
    if not brand.get("logoAssetUrl"):
        nxt.append("Upload your logo for the reveal.")
    if (spec.get("voiceover") or {}).get("mode") == "none":
        nxt.append("Record a voiceover to the script, or turn on an AI voice.")
    if len(nxt) < 2:
        nxt.append("Try a light version.")
    parts.append(" ".join(nxt[:3]))
    return "\n\n".join(parts)
