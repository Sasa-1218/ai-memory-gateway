"""Helpers for splitting and filtering client-provided system content.

Aru currently serializes its base client prompt, World lore blocks, and native
component instructions into one role=system message. Keep those categories
independently controllable so disabling the client prompt does not silently
discard lore.
"""

from __future__ import annotations

import re
from typing import Any

WORLD_LORE_HEADER_RE = re.compile(r"(?m)^\[World lore:[^\]\n]+\]\s*$")
ARU_COMPONENT_MARKER = "Aru 可在回复正文中呈现原生交互组件"


def normalize_system_content(value: Any) -> str:
    if isinstance(value, list):
        return "\n".join(
            item.get("text", "")
            for item in value
            if isinstance(item, dict) and item.get("type") == "text"
        ).strip()
    if value is None:
        return ""
    return str(value).strip()


def split_client_system_text(text: str) -> dict[str, str]:
    text = (text or "").strip()
    if not text:
        return {"base": "", "world_lore": "", "aru_components": ""}

    component_idx = text.find(ARU_COMPONENT_MARKER)
    if component_idx >= 0:
        before_components = text[:component_idx].rstrip()
        aru_components = text[component_idx:].strip()
    else:
        before_components = text
        aru_components = ""

    lore_headers = list(WORLD_LORE_HEADER_RE.finditer(before_components))
    if lore_headers:
        first = lore_headers[0].start()
        base = before_components[:first].strip()
        world_lore = before_components[first:].strip()
    else:
        base = before_components.strip()
        world_lore = ""

    return {
        "base": base,
        "world_lore": world_lore,
        "aru_components": aru_components,
    }


def filter_client_system_text(
    text: str,
    *,
    allow_base: bool,
    allow_world_lore: bool,
    allow_aru_components: bool,
) -> str:
    parts = split_client_system_text(text)
    selected = []
    if allow_base and parts["base"]:
        selected.append(parts["base"])
    if allow_world_lore and parts["world_lore"]:
        selected.append(parts["world_lore"])
    if allow_aru_components and parts["aru_components"]:
        selected.append(parts["aru_components"])
    return "\n\n".join(selected).strip()


def filter_client_system_messages(
    messages: list[dict],
    *,
    allow_base: bool,
    allow_world_lore: bool,
    allow_aru_components: bool,
) -> list[dict]:
    result = []
    for message in messages:
        if message.get("role") != "system":
            continue
        filtered = filter_client_system_text(
            normalize_system_content(message.get("content")),
            allow_base=allow_base,
            allow_world_lore=allow_world_lore,
            allow_aru_components=allow_aru_components,
        )
        if filtered:
            result.append({"role": "system", "content": filtered})
    return result


def summarize_client_system_messages(messages: list[dict]) -> dict[str, int]:
    totals = {"base_chars": 0, "world_lore_chars": 0, "aru_component_chars": 0}
    for message in messages:
        if message.get("role") != "system":
            continue
        parts = split_client_system_text(normalize_system_content(message.get("content")))
        totals["base_chars"] += len(parts["base"])
        totals["world_lore_chars"] += len(parts["world_lore"])
        totals["aru_component_chars"] += len(parts["aru_components"])
    return totals
