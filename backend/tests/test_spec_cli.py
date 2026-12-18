from __future__ import annotations

import pytest

from app import spec_cli


@pytest.mark.parametrize("name", spec_cli.FIXTURES)
async def test_fixture_validate_timeline_roundtrip(name: str) -> None:
    spec = await spec_cli.fixture(name)
    assert spec["version"] == 1 and spec["scenes"]

    res = await spec_cli.validate(spec)
    assert res["ok"] is True, res["errors"]
    assert res["errors"] == []
    assert res["spec"] == spec  # fixtures are already normalised

    tl = await spec_cli.timeline(res["spec"])
    assert tl["fps"] == 30
    assert [s["id"] for s in tl["scenes"]] == [s["id"] for s in spec["scenes"]]
    assert tl["totalFrames"] == sum(s["beats"] for s in spec["scenes"]) * tl["framesPerBeat"]
    assert all({"from", "durationInFrames", "heroFrame", "summary"} <= set(s) for s in tl["scenes"])


async def test_validate_reports_errors_without_raising() -> None:
    res = await spec_cli.validate({"version": 1})
    assert res["ok"] is False
    assert any("scenes" in e for e in res["errors"])
    assert isinstance(res["spec"], dict)


async def test_timeline_raises_on_invalid_spec() -> None:
    with pytest.raises(spec_cli.SpecCliError):
        await spec_cli.timeline({"version": 1})


async def test_unknown_fixture_raises() -> None:
    with pytest.raises(spec_cli.SpecCliError, match="unknown fixture"):
        await spec_cli.fixture("nope")


async def test_unknown_command_raises() -> None:
    with pytest.raises(spec_cli.SpecCliError, match="exited 2"):
        await spec_cli.run(["frobnicate"])
