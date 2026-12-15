#!/usr/bin/env python3
"""Offline audit for duplicate / self-copied memory fragments.

This script is intentionally read-only. It consumes a Dashboard memory export
(JSON) and writes a report. It never connects to the database and never mutates
production data.

Safe candidates are deliberately conservative:
- active layer-1 fragment is near-identical to an active layer-2/3 memory;
- active layer-1 fragment is near-identical to an older fragment that is already
  listed in merged_from of an active layer-2/3 memory;
- two active layer-1 fragments are almost identical, in which case the newer one
  is suggested for deactivation.

Semantic-ish pairs below the safe thresholds are review-only.
"""

from __future__ import annotations

import argparse
import json
import re
import unicodedata
from difflib import SequenceMatcher
from pathlib import Path


PUNCT_RE = re.compile(r"[\s，。！？；：、“”‘’\"',.!?;:（）()\[\]【】<>《》—\-_=+~`·…]+")


def normalize(text: str) -> str:
    value = unicodedata.normalize("NFKC", str(text or "")).lower()
    return PUNCT_RE.sub("", value)


def ratio(a: str, b: str) -> float:
    na = normalize(a)
    nb = normalize(b)
    if not na or not nb:
        return 0.0
    # Cheap guard: very different lengths cannot be near-identical.
    size_ratio = min(len(na), len(nb)) / max(len(na), len(nb))
    if size_ratio < 0.55:
        return 0.0
    return SequenceMatcher(None, na, nb, autojunk=False).ratio()


def load_export(path: Path) -> list[dict]:
    payload = json.loads(path.read_text(encoding="utf-8"))
    if isinstance(payload, dict):
        memories = payload.get("memories")
    else:
        memories = payload
    if not isinstance(memories, list):
        raise ValueError("unsupported export: expected list or {'memories': [...]} payload")
    return memories


def brief(memory: dict) -> dict:
    return {
        "id": memory.get("id"),
        "layer": memory.get("layer"),
        "active": memory.get("is_active"),
        "importance": memory.get("importance"),
        "created_at": memory.get("created_at"),
        "title": memory.get("title"),
        "content": memory.get("content"),
    }


def audit(memories: list[dict]) -> dict:
    by_id = {int(m["id"]): m for m in memories if m.get("id") is not None}
    active = [m for m in memories if m.get("is_active")]
    active_l1 = [m for m in active if int(m.get("layer") or 1) == 1]
    active_canonical = [m for m in active if int(m.get("layer") or 1) >= 2]

    merged_source_to_canonical: dict[int, list[int]] = {}
    for canonical in active_canonical:
        for source_id in canonical.get("merged_from") or []:
            try:
                source_id = int(source_id)
            except (TypeError, ValueError):
                continue
            merged_source_to_canonical.setdefault(source_id, []).append(int(canonical["id"]))

    safe: dict[int, dict] = {}
    review: list[dict] = []

    # 1) Active layer-1 shadowing an active canonical memory.
    for fragment in active_l1:
        best = None
        for canonical in active_canonical:
            score = ratio(fragment.get("content", ""), canonical.get("content", ""))
            if best is None or score > best[0]:
                best = (score, canonical)
        if best and best[0] >= 0.90:
            score, canonical = best
            safe[int(fragment["id"])] = {
                "reason": "active_layer1_shadows_active_canonical",
                "similarity": round(score, 4),
                "keep_id": int(canonical["id"]),
            }
        elif best and best[0] >= 0.82:
            score, canonical = best
            review.append({
                "reason": "possible_layer1_canonical_overlap",
                "similarity": round(score, 4),
                "memory_id": int(fragment["id"]),
                "other_id": int(canonical["id"]),
            })

    # 2) Active layer-1 is a re-grown copy of a source already merged into a
    #    currently active canonical memory.
    merged_sources = [
        by_id[source_id]
        for source_id in merged_source_to_canonical
        if source_id in by_id
    ]
    for fragment in active_l1:
        fid = int(fragment["id"])
        if fid in safe:
            continue
        best = None
        for source in merged_sources:
            if int(source["id"]) == fid:
                continue
            score = ratio(fragment.get("content", ""), source.get("content", ""))
            if best is None or score > best[0]:
                best = (score, source)
        if best and best[0] >= 0.94:
            score, source = best
            canonical_ids = merged_source_to_canonical.get(int(source["id"]), [])
            safe[fid] = {
                "reason": "regrown_copy_of_already_merged_source",
                "similarity": round(score, 4),
                "matched_source_id": int(source["id"]),
                "keep_ids": canonical_ids,
            }
        elif best and best[0] >= 0.84:
            score, source = best
            review.append({
                "reason": "possible_regrown_merged_source",
                "similarity": round(score, 4),
                "memory_id": fid,
                "other_id": int(source["id"]),
                "canonical_ids": merged_source_to_canonical.get(int(source["id"]), []),
            })

    # 3) Near-identical active layer-1 pairs. Keep the older one by id; this is
    #    intentionally stricter than the review threshold.
    for i, left in enumerate(active_l1):
        left_id = int(left["id"])
        for right in active_l1[i + 1:]:
            right_id = int(right["id"])
            score = ratio(left.get("content", ""), right.get("content", ""))
            if score >= 0.96:
                keep_id, drop_id = sorted((left_id, right_id))
                if drop_id not in safe:
                    safe[drop_id] = {
                        "reason": "near_identical_active_layer1_pair",
                        "similarity": round(score, 4),
                        "keep_id": keep_id,
                    }
            elif score >= 0.86:
                review.append({
                    "reason": "possible_active_layer1_duplicate",
                    "similarity": round(score, 4),
                    "memory_id": left_id,
                    "other_id": right_id,
                })

    # Assistant-self-reflection style records are review-only: useful facts may
    # coexist with the reflection, so the script must not auto-deactivate them.
    self_reflection_patterns = (
        "我意识到", "我提醒自己", "这让我意识到", "我必须", "我以后要",
        "我终于明白", "我看清了",
    )
    for memory in active_l1:
        content = str(memory.get("content") or "")
        if any(pattern in content for pattern in self_reflection_patterns):
            review.append({
                "reason": "assistant_self_reflection_style",
                "memory_id": int(memory["id"]),
                "other_id": None,
                "similarity": None,
            })

    safe_rows = []
    for memory_id, meta in sorted(safe.items()):
        row = {"memory": brief(by_id[memory_id]), **meta}
        safe_rows.append(row)

    # De-duplicate review rows by reason + ids.
    seen = set()
    review_rows = []
    for item in sorted(
        review,
        key=lambda x: (
            x.get("reason") or "",
            x.get("memory_id") or 0,
            x.get("other_id") or 0,
        ),
    ):
        key = (item.get("reason"), item.get("memory_id"), item.get("other_id"))
        if key in seen:
            continue
        seen.add(key)
        memory = by_id.get(item.get("memory_id"))
        other = by_id.get(item.get("other_id")) if item.get("other_id") else None
        review_rows.append({
            **item,
            "memory": brief(memory) if memory else None,
            "other": brief(other) if other else None,
        })

    return {
        "total_memories": len(memories),
        "active_memories": len(active),
        "active_layer1": len(active_l1),
        "active_layer2_plus": len(active_canonical),
        "safe_deactivate_count": len(safe_rows),
        "safe_deactivate_ids": [row["memory"]["id"] for row in safe_rows],
        "safe_deactivate": safe_rows,
        "review_count": len(review_rows),
        "review": review_rows,
    }


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--input", required=True, type=Path)
    parser.add_argument("--output", required=True, type=Path)
    args = parser.parse_args()

    memories = load_export(args.input)
    report = audit(memories)
    args.output.write_text(
        json.dumps(report, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )
    print(
        "memory_dedupe_audit "
        f"total={report['total_memories']} active={report['active_memories']} "
        f"safe={report['safe_deactivate_count']} review={report['review_count']}"
    )


if __name__ == "__main__":
    main()
