from client_system_filter import (
    filter_client_system_text,
    split_client_system_text,
    summarize_client_system_messages,
)

SAMPLE = """你是客户端基础提示。

[World lore: 第一条]
第一条正文。

[World lore: 第二条]
第二条正文。

Aru 可在回复正文中呈现原生交互组件，普通文字继续使用 Markdown。
<aru-card>demo</aru-card>
"""


def test_split_three_categories():
    parts = split_client_system_text(SAMPLE)
    assert parts["base"] == "你是客户端基础提示。"
    assert "[World lore: 第一条]" in parts["world_lore"]
    assert "[World lore: 第二条]" in parts["world_lore"]
    assert parts["aru_components"].startswith("Aru 可在回复正文中呈现原生交互组件")


def test_world_lore_can_pass_without_client_base_or_components():
    filtered = filter_client_system_text(
        SAMPLE,
        allow_base=False,
        allow_world_lore=True,
        allow_aru_components=False,
    )
    assert "[World lore: 第一条]" in filtered
    assert "[World lore: 第二条]" in filtered
    assert "你是客户端基础提示。" not in filtered
    assert "Aru 可在回复正文中呈现原生交互组件" not in filtered


def test_base_and_components_are_independently_switchable():
    base_only = filter_client_system_text(
        SAMPLE,
        allow_base=True,
        allow_world_lore=False,
        allow_aru_components=False,
    )
    assert base_only == "你是客户端基础提示。"

    components_only = filter_client_system_text(
        SAMPLE,
        allow_base=False,
        allow_world_lore=False,
        allow_aru_components=True,
    )
    assert components_only.startswith("Aru 可在回复正文中呈现原生交互组件")


def test_flattened_system_is_not_mislabelled_as_single_persona_source():
    diag = summarize_client_system_messages([
        {"role": "system", "content": "一整段已经被客户端揉平的规则和设定"}
    ])
    assert diag["classification"] == "flattened_source_not_separable"
    assert diag["unclassified_chars"] > 0
    assert any("无法还原" in note for note in diag["notes"])


def test_known_markers_are_partial_not_overconfident_classification():
    diag = summarize_client_system_messages([{"role": "system", "content": SAMPLE}])
    assert diag["classification"] == "partially_split_by_known_markers"
    assert diag["world_lore_subtype"] == "present_but_persistent_vs_keyword_unknown"
    assert diag["world_lore_chars"] > 0
