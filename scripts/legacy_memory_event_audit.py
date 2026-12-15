#!/usr/bin/env python3
"""Read-only audit of legacy Layer-2 events against their original sources.

This script never mutates the database. It classifies an old event after a new
safe-organizer preview of its merged_from sources:

- REWEIGHT_ONLY: one replacement draft, broadly same topic/content, importance floor fixes old loss.
- REBUILD: safe preview splits/re-groups the old sources.
- REVIEW: preview failed or the result needs semantic review.

Use this only as an audit/reporting tool. Confirmation/mutation is deliberately
outside this script.
"""
from __future__ import annotations

import argparse
import asyncio
import json
from difflib import SequenceMatcher
from pathlib import Path

import database
import memory_consolidator


def _normalize(text: str) -> str:
    return "".join(ch.lower() for ch in str(text or "") if ch.isalnum())


def _similarity(a: str, b: str) -> float:
    a = _normalize(a)
    b = _normalize(b)
    if not a or not b:
        return 0.0
    return SequenceMatcher(None, a, b, autojunk=False).ratio()


async def audit_event(event: dict) -> dict:
    source_ids = [int(x) for x in (event.get("merged_from") or [])]
    if not source_ids:
        return {
            "event_id": event["id"],
            "title": event.get("title"),
            "action": "REVIEW",
            "reason": "no_merged_from",
        }

    sources = await database.get_memories_by_ids_readonly(source_ids)
    present_ids = {int(row["id"]) for row in sources}
    missing = [mid for mid in source_ids if mid not in present_ids]
    if missing:
        return {
            "event_id": event["id"],
            "title": event.get("title"),
            "action": "REVIEW",
            "reason": "missing_sources",
            "missing_source_ids": missing,
        }

    source_max = max(int(row.get("importance") or 1) for row in sources)

    # A legacy Layer-2 wrapper around a single source does not need model
    # consolidation. Compare it directly with the original source.
    if len(sources) == 1:
        source = sources[0]
        similarity = _similarity(event.get("content"), source.get("content"))
        if similarity >= 0.72:
            action = (
                "REWEIGHT_ONLY"
                if int(event.get("importance") or 1) < source_max
                else "KEEP"
            )
            reason = "single_source_event_semantically_matches_source"
        else:
            action = "REVIEW"
            reason = "single_source_event_changed_semantics"
        return {
            "event_id": event["id"],
            "title": event.get("title"),
            "event_date": str(event.get("event_date") or ""),
            "old_importance": event.get("importance"),
            "source_max_importance": source_max,
            "source_count": 1,
            "old_new_similarity": round(similarity, 4),
            "action": action,
            "reason": reason,
            "preview_draft_count": 0,
            "single_source": source,
        }

    try:
        preview = await memory_consolidator.preview_memories(sources)
    except Exception as exc:
        return {
            "event_id": event["id"],
            "title": event.get("title"),
            "action": "REVIEW",
            "reason": f"preview_failed:{type(exc).__name__}:{exc}",
            "source_max_importance": source_max,
        }

    drafts = preview.get("drafts") or []
    if len(drafts) == 1:
        draft = drafts[0]
        similarity = _similarity(event.get("content"), draft.get("content"))
        same_source_set = set(draft.get("source_ids") or []) == set(source_ids)
        if same_source_set and similarity >= 0.72:
            action = "REWEIGHT_ONLY" if int(event.get("importance") or 1) < source_max else "KEEP"
            reason = "single_complete_draft_similar_to_old_event"
        else:
            action = "REVIEW"
            reason = "single_draft_but_semantics_changed"
    elif len(drafts) > 1:
        similarity = None
        action = "REBUILD"
        reason = "safe_preview_splits_or_regroups_sources"
    else:
        similarity = None
        action = "REVIEW"
        reason = "no_drafts"

    return {
        "event_id": event["id"],
        "title": event.get("title"),
        "event_date": str(event.get("event_date") or ""),
        "old_importance": event.get("importance"),
        "source_max_importance": source_max,
        "source_count": len(sources),
        "old_new_similarity": round(similarity, 4) if similarity is not None else None,
        "action": action,
        "reason": reason,
        "preview_draft_count": len(drafts),
        "drafts": drafts,
    }


async def run(limit: int | None, output: Path) -> None:
    rows = await database.get_all_memories_detail(layer=2, active_only=True)
    if limit:
        rows = rows[:limit]
    results = []
    for index, event in enumerate(rows, 1):
        result = await audit_event(event)
        results.append(result)
        print(
            f"[{index}/{len(rows)}] event={event['id']} action={result['action']} "
            f"drafts={result.get('preview_draft_count','?')}",
            flush=True,
        )
    counts = {}
    for item in results:
        counts[item["action"]] = counts.get(item["action"], 0) + 1
    output.write_text(
        json.dumps(
            {"total": len(results), "counts": counts, "results": results},
            ensure_ascii=False,
            indent=2,
            default=str,
        ),
        encoding="utf-8",
    )
    print(json.dumps({"total": len(results), "counts": counts}, ensure_ascii=False))


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--limit", type=int)
    args = parser.parse_args()
    asyncio.run(run(args.limit, args.output))


if __name__ == "__main__":
    main()
