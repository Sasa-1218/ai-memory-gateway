"""Pure helpers for identifying the active client tool-result chain.

The gateway may receive the client's full visible history on every request.
Only the trailing assistant(tool_calls) -> tool... block can represent the
current continuation. Older tool messages are historical context and must not
be re-persisted or treated as fresh results.
"""

from __future__ import annotations


def trailing_client_user(messages: list) -> dict | None:
    """Return the user message only when user is the request tail.

    Full-history clients resend older user messages during tool continuation.
    Those older users are historical and must not be appended after fresh tool
    results.
    """
    non_system = [m for m in messages if m.get("role") != "system"]
    if non_system and non_system[-1].get("role") == "user":
        return non_system[-1]
    return None


def trailing_client_tool_chain(messages: list) -> tuple[dict | None, list[dict]]:
    """Return the trailing assistant(tool_calls) and contiguous tool results.

    If the request does not end in one or more tool messages, there is no
    active client tool continuation.
    """
    non_system = [m for m in messages if m.get("role") != "system"]
    if not non_system or non_system[-1].get("role") != "tool":
        return None, []

    i = len(non_system) - 1
    tools_reversed = []
    while i >= 0 and non_system[i].get("role") == "tool":
        tools_reversed.append(non_system[i])
        i -= 1
    tools = list(reversed(tools_reversed))

    assistant = non_system[i] if i >= 0 else None
    if not (
        assistant
        and assistant.get("role") == "assistant"
        and assistant.get("tool_calls")
    ):
        return None, tools
    return assistant, tools


def reconcile_active_tool_results(
    db_last: dict | None,
    client_assistant: dict | None,
    trailing_tools: list[dict],
) -> tuple[list[dict], list[dict], dict | None]:
    """Validate and deduplicate the current tool results by tool_call_id.

    Returns (accepted_tools, rejected_tools, assistant_needed_for_race).
    The client assistant is only returned when DB has not yet persisted the
    corresponding assistant(tool_calls), so the caller can restore the exact
    legal assistant -> tool chain without inventing any result.
    """
    db_expected = set()
    if db_last and db_last.get("role") == "assistant" and db_last.get("tool_calls"):
        db_expected = {
            tc.get("id")
            for tc in (db_last.get("tool_calls") or [])
            if isinstance(tc, dict) and tc.get("id")
        }

    client_expected = set()
    if client_assistant and client_assistant.get("tool_calls"):
        client_expected = {
            tc.get("id")
            for tc in (client_assistant.get("tool_calls") or [])
            if isinstance(tc, dict) and tc.get("id")
        }

    allowed = db_expected | client_expected
    accepted = []
    rejected = []
    seen = set()
    for tool in trailing_tools:
        tid = tool.get("tool_call_id")
        if not tid or tid in seen or tid not in allowed:
            rejected.append(tool)
            continue
        accepted.append(tool)
        seen.add(tid)

    assistant_for_race = None
    if accepted and not db_expected and client_assistant and client_expected:
        accepted_ids = {t.get("tool_call_id") for t in accepted}
        if accepted_ids & client_expected:
            assistant_for_race = client_assistant

    return accepted, rejected, assistant_for_race
