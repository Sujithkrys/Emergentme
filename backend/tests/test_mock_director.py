from __future__ import annotations

import pytest

from app import spec_cli
from app.director.base import template_reply
from app.director.mock import MockDirector, extract_product_name, extract_url, pick_fixture, short_title

AUTO = {"resolution": "auto", "format": "auto"}


@pytest.mark.parametrize(
    ("prompt", "fixture"),
    [
        ("Launch video for our product analytics dashboard", "pulseboard"),
        ("A promo for an AI that writes meeting notes", "nimbus-ai"),
        ("Launch film for my invoicing app", "ledgerly"),
    ],
)
def test_pick_fixture(prompt: str, fixture: str) -> None:
    assert pick_fixture(prompt) == fixture


@pytest.mark.parametrize(
    ("prompt", "name"),
    [
        ("Launch video for Tallyhawk, an AI bookkeeping app", "Tallyhawk"),
        ("Make a launch video for my app called quillio", "Quillio"),
        ("Brightdesk is a help desk for small teams", "Brightdesk"),
        ("launch film for my invoicing app", None),
        ("Make a video for our new AI app", None),
    ],
)
def test_extract_product_name(prompt: str, name: str | None) -> None:
    assert extract_product_name(prompt) == name


def test_extract_url_and_title() -> None:
    assert extract_url("Try it at https://www.tallyhawk.app/ today") == "tallyhawk.app"
    assert extract_url("no url here") is None
    assert (
        short_title("launch film for my invoicing app that sends reminders")
        == "Launch film for my invoicing app that"
    )


@pytest.mark.parametrize(
    ("prompt", "brand"),
    [
        ("Launch video for Tallyhawk, an AI bookkeeping app. tallyhawk.app", "Tallyhawk"),
        ("A promo for Nimbus, an AI that writes meeting notes", "Nimbus"),
        ("Product analytics dashboard launch for Pulseboard", "Pulseboard"),
        ("launch film for my invoicing app", "Ledgerly"),
    ],
)
async def test_plan_is_valid_and_uses_prompt(prompt: str, brand: str) -> None:
    result = await MockDirector().plan(prompt, "saas-launch", AUTO)
    spec = result.spec
    res = await spec_cli.validate(spec)
    assert res["ok"] and not res["errors"], res["errors"]
    assert spec["brand"]["name"] == brand
    assert spec["meta"]["notes"]
    if brand != "Ledgerly":
        assert spec["meta"]["title"] == f"{brand} launch"
        # every screen shows the user's product
        for s in spec["scenes"]:
            if "screen" in s["props"]:
                assert s["props"]["screen"]["appName"] == brand
    urls = {spec["brand"]["url"]} | {
        s["props"]["url"] for s in spec["scenes"] if s["type"] in ("cta", "logo-outro")
    }
    assert urls == ({"tallyhawk.app"} if "tallyhawk.app" in prompt else {None})


@pytest.mark.parametrize(
    ("fmt", "aspect"), [("9:16", "9:16"), ("1:1", "1:1"), ("16:9", "16:9"), ("3:4", "9:16")]
)
async def test_plan_respects_aspect(fmt: str, aspect: str) -> None:
    result = await MockDirector().plan(
        "Launch film for Tallyhawk", None, {"format": fmt, "resolution": "720p"}
    )
    assert result.spec["meta"]["aspect"] == aspect
    assert result.spec["meta"]["resolution"] == "720p"


async def test_revise_vertical_light_shorter() -> None:
    d = MockDirector()
    base = (await d.plan("Launch film for Tallyhawk", "saas-launch", AUTO)).spec

    vertical = (await d.revise(base, "Make a vertical version for Reels")).spec
    assert vertical["meta"]["aspect"] == "9:16"
    assert vertical["style"]["preset"] == "social-reel"
    assert [s["id"] for s in vertical["scenes"]] == [s["id"] for s in base["scenes"]]
    # a style change swaps the neutrals but keeps the brand's accent colour
    assert vertical["brand"]["palette"]["accent"] == base["brand"]["palette"]["accent"]

    light = (await d.revise(base, "Can we get a light version?")).spec
    assert light["style"]["preset"] == "minimal-light"
    assert light["brand"]["palette"]["bg"] == "#FAFAF7"
    # the emerald accent fails contrast on off-white, so the preset's accent is used and noted
    assert "accent colour" in light["meta"]["notes"]

    shorter = (await d.revise(base, "Make it shorter and faster")).spec
    assert sum(s["beats"] for s in shorter["scenes"]) < sum(s["beats"] for s in base["scenes"])
    assert "Changed:" in shorter["meta"]["notes"]

    for spec in (vertical, light, shorter):
        assert not (await spec_cli.validate(spec))["errors"]


async def test_revise_unmapped_request_keeps_film() -> None:
    d = MockDirector()
    base = (await d.plan("Launch film for Tallyhawk", "saas-launch", AUTO)).spec
    same = (await d.revise(base, "Add a pricing section")).spec
    assert same["scenes"] == base["scenes"]
    assert "could not map" in same["meta"]["notes"]


async def test_mock_skips_qa_and_replies() -> None:
    d = MockDirector()
    spec = (await d.plan("Launch film for Tallyhawk", "saas-launch", AUTO)).spec
    assert await d.qa(spec, {"scenes": []}, []) is None
    text = await d.reply(spec, 40.0, "create")
    assert text.startswith("A 40-second launch film for Tallyhawk")
    assert text == template_reply(spec, 40.0, "create")


async def test_plan_naming_the_sample_brand_keeps_its_launch_title() -> None:
    # The e2e prompt names the fixture's own brand; it must not be treated as a failed rename.
    spec = (
        await MockDirector().plan(
            "Launch video for Ledgerly, an AI bookkeeping app for freelancers", None, AUTO
        )
    ).spec
    assert spec["brand"]["name"] == "Ledgerly"
    assert spec["meta"]["title"] == "Ledgerly launch"
    assert "did not fit" not in spec["meta"]["notes"]
