"""Pure helpers for provider-bound context diagnostics.

These functions inspect copies of request data only.  They must never mutate
messages, cache controls, recall results, or provider parameters.
"""

from __future__ import annotations

import json
import hashlib
from typing import Any


GENERATION_FIELD_NAMES = {
    "model", "stream", "temperature", "top_p", "max_tokens",
    "max_completion_tokens", "frequency_penalty", "presence_penalty",
    "reasoning_effort", "reasoning", "seed", "stop", "tool_choice",
    "response_format", "usage",
}


def content_text(content: Any) -> str:
    if isinstance(content, str):
        return content
    if isinstance(content, list):
        return "\n".join(
            str(item.get("text") or "")
            for item in content
            if isinstance(item, dict) and item.get("type") == "text"
        )
    if content is None:
        return ""
    return str(content)


def json_chars(value: Any) -> int:
    try:
        return len(json.dumps(value, ensure_ascii=False, sort_keys=True, default=str))
    except Exception:
        return len(str(value))


def stable_json_hash(value: Any) -> str:
    payload = json.dumps(
        value, ensure_ascii=False, sort_keys=True, separators=(",", ":"), default=str,
    )
    return hashlib.sha256(payload.encode("utf-8")).hexdigest()[:16]


def messages_chars(messages: list[dict] | None) -> int:
    total = 0
    for message in messages or []:
        total += len(content_text(message.get("content")))
        for key in ("name", "tool_call_id", "tool_calls"):
            if message.get(key) is not None:
                total += json_chars(message.get(key))
    return total


def summarize_client_request_fields(body: dict) -> dict:
    tools = body.get("tools") if isinstance(body, dict) else None
    tools = tools if isinstance(tools, list) else []
    other_fields = []
    for name, value in (body or {}).items():
        if name in {"messages", "tools"} or name in GENERATION_FIELD_NAMES:
            continue
        other_fields.append({"name": str(name), "chars": json_chars(value)})
    return {
        "tool_definition_count": len(tools),
        "tool_schema_chars": json_chars(tools) if tools else 0,
        "other_client_fields": other_fields,
        "other_client_fields_chars": sum(item["chars"] for item in other_fields),
    }


def estimated_tokens(chars: int) -> int:
    """Display-only approximation; exact tokenizer results come from provider usage."""
    return (max(0, int(chars or 0)) + 3) // 4


def build_context_ledger(
    final_body: dict,
    cache_diag: dict,
    incoming_fields: dict,
) -> dict:
    cache = cache_diag or {}
    categories = [
        ("gateway_local_base_prompt", "网关本地 / Base Prompt", cache.get("gateway_local_prompt_chars", 0)),
        ("client_system", "客户端 System（实际透传）", cache.get("client_system_chars", 0)),
        ("summary", "连续摘要", cache.get("summary_chars", 0)),
        ("recent_a_history", "近期 A 区历史", cache.get("a_chars", 0)),
        ("recent_b_history", "近期 B 区历史", cache.get("b_chars", 0)),
        ("recent_basic_history", "近期历史（基础模式）", cache.get("history_chars", 0)),
        ("continuity", "最近 X 天连续摘要 / 主题待办", cache.get("continuity_chars", 0)),
        ("recalled_memories", "召回记忆", cache.get("memory_chars", 0)),
        ("experience_cards", "经历卡", cache.get("experience_chars", 0)),
        ("io_context", "设备 / IO 上下文", cache.get("io_chars", 0)),
        ("current_user", "当前用户消息（原文）", cache.get("current_user_original_chars", 0)),
        ("tool_definitions", "客户端工具定义 / Schema", incoming_fields.get("tool_schema_chars", 0)),
        ("other_client_fields", "其他客户端字段", incoming_fields.get("other_client_fields_chars", 0)),
    ]
    rows = [
        {
            "key": key,
            "label": label,
            "chars": max(0, int(chars or 0)),
            "estimated_tokens": estimated_tokens(chars),
        }
        for key, label, chars in categories
    ]
    final_message_chars = messages_chars((final_body or {}).get("messages") or [])
    return {
        "categories": rows,
        "final_message_chars": final_message_chars,
        "final_message_estimated_tokens": estimated_tokens(final_message_chars),
        "tool_definition_count": incoming_fields.get("tool_definition_count", 0),
        "other_client_fields": incoming_fields.get("other_client_fields", []),
        "estimate_note": (
            "字符数与约 4 字符/Token 仅用于定位体积；分类之间可能重叠，不能相加当作最终 Token。"
            "最终 prompt/cache/completion Token 以上游 usage 原始字段为准。"
        ),
    }


def _nested(value: Any, *keys: str) -> Any:
    current = value
    for key in keys:
        if not isinstance(current, dict) or key not in current:
            return None
        current = current[key]
    return current


def normalize_provider_usage(usage: dict | None, provider: str = "") -> dict | None:
    if not isinstance(usage, dict):
        return None
    cached = _nested(usage, "prompt_tokens_details", "cached_tokens")
    cache_read = next(
        (
            value for value in (
                usage.get("cache_read_input_tokens"),
                usage.get("cache_read_tokens"),
                _nested(usage, "prompt_tokens_details", "cache_read_tokens"),
                cached,
            ) if value is not None
        ),
        None,
    )
    cache_write = next(
        (
            value for value in (
                usage.get("cache_creation_input_tokens"),
                usage.get("cache_write_tokens"),
                _nested(usage, "prompt_tokens_details", "cache_write_tokens"),
                _nested(usage, "prompt_tokens_details", "cache_creation_tokens"),
            ) if value is not None
        ),
        None,
    )
    provider_lower = str(provider or "").lower()
    note = "保留 provider 返回的原始 usage；未对 cache 字段作推测性换算。"
    cached_subset = None
    if "openrouter" in provider_lower:
        cached_subset = True
        note = (
            "OpenRouter 的 cached_tokens / cache read 是 prompt_tokens 中从缓存读取的子集；"
            "prompt_tokens 已包含这些输入 Token，二者不能相加。"
        )
    return {
        "prompt_tokens": usage.get("prompt_tokens"),
        "completion_tokens": usage.get("completion_tokens"),
        "total_tokens": usage.get("total_tokens"),
        "cached_tokens": cached,
        "cache_read_tokens": cache_read,
        "cache_write_tokens": cache_write,
        "cached_tokens_are_prompt_subset": cached_subset,
        "accounting_note": note,
        "raw": usage,
    }
