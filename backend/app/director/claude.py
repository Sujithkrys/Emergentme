"""The director on Claude (Messages API, streaming). Spec turns are plain JSON replies checked by the
spec CLI; the small QA verdict uses structured outputs."""

from __future__ import annotations

import json
import logging
from typing import Any

import anthropic
import httpx

from .. import spec_cli
from ..config import get_settings
from . import prompts
from . import qa as qa_helpers
from .base import DirectorError, DirectorResult, QAResult, template_reply

log = logging.getLogger("mintframe.director")

MAX_TOKENS = 32000
MAX_REPAIR_ROUNDS = 2
CONCISE_NOTE = (
    "Your previous answer was cut off at the output limit. Answer again, concisely: keep copy tight and "
    "output only the JSON."
)


def _with_note(message: dict[str, Any]) -> dict[str, Any]:
    content = message["content"]
    blocks = [{"type": "text", "text": content}] if isinstance(content, str) else list(content)
    return {**message, "content": [*blocks, {"type": "text", "text": CONCISE_NOTE}]}


JSON_RETRY_NOTE = (
    "That reply was not one valid JSON object ({error}). Reply again with only the complete JSON "
    "object: no prose and no code fences."
)


def _parse_json(text: str) -> Any:
    """Parse a JSON reply, tolerating code fences or stray prose around one object."""
    t = text.strip()
    if t.startswith("```"):
        t = t.split("\n", 1)[1] if "\n" in t else ""
        t = t.rsplit("```", 1)[0]
    try:
        return json.loads(t)
    except json.JSONDecodeError:
        start, end = t.find("{"), t.rfind("}")
        if start >= 0 and end > start:
            return json.loads(t[start : end + 1])
        raise


def _first_text(msg: Any) -> str:
    for block in msg.content:
        if getattr(block, "type", None) == "text":
            return block.text
    raise DirectorError("The director returned no plan. Please try again.", "no text block in response")


class ClaudeDirector:
    mode = "claude"

    def __init__(self, client: anthropic.AsyncAnthropic | None = None, model: str | None = None):
        self.client = client or anthropic.AsyncAnthropic()
        self.model = model or get_settings().director_model

    # ------------------------------------------------------------ transport

    async def _call(
        self,
        messages: list[dict[str, Any]],
        schema: dict[str, Any] | None,
        *,
        max_tokens: int = MAX_TOKENS,
        effort: str = "high",
    ) -> Any:
        output_config: dict[str, Any] = {"effort": effort}
        if schema is not None:
            output_config["format"] = {"type": "json_schema", "schema": schema}
        try:
            async with self.client.messages.stream(
                model=self.model,
                max_tokens=max_tokens,
                system=[
                    {"type": "text", "text": prompts.system_prompt(), "cache_control": {"type": "ephemeral"}}
                ],
                messages=messages,
                output_config=output_config,
            ) as stream:
                msg = await stream.get_final_message()
        except anthropic.AuthenticationError as e:
            raise DirectorError(
                "The Claude API key was rejected. Check ANTHROPIC_API_KEY in .env.", str(e)
            ) from e
        except anthropic.RateLimitError as e:
            raise DirectorError(
                "Claude is busy right now (rate limited). Try again in a minute.", str(e)
            ) from e
        except anthropic.APIStatusError as e:
            raise DirectorError(
                f"Claude returned an error ({e.status_code}). Try again shortly.",
                f"{e.status_code}: {e.message}",
            ) from e
        except anthropic.APIConnectionError as e:
            raise DirectorError(
                "Could not reach the Claude API. Check the network connection.", str(e)
            ) from e
        usage = getattr(msg, "usage", None)
        if usage is not None:
            log.info(
                "claude %s stop=%s in=%s cache_read=%s cache_write=%s out=%s",
                self.model,
                msg.stop_reason,
                getattr(usage, "input_tokens", None),
                getattr(usage, "cache_read_input_tokens", None),
                getattr(usage, "cache_creation_input_tokens", None),
                getattr(usage, "output_tokens", None),
            )
        return msg

    async def _json_turn(
        self, messages: list[dict[str, Any]], schema: dict[str, Any] | None, **kw: Any
    ) -> Any:
        """One JSON turn. Appends the assistant reply to `messages` and returns the parsed JSON.

        With a schema the API constrains the output; without one (spec turns) the reply is parsed
        leniently, and one retry is asked for if it is not valid JSON."""
        json_retries = 0
        while True:
            msg = await self._call(messages, schema, **kw)
            if msg.stop_reason == "max_tokens":
                messages[-1] = _with_note(messages[-1])
                msg = await self._call(messages, schema, **kw)
            if msg.stop_reason == "refusal":
                details = getattr(msg, "stop_details", None)
                raise DirectorError(
                    "The director declined this request. Try rephrasing the brief.",
                    f"refusal: {getattr(details, 'category', None)} {getattr(details, 'explanation', '')}",
                )
            if msg.stop_reason == "max_tokens":
                raise DirectorError(
                    "The plan came out too long. Try a shorter brief.", "max_tokens twice in a row"
                )
            text = _first_text(msg)
            # Keep the full content (thinking blocks included) so later turns continue the same conversation.
            messages.append({"role": "assistant", "content": msg.content})
            try:
                return _parse_json(text)
            except json.JSONDecodeError as e:
                if schema is not None or json_retries >= 1:
                    raise DirectorError(
                        "The director returned an unreadable plan. Please try again.", str(e)
                    ) from e
                json_retries += 1
                log.info("director reply was not JSON (%s); asking again", e)
                messages.append({"role": "user", "content": JSON_RETRY_NOTE.format(error=e)})

    # ------------------------------------------------------------ spec conversation

    async def _spec_conversation(self, first_user: str) -> DirectorResult:
        schema = None  # plain JSON reply; see prompts.output_format_text()
        messages: list[dict[str, Any]] = [{"role": "user", "content": first_user}]
        spec = prompts.restore_nulls(await self._json_turn(messages, schema))
        res = await spec_cli.validate(spec)
        repairs = 0
        while res["errors"] and repairs < MAX_REPAIR_ROUNDS:
            repairs += 1
            log.info("director repair round %d: %s", repairs, res["errors"])
            messages.append({"role": "user", "content": prompts.build_repair_message(res["errors"])})
            spec = prompts.restore_nulls(await self._json_turn(messages, schema))
            res = await spec_cli.validate(spec)
        if res["errors"]:
            raise DirectorError(
                "The director couldn't produce a valid plan for this brief. Try rephrasing or simplifying it.",
                "; ".join(res["errors"])[:2000],
            )
        if res["warnings"]:
            messages.append({"role": "user", "content": prompts.build_warning_message(res["warnings"])})
            try:
                improved = prompts.restore_nulls(await self._json_turn(messages, schema))
                res2 = await spec_cli.validate(improved)
                if not res2["errors"]:
                    res = res2
                else:
                    log.info("warning round introduced errors; keeping the previous spec: %s", res2["errors"])
            except DirectorError as e:
                log.warning("warning round failed, keeping the valid spec: %s", e)
        return DirectorResult(spec=res["spec"], warnings=list(res["warnings"]), repairs=repairs)

    async def plan(self, prompt: str, template_id: str | None, settings: dict[str, Any]) -> DirectorResult:
        return await self._spec_conversation(prompts.build_brief(prompt, template_id, settings))

    async def revise(self, spec: dict[str, Any], request: str) -> DirectorResult:
        return await self._spec_conversation(prompts.build_edit_message(spec, request))

    async def fix_qa(self, spec: dict[str, Any], issues: list[dict[str, Any]]) -> DirectorResult:
        return await self._spec_conversation(prompts.build_qa_fix_message(spec, issues))

    # ------------------------------------------------------------ vision QA

    async def qa(
        self, spec: dict[str, Any], timeline: dict[str, Any], frames: list[dict[str, Any]]
    ) -> QAResult | None:
        try:
            stills = await qa_helpers.fetch_stills(timeline, frames)
        except (httpx.HTTPError, OSError, ValueError) as e:
            raise DirectorError("Couldn't load the look frames for the vision check.", str(e)) from e
        if not stills:
            return None
        messages: list[dict[str, Any]] = [{"role": "user", "content": prompts.qa_content(stills)}]
        verdict = await self._json_turn(messages, prompts.QA_SCHEMA, max_tokens=16000)
        return qa_helpers.parse_verdict(verdict)

    # ------------------------------------------------------------ chat reply

    async def reply(self, spec: dict[str, Any], duration_sec: float, kind: str) -> str:
        messages = [{"role": "user", "content": prompts.build_reply_message(spec, duration_sec, kind)}]
        try:
            msg = await self._call(messages, None, max_tokens=4000, effort="medium")
            if msg.stop_reason in ("refusal", "max_tokens"):
                raise DirectorError("reply unavailable", str(msg.stop_reason))
            text = _first_text(msg).strip()
            if text:
                return text
        except DirectorError as e:
            log.warning("chat reply call failed, using the template: %s", e)
        return template_reply(spec, duration_sec, kind)
