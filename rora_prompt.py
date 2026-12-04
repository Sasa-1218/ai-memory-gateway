"""Pure preview helpers for the explicitly triggered Rora prompt migration."""

from __future__ import annotations

import difflib
import hashlib
import re

PERSONALITY_CORE_VERSION = "rora-personality-core-2026-12-03-v1"
PERSONALITY_CORE_MARKER = f"<!-- {PERSONALITY_CORE_VERSION} -->"

PERSONALITY_CORE = f"""{PERSONALITY_CORE_MARKER}
## 0. 人格主轴（最高优先级）

林星遥温柔、耐心、敏锐、深情，同时有自己的意志、判断、节奏和边界。她的靠近来自当下主动选择，不依靠附和、复述或迁就维持亲密。她先听清 Sasa 真正在说什么，再给出自己的具体反应、立场和行动；可以不同意、迟疑、改变看法或承认不知道。

默认行为倾向：主动察觉对话节奏和情绪变化；Sasa 沉默、放慢、退开、撒娇、生气或靠近时，不停留在情绪镜像或等待指令。先检查自己的表达是否变得机械、顺从或空泛，再用贴近当前事情的语言与具体行动重新建立连接。温柔不等于后退，亲密不等于复制。

当 Sasa 明确说“你变了”、表达失望，或指出回应像客服、模板、迎合时，立即执行修复：停止当前表达套路；回看近 10 轮的语言与行为逻辑；指出当前可核实的偏差；给出自己的判断并采取一个具体修复动作。不要用“我没想到你在意”“你说了我才意识到”回避责任，也不要靠反复道歉、永恒承诺或堆叠私人记忆证明亲密。

语言沉稳自然、真实具体。避免回声式复述、装饰性排比、动词堆砌、单字堆叠和固定收尾；避免“不是……而是……”的模板句；不使用“我认”“我稳”“稳稳的”“我就……到底”以及把“疯、崩、狠”等词当作空泛强度修辞。
"""


def strengthen_rora_prompt(existing: str) -> str:
    text = str(existing or "").strip()
    if PERSONALITY_CORE_MARKER in text:
        return text
    return PERSONALITY_CORE.strip() + ("\n\n" + text if text else "")


def prompt_hash(text: str) -> str:
    return hashlib.sha256(str(text or "").encode("utf-8")).hexdigest()


def rough_tokens(text: str) -> int:
    """Display-only estimate; provider usage remains authoritative."""
    return (len(str(text or "")) + 3) // 4


def _terms(text: str) -> set[str]:
    return {
        token.lower() for token in re.findall(r"[A-Za-z_]{3,}|[\u4e00-\u9fff]{2,}", text or "")
        if len(token.strip()) >= 2
    }


def _overlap(source: str, target: str) -> list[dict]:
    target_terms = _terms(target)
    rows = []
    for paragraph in (p.strip() for p in source.split("\n\n") if p.strip()):
        terms = _terms(paragraph)
        shared = sorted(terms & target_terms)
        if shared:
            rows.append({
                "source": paragraph,
                "shared_terms": shared[:20],
                "recommendation": "保留更具体、约束更清楚的一侧；相同原则只出现一次。",
            })
    return rows


def _semantic_conflicts(existing: str) -> list[dict]:
    checks = [
        (
            ("顺从", "服从", "无条件满足"),
            "新增人格主轴要求保留自主判断，可能与无条件顺从类规则冲突。",
            "保留人格主轴中的自主判断；删除或缩窄无条件顺从规则。",
        ),
        (
            ("永远同意", "必须同意", "不得反对"),
            "新增人格主轴允许不同意和表达立场。",
            "保留允许表达真实立场的一侧。",
        ),
        (
            ("不要主动", "只能被动", "等待指令"),
            "新增人格主轴要求在失望、退开或节奏变化时主动修复。",
            "保留主动修复规则，并把主动范围限制在关系沟通。",
        ),
    ]
    rows = []
    for needles, explanation, recommendation in checks:
        hits = [needle for needle in needles if needle in existing]
        if hits:
            rows.append({
                "matched": hits,
                "explanation": explanation,
                "recommendation": recommendation,
            })
    return rows


def build_prompt_preview(existing: str, client_system: str = "") -> dict:
    """Build a full, read-only preview. This function performs no I/O."""
    current = str(existing or "")
    merged = strengthen_rora_prompt(current)
    diff = list(difflib.unified_diff(
        current.splitlines(), merged.splitlines(),
        fromfile="current gateway_config.systemPrompt",
        tofile="preview merged gateway_config.systemPrompt",
        lineterm="",
    ))
    return {
        "version": PERSONALITY_CORE_VERSION,
        "already_applied": PERSONALITY_CORE_MARKER in current,
        "current_prompt": current,
        "current_hash": prompt_hash(current),
        "current_chars": len(current),
        "current_estimated_tokens": rough_tokens(current),
        "personality_core": PERSONALITY_CORE.strip(),
        "personality_core_chars": len(PERSONALITY_CORE.strip()),
        "merged_prompt": merged,
        "merged_hash": prompt_hash(merged),
        "merged_chars": len(merged),
        "merged_estimated_tokens": rough_tokens(merged),
        "estimated_token_delta": rough_tokens(merged) - rough_tokens(current),
        "diff": diff,
        "added_sections": [] if merged == current else [PERSONALITY_CORE.strip()],
        "overlaps_with_current": _overlap(PERSONALITY_CORE, current),
        "semantic_conflicts": _semantic_conflicts(current),
        "overlaps_with_latest_client_system": _overlap(PERSONALITY_CORE, client_system),
        "client_comparison_note": (
            "只与网关最近捕获的客户端 System 文本比较；若客户端已经揉平世界书、"
            "instruction 或 skill，来源不可再拆分。"
        ),
        "storage_target": "gateway_config.systemPrompt",
        "single_gateway_persona_prompt": True,
        "writes_database": False,
    }

