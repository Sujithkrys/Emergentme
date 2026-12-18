"""Mock director: runs the whole pipeline without an API key.

It picks a sample film (CLI fixture) by keywords, takes the product name, title and URL from the
prompt, respects the aspect and resolution settings, and validates through the CLI. Edit turns
apply a few keyword heuristics so the edit loop is testable. Vision QA is skipped.
"""

from __future__ import annotations

import copy
import re
from collections.abc import Callable
from typing import Any

from .. import spec_cli
from . import prompts
from .base import DirectorError, DirectorResult, QAResult, template_reply

FIXTURE_BRANDS = {"ledgerly": "Ledgerly", "nimbus-ai": "Nimbus AI", "pulseboard": "Pulseboard"}

_ANALYTICS = re.compile(
    r"\b(analytics?|dashboards?|metrics?|funnels?|kpis?|insights?|retention)\b", re.IGNORECASE
)
_MEETINGS = re.compile(r"\b(meetings?|notes?|standups?|transcripts?|calls?|minutes)\b", re.IGNORECASE)

# Capitalised words that are not product names.
_COMMON = {
    "a",
    "an",
    "the",
    "i",
    "we",
    "our",
    "my",
    "your",
    "it",
    "its",
    "this",
    "that",
    "these",
    "for",
    "and",
    "or",
    "but",
    "with",
    "to",
    "of",
    "in",
    "on",
    "make",
    "create",
    "build",
    "launch",
    "launching",
    "video",
    "videos",
    "new",
    "please",
    "help",
    "write",
    "design",
    "show",
    "need",
    "want",
    "introducing",
    "meet",
    "product",
    "app",
    "apps",
    "saas",
    "ai",
    "api",
    "ui",
    "ux",
    "b2b",
    "b2c",
    "ios",
    "android",
    "mac",
    "windows",
    "web",
    "reels",
    "reel",
    "tiktok",
    "shorts",
    "stories",
    "instagram",
    "youtube",
    "linkedin",
    "monday",
    "tuesday",
    "wednesday",
    "thursday",
    "friday",
    "saturday",
    "sunday",
    "january",
    "february",
    "march",
    "april",
    "may",
    "june",
    "july",
    "august",
    "september",
    "october",
    "november",
    "december",
    "hey",
    "hi",
    "hello",
    "here",
    "there",
    "it's",
    "let's",
    "can",
    "could",
    "would",
    "should",
    "will",
    "is",
    "are",
    "be",
    "do",
    "does",
    "how",
    "what",
    "why",
    "who",
    "when",
    "where",
    "promo",
    "ad",
    "teaser",
    "explainer",
    "demo",
    "film",
    "clip",
    "startup",
    "company",
    "brand",
    "team",
}

_DOMAIN = re.compile(
    r"\b((?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+(?:com|app|io|ai|co|dev|so|net|org|xyz|tech|studio|"
    r"tools|me|cloud|design|team|work)(?:/[\w\-./]*)?)\b",
    re.IGNORECASE,
)


def pick_fixture(prompt: str) -> str:
    if _ANALYTICS.search(prompt):
        return "pulseboard"
    if _MEETINGS.search(prompt):
        return "nimbus-ai"
    return "ledgerly"


def extract_product_name(prompt: str) -> str | None:
    m = re.search(r"\b(?:called|named)\s+[\"'“]?([A-Za-z][\w&.+-]{1,23})", prompt)
    if m:
        name = m.group(1).rstrip(".,")
        return name[0].upper() + name[1:]
    m = re.search(r"[\"“']([A-Z][\w&+ -]{1,17})[\"”']", prompt)
    if m and m.group(1).strip().lower() not in _COMMON:
        return m.group(1).strip()
    for m in re.finditer(r"\b([A-Z][A-Za-z0-9]*[a-z][A-Za-z0-9]*|[A-Z]{2,}[a-z]+[A-Za-z0-9]*)\b", prompt):
        word = m.group(1)
        if word.lower() in _COMMON or len(word) < 3:
            continue
        # A product name directly after "for", "of", "called"... or anywhere mid-sentence.
        before = prompt[: m.start()].rstrip()
        sentence_start = not before or before[-1] in ".!?\n"
        if sentence_start and not re.match(
            rf"{re.escape(word)}\s+(is|helps|lets|turns|makes)\b", prompt[m.start() :]
        ):
            continue
        return word[:18]
    return None


def extract_url(prompt: str) -> str | None:
    m = _DOMAIN.search(prompt)
    if not m:
        return None
    url = re.sub(r"^https?://", "", m.group(1), flags=re.IGNORECASE).rstrip("/.")
    url = re.sub(r"^www\.", "", url, flags=re.IGNORECASE)
    return url if len(url) <= 32 else None


def short_title(prompt: str, limit: int = 60) -> str:
    words = re.sub(r"\s+", " ", prompt).strip().split(" ")
    title = " ".join(words[:7]).strip(" .,:;!?\"'")
    if len(title) > limit:
        title = title[:limit].rsplit(" ", 1)[0]
    return (title[:1].upper() + title[1:]) if title else "Untitled video"


def _replace_strings(obj: Any, old: str, new: str) -> Any:
    if isinstance(obj, str):
        return obj.replace(old, new)
    if isinstance(obj, list):
        return [_replace_strings(v, old, new) for v in obj]
    if isinstance(obj, dict):
        return {k: _replace_strings(v, old, new) for k, v in obj.items()}
    return obj


def _set_urls(spec: dict[str, Any], url: str | None) -> None:
    spec["brand"]["url"] = url
    for scene in spec["scenes"]:
        if scene["type"] in ("cta", "logo-outro"):
            scene["props"]["url"] = url


def _preset(name: str) -> dict[str, Any]:
    for p in prompts.catalog().get("presets", []):
        if p.get("name") == name:
            return p
    raise DirectorError("Unknown style preset.", name)


def _apply_preset(spec: dict[str, Any], name: str, keep_accent: bool = False) -> None:
    p = _preset(name)
    spec["style"]["preset"] = name
    spec["style"]["background"] = p["background"]
    spec["style"]["motion"] = p["motion"]
    spec["style"]["grain"] = p["grain"]
    # The preset brings its neutrals; with keep_accent the brand's accent colour stays
    # (ARCHITECTURE "Presets": accent overridden by the brand).
    old = spec["brand"].get("palette") or {}
    palette = copy.deepcopy(p["palette"])
    if keep_accent and old.get("accent"):
        palette["accent"] = old["accent"]
        palette["accent2"] = old.get("accent2")
    spec["brand"]["palette"] = palette
    spec["brand"]["fontDisplay"] = p["fontDisplay"]
    spec["brand"]["fontText"] = p["fontText"]


def aspect_from_settings(fmt: str | None) -> str | None:
    if fmt in ("16:9", "9:16", "1:1"):
        return fmt
    if fmt == "3:4":
        return "9:16"
    return None


class MockDirector:
    mode = "mock"

    async def plan(self, prompt: str, template_id: str | None, settings: dict[str, Any]) -> DirectorResult:
        fixture_name = pick_fixture(prompt)
        base = await spec_cli.fixture(fixture_name)
        old_brand = FIXTURE_BRANDS[fixture_name]
        name = extract_product_name(prompt)
        url = extract_url(prompt)
        aspect = aspect_from_settings(settings.get("format"))
        resolution = settings.get("resolution") if settings.get("resolution") in ("720p", "1080p") else None

        def finish(spec: dict[str, Any], renamed: bool) -> dict[str, Any]:
            spec = copy.deepcopy(spec)
            if aspect:
                spec["meta"]["aspect"] = aspect
            if resolution:
                spec["meta"]["resolution"] = resolution
            _set_urls(spec, url)
            brand = spec["brand"]["name"]
            spec["meta"]["title"] = f"{brand} launch" if name and renamed else short_title(prompt)
            if template_id is None and not re.search(
                r"\b(app|product|launch|tool|platform|software)\b", prompt, re.IGNORECASE
            ):
                spec["meta"]["template"] = "custom"
            notes = [
                (
                    f"Mock director: this film is the '{fixture_name}' sample with your details dropped in; "
                    "the copy, sample data and screens are placeholders to replace."
                )
            ]
            if name and not renamed:
                notes.append(
                    f"Your product name '{name}' did not fit the sample's text limits, so it kept "
                    f"the name {brand}."
                )
            if not name:
                notes.append(f"No product name found in the prompt; using the placeholder {brand}.")
            if not url:
                notes.append("No URL given, so the film shows none.")
            if settings.get("format") == "3:4":
                notes.append("3:4 is not supported; made it 9:16.")
            spec["meta"]["notes"] = " ".join(notes)
            return spec

        candidates: list[tuple[dict[str, Any], bool]] = []
        if name and name != old_brand:
            candidates.append((finish(_replace_strings(base, old_brand, name), True), True))
        # The prompt may name the sample's own brand ("Ledgerly"): that counts as a successful rename.
        keeps_name = bool(name) and name == old_brand
        candidates.append((finish(base, keeps_name), keeps_name))
        last_errors: list[str] = []
        for spec, _renamed in candidates:
            res = await spec_cli.validate(spec)
            if not res["errors"]:
                return DirectorResult(spec=res["spec"], warnings=list(res["warnings"]))
            last_errors = res["errors"]
        raise DirectorError(
            "The mock director couldn't build a valid sample film.", "; ".join(last_errors)[:2000]
        )

    async def _try(
        self, spec: dict[str, Any], mutate: Callable[[dict[str, Any]], None]
    ) -> dict[str, Any] | None:
        candidate = copy.deepcopy(spec)
        mutate(candidate)
        res = await spec_cli.validate(candidate)
        return None if res["errors"] else res["spec"]

    async def _retime(self, spec: dict[str, Any], delta: int) -> tuple[dict[str, Any], int]:
        """Change scene beats by `delta` one scene at a time, keeping only changes that validate."""
        changed = 0
        order = sorted(
            range(len(spec["scenes"])), key=lambda i: spec["scenes"][i]["beats"], reverse=delta < 0
        )
        for i in order:

            def mutate(s: dict[str, Any], i: int = i) -> None:
                s["scenes"][i]["beats"] = s["scenes"][i]["beats"] + delta

            nxt = await self._try(spec, mutate)
            if nxt is not None:
                spec, changed = nxt, changed + 1
        return spec, changed

    async def revise(self, spec: dict[str, Any], request: str) -> DirectorResult:
        req = request.lower()
        spec = copy.deepcopy(spec)
        done: list[str] = []
        skipped: list[str] = []

        async def attempt(label: str, mutate: Callable[[dict[str, Any]], None]) -> None:
            nonlocal spec
            nxt = await self._try(spec, mutate)
            if nxt is None:
                skipped.append(label)
            else:
                spec = nxt
                done.append(label)

        async def restyle(label: str, preset: str, aspect: str | None = None) -> None:
            """Switch preset keeping the brand accent; if it fails contrast there, take the preset's accent."""
            nonlocal spec

            def mutate(s: dict[str, Any], keep: bool) -> None:
                if aspect:
                    s["meta"]["aspect"] = aspect
                _apply_preset(s, preset, keep_accent=keep)

            nxt = await self._try(spec, lambda s: mutate(s, True))
            if nxt is None:
                nxt = await self._try(spec, lambda s: mutate(s, False))
                if nxt is not None:
                    label += " (its own accent colour, since yours lacks contrast on it)"
            if nxt is None:
                skipped.append(label)
            else:
                spec = nxt
                done.append(label)

        if re.search(r"9:16|vertical|portrait|reels?\b|tiktok|shorts|stories", req):
            await restyle("switched to 9:16 with the social-reel style", "social-reel", "9:16")
        elif re.search(r"16:9|landscape|horizontal|widescreen", req):
            await attempt("switched to 16:9", lambda s: s["meta"].__setitem__("aspect", "16:9"))
        elif re.search(r"1:1|square", req):
            await attempt("switched to 1:1", lambda s: s["meta"].__setitem__("aspect", "1:1"))

        if re.search(r"\blight(er)?\b|white|bright", req):
            await restyle("switched to the minimal-light style", "minimal-light")
        elif re.search(r"\bdark(er)?\b|black", req):
            await restyle("switched to the dark keynote style", "keynote-dark")
        elif re.search(r"playful|fun\b", req):
            await restyle("switched to the playful style", "playful")

        if re.search(r"faster|shorter|quicker|tighter|trim", req):
            spec, n = await self._retime(spec, -2)
            (done if n else skipped).append(f"tightened {n} scenes by 2 beats" if n else "shortening")
        elif re.search(r"slower|longer|calmer|more time", req):
            spec, n = await self._retime(spec, +2)
            if n:
                done.append(f"gave {n} scenes 2 more beats")
            else:
                skipped.append("slowing down")
            if "calm" in req:
                await attempt("set calm motion", lambda s: s["style"].__setitem__("motion", "calm"))

        if done:
            note = "Changed: " + "; ".join(done) + ". Everything else is kept."
        else:
            note = "The mock director could not map this request to a change, so the film is unchanged."
        if skipped:
            note += " Skipped (would break the house rules): " + ", ".join(skipped) + "."
        spec["meta"]["notes"] = note
        res = await spec_cli.validate(spec)
        if res["errors"]:
            raise DirectorError("The mock director produced an invalid edit.", "; ".join(res["errors"]))
        return DirectorResult(spec=res["spec"], warnings=list(res["warnings"]))

    async def fix_qa(self, spec: dict[str, Any], issues: list[dict[str, Any]]) -> DirectorResult:
        res = await spec_cli.validate(spec)
        return DirectorResult(spec=res["spec"], warnings=list(res["warnings"]))

    async def qa(
        self, spec: dict[str, Any], timeline: dict[str, Any], frames: list[dict[str, Any]]
    ) -> QAResult | None:
        return None

    async def reply(self, spec: dict[str, Any], duration_sec: float, kind: str) -> str:
        return template_reply(spec, duration_sec, kind)
