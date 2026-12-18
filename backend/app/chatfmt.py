"""Chat formatting shared by the pipeline and mapping, matching web/src/lib/mock-data.ts."""

from __future__ import annotations

from datetime import datetime


def _local(dt: datetime | None) -> datetime:
    return (dt or datetime.now().astimezone()).astimezone()


def _clock(d: datetime) -> str:
    hour = d.hour % 12 or 12
    return f"{hour}:{d.minute:02d} {'AM' if d.hour < 12 else 'PM'}"


def timestamp_user(dt: datetime | None = None) -> str:
    """User items: "6 Dec, 11:13 PM"."""
    d = _local(dt)
    return f"{d.day} {d.strftime('%b')}, {_clock(d)}"


def timestamp_result(dt: datetime | None = None) -> str:
    """Video-result items: "6 Dec '26, 11:27 PM"."""
    d = _local(dt)
    return f"{d.day} {d.strftime('%b')} '{d.year % 100:02d}, {_clock(d)}"


def run_duration(seconds: float) -> str:
    """Agent-run duration: "15s", "1m 2s", "1h 3m"."""
    s = max(0, round(seconds))
    if s < 60:
        return f"{s}s"
    if s < 3600:
        return f"{s // 60}m {s % 60}s"
    return f"{s // 3600}h {(s % 3600) // 60}m"


def clock_label(seconds: float) -> str:
    """Video length: "00:16", "01:04"."""
    s = max(0, round(seconds))
    return f"{s // 60:02d}:{s % 60:02d}"
