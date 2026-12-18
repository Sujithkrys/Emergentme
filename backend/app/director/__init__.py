"""The director agent: writes and revises the VideoSpec. See docs/DIRECTOR-AGENT.md."""

from __future__ import annotations

from ..config import get_settings
from .base import Director, DirectorError, DirectorResult, QAResult, template_reply

__all__ = ["Director", "DirectorError", "DirectorResult", "QAResult", "get_director", "template_reply"]

_override: Director | None = None
_claude: Director | None = None


def set_director(director: Director | None) -> None:
    """Tests can install their own director (None restores the configured one)."""
    global _override
    _override = director


def get_director() -> Director:
    if _override is not None:
        return _override
    global _claude
    if get_settings().director_mode == "claude":
        from .claude import ClaudeDirector

        if _claude is None:
            _claude = ClaudeDirector()
        return _claude
    from .mock import MockDirector

    return MockDirector()
