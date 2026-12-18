"""ClaudeDirector against a fake Anthropic client: request shape, repair loop, stop reasons, errors."""

from __future__ import annotations

import copy
import json
from types import SimpleNamespace
from typing import Any

import anthropic
import httpx
import pytest

from app import spec_cli
from app.director.base import DirectorError
from app.director.claude import ClaudeDirector

AUTO = {"resolution": "auto", "format": "auto"}


def _msg(payload: Any, stop: str = "end_turn") -> SimpleNamespace:
    text = payload if isinstance(payload, str) else json.dumps(payload)
    return SimpleNamespace(
        content=[SimpleNamespace(type="thinking", thinking=""), SimpleNamespace(type="text", text=text)],
        stop_reason=stop,
        stop_details=None,
        usage=None,
    )


class _Stream:
    def __init__(self, result: Any):
        self.result = result

    async def __aenter__(self):
        if isinstance(self.result, BaseException):
            raise self.result
        return self

    async def __aexit__(self, *exc):
        return False

    async def get_final_message(self):
        return self.result


class FakeClient:
    def __init__(self, responses: list[Any]):
        self.responses = list(responses)
        self.calls: list[dict[str, Any]] = []
        self.messages = SimpleNamespace(stream=self._stream)

    def _stream(self, **kwargs: Any) -> _Stream:
        self.calls.append(
            copy.deepcopy({k: v for k, v in kwargs.items() if k != "messages"})
            | {"messages": list(kwargs["messages"])}
        )
        return _Stream(self.responses.pop(0))


async def test_plan_request_shape_and_repair_loop() -> None:
    good = await spec_cli.fixture("ledgerly")
    bad = copy.deepcopy(good)
    bad["scenes"] = bad["scenes"][:-1]  # last scene must be logo-outro -> error
    client = FakeClient([_msg(bad), _msg(good)])
    d = ClaudeDirector(client=client, model="claude-opus-5-5")
    result = await d.plan("Launch film for Ledgerly", "saas-launch", AUTO)
    assert result.spec == good and result.repairs == 1

    first = client.calls[0]
    assert first["model"] == "claude-opus-5-5" and first["max_tokens"] == 32000
    assert first["system"][0]["cache_control"] == {"type": "ephemeral"}
    assert first["system"][0]["text"].startswith("## 1. Mission")
    assert first["output_config"]["effort"] == "high"
    # The VideoSpec grammar is too large for structured outputs: spec turns are plain JSON replies.
    assert "format" not in first["output_config"]
    assert "## Output format" in first["system"][0]["text"]
    for banned in ("thinking", "temperature", "top_p", "tool_choice"):
        assert banned not in first

    # The repair turn carries the assistant reply and then the validation errors.
    second = client.calls[1]["messages"]
    assert [m["role"] for m in second] == ["user", "assistant", "user"]
    assert "failed validation" in second[2]["content"]
    assert second[0]["content"].startswith("New video.")


async def test_repairs_give_up_after_two_rounds() -> None:
    bad = await spec_cli.fixture("ledgerly")
    bad["scenes"] = bad["scenes"][:-1]
    client = FakeClient([_msg(bad)] * 3)
    with pytest.raises(DirectorError) as e:
        await ClaudeDirector(client=client).plan("x", None, AUTO)
    assert "valid plan" in e.value.user_message
    assert len(client.calls) == 3


async def test_max_tokens_retries_once_with_note() -> None:
    good = await spec_cli.fixture("pulseboard")
    client = FakeClient([_msg("{", stop="max_tokens"), _msg(good)])
    result = await ClaudeDirector(client=client).plan("x", None, AUTO)
    assert result.spec == good
    retry_last = client.calls[1]["messages"][-1]["content"]
    assert isinstance(retry_last, list) and "cut off" in retry_last[-1]["text"]


async def test_refusal_is_friendly() -> None:
    client = FakeClient([_msg("", stop="refusal")])
    with pytest.raises(DirectorError) as e:
        await ClaudeDirector(client=client).plan("x", None, AUTO)
    assert "declined" in e.value.user_message


def _status_error(cls: type, code: int) -> Exception:
    req = httpx.Request("POST", "https://api.anthropic.com/v1/messages")
    return cls("boom", response=httpx.Response(code, request=req), body=None)


@pytest.mark.parametrize(
    ("exc", "text"),
    [
        (lambda: _status_error(anthropic.AuthenticationError, 401), "API key"),
        (lambda: _status_error(anthropic.RateLimitError, 429), "rate limited"),
        (lambda: _status_error(anthropic.InternalServerError, 500), "(500)"),
        (lambda: anthropic.APIConnectionError(request=httpx.Request("POST", "https://x")), "reach"),
    ],
)
async def test_api_errors_are_friendly(exc, text: str) -> None:
    client = FakeClient([exc()])
    with pytest.raises(DirectorError) as e:
        await ClaudeDirector(client=client).plan("x", None, AUTO)
    assert text in e.value.user_message


async def test_reply_falls_back_to_template() -> None:
    spec = await spec_cli.fixture("ledgerly")
    client = FakeClient([_status_error(anthropic.RateLimitError, 429)])
    text = await ClaudeDirector(client=client).reply(spec, 40, "create")
    assert text.startswith("A 40-second launch film for Ledgerly")
    client = FakeClient([_msg("A 40-second film. Want a 9:16 cut?")])
    assert (
        await ClaudeDirector(client=client).reply(spec, 40, "create") == "A 40-second film. Want a 9:16 cut?"
    )
    assert "format" not in client.calls[0]["output_config"]


async def test_vision_qa_request_and_verdict(monkeypatch: pytest.MonkeyPatch) -> None:
    from app.director import qa as qa_helpers

    spec = await spec_cli.fixture("pulseboard")
    tl = await spec_cli.timeline(spec)
    frames = [{"sceneId": s["id"], "url": f"http://media/{s['id']}.png"} for s in tl["scenes"]]

    async def fake_fetch(timeline, frs):
        return [
            {
                "sceneId": s["id"],
                "type": s["type"],
                "summary": s["summary"],
                "data": "AAAA",
                "mediaType": "image/png",
            }
            for s in timeline["scenes"]
        ]

    monkeypatch.setattr(qa_helpers, "fetch_stills", fake_fetch)
    verdict = {"pass": False, "issues": [{"sceneId": "s4", "problem": "Label clipped", "fix": "Shorten it"}]}
    client = FakeClient([_msg(verdict)])
    result = await ClaudeDirector(client=client).qa(spec, tl, frames)
    assert result is not None and result.passed is False and result.issues == verdict["issues"]

    call = client.calls[0]
    content = call["messages"][0]["content"]
    assert content[0]["type"] == "image" and content[0]["source"]["type"] == "base64"
    assert content[1]["text"].startswith("Scene s1 (hook): ")
    assert len([b for b in content if b["type"] == "image"]) == len(tl["scenes"])
    assert set(call["output_config"]["format"]["schema"]["required"]) == {"pass", "issues"}


def test_prepare_still_downscales_large_frames() -> None:
    import base64
    import io

    from PIL import Image

    from app.director.qa import prepare_still

    buf = io.BytesIO()
    Image.new("RGB", (1080, 1920), (10, 10, 12)).save(buf, format="PNG")
    data, media_type = prepare_still(buf.getvalue())
    with Image.open(io.BytesIO(base64.standard_b64decode(data))) as img:
        assert max(img.size) == 1568
    assert media_type in ("image/png", "image/jpeg")

    small = io.BytesIO()
    Image.new("RGB", (1280, 720), (255, 255, 255)).save(small, format="PNG")
    data, media_type = prepare_still(small.getvalue())
    assert media_type == "image/png" and base64.standard_b64decode(data) == small.getvalue()


async def test_unparseable_reply_gets_one_json_retry() -> None:
    good = await spec_cli.fixture("ledgerly")
    client = FakeClient([_msg("Sure! Here is the plan."), _msg(good)])
    d = ClaudeDirector(client=client, model="claude-opus-5-5")
    result = await d.plan("Launch film for Ledgerly", "saas-launch", AUTO)
    assert result.spec == good
    retry = client.calls[1]["messages"]
    assert [m["role"] for m in retry] == ["user", "assistant", "user"]
    assert "not one valid JSON object" in retry[2]["content"]
