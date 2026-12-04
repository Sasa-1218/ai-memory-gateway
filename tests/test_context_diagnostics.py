from context_diagnostics import (
    build_context_ledger,
    normalize_provider_usage,
    stable_json_hash,
    summarize_client_request_fields,
)


def test_client_tools_and_other_fields_are_counted_without_values_in_field_list():
    result = summarize_client_request_fields({
        "messages": [{"role": "user", "content": "hi"}],
        "tools": [{"type": "function", "function": {"name": "search", "parameters": {"type": "object"}}}],
        "temperature": 0.7,
        "client_metadata": {"private": "value"},
    })
    assert result["tool_definition_count"] == 1
    assert result["tool_schema_chars"] > 0
    assert result["other_client_fields"] == [
        {"name": "client_metadata", "chars": result["other_client_fields"][0]["chars"]}
    ]


def test_context_ledger_keeps_estimates_separate_from_provider_usage():
    incoming = summarize_client_request_fields({"tools": [], "custom": "abc"})
    ledger = build_context_ledger(
        {"messages": [{"role": "system", "content": "abcd"}]},
        {"gateway_local_prompt_chars": 4590, "client_system_chars": 991, "summary_chars": 8452},
        incoming,
    )
    by_key = {row["key"]: row for row in ledger["categories"]}
    assert by_key["gateway_local_base_prompt"]["chars"] == 4590
    assert by_key["client_system"]["estimated_tokens"] == 248
    assert ledger["final_message_chars"] == 4
    assert "不能相加" in ledger["estimate_note"]


def test_context_diagnostics_do_not_mutate_provider_bound_body():
    body = {
        "messages": [{"role": "user", "content": [{"type": "text", "text": "hello"}]}],
        "tools": [{"type": "function", "function": {"name": "demo"}}],
        "custom": {"enabled": True},
    }
    before = repr(body)
    incoming = summarize_client_request_fields(body)
    build_context_ledger(body, {"current_user_original_chars": 5}, incoming)
    assert repr(body) == before


def test_stable_hash_links_equivalent_outbound_payloads():
    left = [{"role": "system", "content": "Rora"}, {"role": "user", "content": "hi"}]
    right = [{"content": "Rora", "role": "system"}, {"content": "hi", "role": "user"}]
    assert stable_json_hash(left) == stable_json_hash(right)
    right[-1]["content"] = "changed"
    assert stable_json_hash(left) != stable_json_hash(right)


def test_openrouter_cached_tokens_remain_a_prompt_token_subset():
    result = normalize_provider_usage({
        "prompt_tokens": 20708,
        "completion_tokens": 718,
        "total_tokens": 21426,
        "prompt_tokens_details": {"cached_tokens": 1792},
    }, "openrouter")
    assert result["prompt_tokens"] == 20708
    assert result["cached_tokens"] == 1792
    assert result["cache_read_tokens"] == 1792
    assert result["cached_tokens_are_prompt_subset"] is True
    assert "不能相加" in result["accounting_note"]
