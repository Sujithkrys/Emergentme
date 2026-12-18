from __future__ import annotations

import json

from app.config import get_settings
from app.director import prompts


def test_system_prompt_is_manual_plus_catalog() -> None:
    sp = prompts.system_prompt()
    manual = get_settings().director_manual.read_text(encoding="utf-8")
    assert sp.startswith("## 1. Mission")
    assert "# The Director: how the video agent works" not in sp  # the preamble is not included
    # The manual from "## 1. Mission" to the end is included verbatim.
    assert manual[manual.index("## 1. Mission") :].rstrip() in sp
    catalog = get_settings().spec_catalog.read_text(encoding="utf-8").strip()
    assert catalog in sp
    assert json.loads(catalog)["sceneTypes"]


def test_system_prompt_is_byte_stable() -> None:
    a = prompts.system_prompt()
    prompts.system_prompt.cache_clear()
    prompts.director_manual.cache_clear()
    prompts.catalog_text.cache_clear()
    assert prompts.system_prompt() == a


def test_spec_schema_is_strict_object() -> None:
    schema = prompts.spec_schema()
    assert schema["type"] == "object"
    assert schema["additionalProperties"] is False
    assert set(schema["required"]) == set(schema["properties"])
    assert "$schema" not in schema


def test_brief_carries_prompt_and_settings() -> None:
    brief = prompts.build_brief(
        "Launch video for Ledgerly", "saas-launch", {"format": "9:16", "resolution": "720p"}
    )
    assert "Launch video for Ledgerly" in brief
    assert "Template: saas-launch" in brief
    assert "9:16" in brief and "720p" in brief
    auto = prompts.build_brief("x", None, {"format": "auto", "resolution": "auto"})
    assert "auto" in auto and "1080p" in auto and "Template: none" in auto
    assert "3:4" in prompts.build_brief("x", None, {"format": "3:4"})


def test_other_messages_build() -> None:
    spec = {
        "meta": {"title": "T", "aspect": "16:9", "concept": "C", "notes": None},
        "brand": {"name": "B"},
        "style": {"preset": "keynote-dark"},
        "scenes": [{"id": "s1", "type": "hook"}],
    }
    assert "s1" in prompts.build_edit_message(spec, "make it vertical")
    assert "Fix:" in prompts.build_qa_fix_message(spec, [{"sceneId": "s1", "problem": "p", "fix": "f"}])
    assert "- e1" in prompts.build_repair_message(["e1"])
    assert "- w1" in prompts.build_warning_message(["w1"])
    assert "24 s" in prompts.build_reply_message(spec, 24, "create")


def test_qa_content_shape() -> None:
    content = prompts.qa_content(
        [{"sceneId": "s3", "type": "feature-demo", "summary": "cursor clicks", "data": "AAAA"}]
    )
    assert content[0] == {
        "type": "image",
        "source": {"type": "base64", "media_type": "image/png", "data": "AAAA"},
    }
    assert content[1] == {"type": "text", "text": "Scene s3 (feature-demo): cursor clicks"}
    assert content[-1]["type"] == "text" and "Legibility" in content[-1]["text"]
    qa = prompts.QA_SCHEMA
    assert qa["additionalProperties"] is False and set(qa["required"]) == {"pass", "issues"}
    item = qa["properties"]["issues"]["items"]
    assert item["additionalProperties"] is False and set(item["required"]) == {"sceneId", "problem", "fix"}


def test_system_prompt_carries_the_spec_schema() -> None:
    # Spec turns are plain JSON replies (the VideoSpec grammar is too large for structured outputs),
    # so the schema itself must be in the cached system prompt.
    sp = prompts.system_prompt()
    assert "## Output format" in sp
    assert json.dumps(prompts.spec_schema(), separators=(",", ":")) in sp


def _encode_like_model(node: object) -> object:
    """A valid spec written loosely: null as "" / [] / an omitted key."""
    if isinstance(node, list):
        return [_encode_like_model(x) for x in node]
    if isinstance(node, dict):
        out = {}
        for k, v in node.items():
            if v is None:
                if k in ("nav", "chart"):
                    out[k] = []
                elif k == "stat":
                    continue
                else:
                    out[k] = ""
            else:
                out[k] = _encode_like_model(v)
        return out
    return node


def test_restore_nulls_round_trips_every_fixture() -> None:
    import subprocess

    from app.config import get_settings

    cli = get_settings().spec_cli if hasattr(get_settings(), "spec_cli") else None
    names = ["ledgerly", "nimbus-ai", "pulseboard"]
    for name in names:
        args = [
            "node",
            str(cli or (get_settings().spec_schema.parents[1] / "dist" / "cli.mjs")),
            "fixture",
            name,
        ]
        spec = json.loads(subprocess.run(args, capture_output=True, text=True, check=True).stdout)
        spec = spec.get("spec", spec)
        encoded = _encode_like_model(json.loads(json.dumps(spec)))
        assert prompts.restore_nulls(encoded) == spec, name


def test_parse_json_tolerates_fences_and_prose() -> None:
    import pytest

    from app.director.claude import _parse_json

    assert _parse_json('{"a": 1}') == {"a": 1}
    assert _parse_json('```json\n{"a": 1}\n```') == {"a": 1}
    assert _parse_json('Here is the plan:\n{"a": {"b": 2}}\nDone.') == {"a": {"b": 2}}
    with pytest.raises(json.JSONDecodeError):
        _parse_json("no json here")
