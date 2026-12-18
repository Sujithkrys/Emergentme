"""Prompts for the director.

The system prompt is docs/DIRECTOR-AGENT.md from the line "## 1. Mission" to the end, verbatim,
followed by packages/spec/generated/catalog.json (docs/ARCHITECTURE.md, "Director"). It is
byte-stable between requests so the prompt cache holds: everything per-request goes in the user
message.
"""

from __future__ import annotations

import json
from functools import lru_cache
from typing import Any

from ..config import get_settings

MANUAL_START = "## 1. Mission"

SUPPORTED_ASPECTS = ("16:9", "9:16", "1:1")


@lru_cache(maxsize=1)
def director_manual() -> str:
    text = get_settings().director_manual.read_text(encoding="utf-8")
    idx = text.find(MANUAL_START)
    if idx < 0:
        raise RuntimeError(f"docs/DIRECTOR-AGENT.md has no '{MANUAL_START}' line")
    return text[idx:].rstrip() + "\n"


@lru_cache(maxsize=1)
def catalog_text() -> str:
    return get_settings().spec_catalog.read_text(encoding="utf-8").strip()


@lru_cache(maxsize=1)
def catalog() -> dict[str, Any]:
    return json.loads(catalog_text())


@lru_cache(maxsize=1)
def system_prompt() -> str:
    return (
        director_manual()
        + "\n---\n\n## Scene catalog (catalog.json)\n\n"
        + "Generated from the VideoSpec schema. Its limits, ranges and rules are hard limits.\n\n"
        + "```json\n"
        + catalog_text()
        + "\n```\n"
        + output_format_text()
    )


# The VideoSpec is too large for the API's constrained decoding ("compiled grammar is too large"),
# so spec turns are plain JSON replies: the schema is in the cached system prompt, and the reply is
# checked by the spec CLI (zod + lints) with repair rounds. See docs/ARCHITECTURE.md, "Director".
def output_format_text() -> str:
    return (
        "\n---\n\n## Output format\n\n"
        "When asked for a VideoSpec, reply with only the complete JSON object: no prose before or after "
        "it and no code fences. It must match this JSON Schema exactly (every property present, null "
        "where a value is absent, no extra keys):\n\n"
        "```json\n" + json.dumps(spec_schema(), separators=(",", ":")) + "\n```\n"
    )


def _is_null_schema(s: Any) -> bool:
    return isinstance(s, dict) and s.get("type") == "null"


def _nullable_inner(prop: Any) -> dict[str, Any] | None:
    """For an `anyOf: [X, {type: null}]` property, return X (with the property's description)."""
    if not isinstance(prop, dict):
        return None
    alts = prop.get("anyOf")
    if not isinstance(alts, list) or not any(_is_null_schema(a) for a in alts):
        return None
    rest = [a for a in alts if not _is_null_schema(a)]
    inner: dict[str, Any] = dict(rest[0]) if len(rest) == 1 else {"anyOf": rest}
    if "description" in prop and "description" not in inner:
        inner["description"] = prop["description"]
    return inner


def _restore(data: Any, schema: Any) -> Any:
    if not isinstance(schema, dict):
        return data
    if "anyOf" in schema and isinstance(data, dict):
        # Discriminated union (scenes): pick the branch whose `type` const/enum matches.
        for branch in schema["anyOf"]:
            t = (branch.get("properties") or {}).get("type") or {}
            allowed = [t["const"]] if "const" in t else t.get("enum", [])
            if data.get("type") in allowed:
                return _restore(data, branch)
        return data
    if isinstance(data, list) and isinstance(schema.get("items"), dict):
        return [_restore(x, schema["items"]) for x in data]
    props = schema.get("properties")
    if isinstance(data, dict) and isinstance(props, dict):
        for key, prop in props.items():
            inner = _nullable_inner(prop)
            if inner is None:
                if key in data:
                    data[key] = _restore(data[key], prop)
                continue
            value = data.get(key)
            if value is None or value == "" or value == []:
                data[key] = None
            else:
                data[key] = _restore(value, inner)
    return data


def restore_nulls(spec: Any) -> Any:
    """Tolerance pass before validation: on nullable fields, "" / [] / a missing key become null."""
    return _restore(spec, spec_schema())


@lru_cache(maxsize=1)
def spec_schema() -> dict[str, Any]:
    schema = json.loads(get_settings().spec_schema.read_text(encoding="utf-8"))
    for k in ("$schema", "$id"):
        schema.pop(k, None)
    return schema


QA_SCHEMA: dict[str, Any] = {
    "type": "object",
    "properties": {
        "pass": {"type": "boolean"},
        "issues": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {
                    "sceneId": {"type": "string"},
                    "problem": {"type": "string"},
                    "fix": {"type": "string"},
                },
                "required": ["sceneId", "problem", "fix"],
                "additionalProperties": False,
            },
        },
    },
    "required": ["pass", "issues"],
    "additionalProperties": False,
}

QA_CHECKLIST = """You are checking the look frames of a launch film before the full render: one still per scene, \
taken at the moment the scene is fully composed. Check every frame against this list:
1. Legibility: every line of text is easy to read at a glance; nothing is too small or too thin.
2. Overflow: no text is clipped, cut off, wrapped awkwardly or running outside its card, button or frame.
3. Empty or broken frames: no blank areas where content should be, no missing UI, no rendering glitches.
4. Contrast: text and key UI stand out clearly from what is behind them.
5. Crowding: the frame breathes; it is not cluttered with too many items or overlapping elements.
6. Brand consistency: the same product name, palette and type across scenes.
7. One accent: a single accent colour is used for emphasis.

Report only real, visible problems that a viewer would notice; do not nitpick taste. For each problem give the \
scene id, what is wrong, and a concrete fix expressed as a change to the VideoSpec (shorter copy, fewer items, \
another palette value, another scene type, more beats). Set "pass" to true when there are no problems worth \
another round. Reply with the JSON verdict only."""


# ---------------------------------------------------------------- user messages


def aspect_instruction(fmt: str | None) -> str:
    fmt = (fmt or "auto").strip()
    if fmt in SUPPORTED_ASPECTS:
        return f"{fmt} (set meta.aspect to exactly this)"
    if fmt == "3:4":
        return "9:16 (the user picked 3:4, which is not supported; use 9:16 and say so in meta.notes)"
    return "auto (choose per Step 5: 16:9 unless the prompt asks for a vertical or square post)"


def resolution_value(res: str | None) -> str:
    return res if res in ("720p", "1080p") else "1080p"


def build_brief(prompt: str, template_id: str | None, settings: dict[str, Any]) -> str:
    template = "saas-launch" if template_id == "saas-launch" else "none (choose the structure yourself)"
    return (
        "New video.\n\n"
        f"<prompt>\n{prompt.strip()}\n</prompt>\n\n"
        "Settings:\n"
        f"- Template: {template}\n"
        f"- Aspect: {aspect_instruction(settings.get('format'))}\n"
        f"- Resolution: {resolution_value(settings.get('resolution'))}\n"
        "- Voiceover mode: none\n"
        "- Logo: none (brand.logoAssetUrl null)\n\n"
        "Follow the workflow (Steps 1-7) and output the complete VideoSpec JSON."
    )


def build_repair_message(errors: list[str]) -> str:
    lines = "\n".join(f"- {e}" for e in errors)
    return (
        "The spec failed validation. Fix every error below at its cause and return the full corrected "
        "VideoSpec JSON (never a partial one). Keep scene ids and everything that already works.\n\n"
        f"Errors:\n{lines}"
    )


def build_warning_message(warnings: list[str]) -> str:
    lines = "\n".join(f"- {w}" for w in warnings)
    return (
        "The spec is valid, but the house-rule checks raised these warnings. Fix the ones you can without "
        "weakening the film or breaking another rule, and return the full VideoSpec JSON. If a warning is a "
        "deliberate choice, keep it and say why in meta.notes.\n\n"
        f"Warnings:\n{lines}"
    )


def build_edit_message(spec: dict[str, Any], request: str) -> str:
    return (
        "Edit turn (section 5). This is the current VideoSpec:\n\n"
        f"```json\n{json.dumps(spec, ensure_ascii=False, indent=1)}\n```\n\n"
        f"<request>\n{request.strip()}\n</request>\n\n"
        "Change what was asked and keep everything else (including the ids of unchanged scenes). Replace "
        "meta.notes with the change note. Output the complete revised VideoSpec JSON."
    )


def build_qa_fix_message(spec: dict[str, Any], issues: list[dict[str, Any]]) -> str:
    lines = "\n".join(
        f"- {i.get('sceneId', '?')}: {i.get('problem', '').strip()} Fix: {i.get('fix', '').strip()}"
        for i in issues
    )
    return (
        "QA turn (Step 8). The rendered look frames of this VideoSpec have the issues below.\n\n"
        f"```json\n{json.dumps(spec, ensure_ascii=False, indent=1)}\n```\n\n"
        f"Issues:\n{lines}\n\n"
        "Fix each issue at its cause, keep the film's intent and all scene ids, add a short line about the "
        "fixes to meta.notes, and return the full corrected VideoSpec JSON."
    )


def build_reply_message(spec: dict[str, Any], duration_sec: float, kind: str) -> str:
    meta = spec.get("meta", {})
    scenes = ", ".join(f"{s['id']} {s['type']}" for s in spec.get("scenes", []))
    what = "the first render" if kind == "create" else "the edit"
    return (
        f"The render for {what} finished. Write the chat reply (section 6) for the user.\n\n"
        f"- Length: {duration_sec:.0f} s\n"
        f"- Title: {meta.get('title')}\n"
        f"- Product: {spec.get('brand', {}).get('name')}\n"
        f"- Style: {spec.get('style', {}).get('preset')}, aspect {meta.get('aspect')}\n"
        f"- Scenes: {scenes}\n"
        f"- Concept: {meta.get('concept')}\n"
        f"- meta.notes: {meta.get('notes') or '(none)'}\n\n"
        "Plain text only: short paragraphs, no markdown headings, no JSON, at most about 90 words."
    )


def qa_content(stills: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """`stills`: [{sceneId, type, summary, data (base64), mediaType}] in scene order."""
    content: list[dict[str, Any]] = []
    for s in stills:
        content.append(
            {
                "type": "image",
                "source": {
                    "type": "base64",
                    "media_type": s.get("mediaType", "image/png"),
                    "data": s["data"],
                },
            }
        )
        content.append({"type": "text", "text": f"Scene {s['sceneId']} ({s['type']}): {s['summary']}"})
    content.append({"type": "text", "text": QA_CHECKLIST})
    return content
