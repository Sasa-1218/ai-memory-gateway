"""One-click background backfill for a manually previewed legacy summary gap."""
import asyncio
import hashlib
import json
import logging
import uuid
from datetime import datetime, timezone
from fastapi import HTTPException

_jobs = {}
_tasks = {}
_session_active = {}
_lock = asyncio.Lock()

DEFAULT_FIRST_UNSUMMARIZED_USER_ID = 7215
PARTITION_SIZE = 8


def _public(job):
    return {k: job.get(k) for k in (
        "job_id", "session_id", "status", "stage", "created_at", "finished_at",
        "error", "generated_blocks", "total_blocks", "current_block",
        "snapshot_id", "checkpoint_user_id", "a_start_round",
        "first_unsummarized_user_id",
    )}


def _parts(raw):
    if not raw:
        return []
    try:
        value = json.loads(raw)
    except (ValueError, TypeError):
        return [raw]
    return value if isinstance(value, list) else [raw]


def _state_token(state):
    return hashlib.sha256(json.dumps([
        state["summary"],
        int(state["a_start_round"] or 0),
        state["summary_checkpoint_user_id"],
        state["updated_at"].isoformat() if state["updated_at"] else None,
    ], ensure_ascii=False, separators=(",", ":")).encode("utf-8")).hexdigest()


def _message_text(message):
    value = message.get("content")
    if isinstance(value, list):
        return "\n".join(
            item.get("text", "")
            for item in value
            if isinstance(item, dict) and item.get("type") == "text"
        )
    return str(value or "")


async def _source(session_id, first_unsummarized_user_id):
    if type(first_unsummarized_user_id) is not int or first_unsummarized_user_id <= 0:
        raise HTTPException(400, "invalid_first_unsummarized_user_id")

    from database import get_pool, db_row_to_message
    from main import group_by_rounds
    from summary_boundary_realign import _find_start
    from partition_checkpoint import last_user_message_id

    pool = await get_pool()
    async with pool.acquire() as conn:
        state = await conn.fetchrow(
            "SELECT summary,a_start_round,summary_checkpoint_user_id,updated_at "
            "FROM session_cache_state WHERE session_id=$1", session_id,
        )
        rows = await conn.fetch(
            "SELECT id,role,content,metadata,created_at FROM conversations "
            "WHERE session_id=$1 ORDER BY created_at ASC,id ASC", session_id,
        )
    if state is None or not _parts(state["summary"]):
        raise HTTPException(409, "nonempty_existing_summary_required")
    if state["summary_checkpoint_user_id"] is not None:
        raise HTTPException(409, "summary_already_has_checkpoint")

    messages = []
    for row in rows:
        m = db_row_to_message(dict(row))
        m["created_at"] = row["created_at"]
        m["_history_id"] = row["id"]
        if m.get("role") == "tool":
            prior = messages[-1] if messages else None
            if not prior or not (
                prior.get("role") == "tool"
                or (prior.get("role") == "assistant" and prior.get("tool_calls"))
            ):
                continue
        messages.append(m)

    rounds = group_by_rounds(messages)
    start_round = _find_start(rounds, first_unsummarized_user_id)

    prior_users = [
        int(m["_history_id"])
        for rnd in rounds[:start_round]
        for m in rnd
        if m.get("role") == "user" and m.get("_history_id") is not None
    ]
    prior_checkpoint = prior_users[-1] if prior_users else 0

    complete_blocks = (len(rounds) - start_round) // PARTITION_SIZE
    if complete_blocks < 1:
        raise HTTPException(409, "no_complete_backfill_blocks")
    end_round = start_round + complete_blocks * PARTITION_SIZE
    blocks = []
    for start in range(start_round, end_round, PARTITION_SIZE):
        chunk = rounds[start:start + PARTITION_SIZE]
        if len(chunk) != PARTITION_SIZE:
            raise HTTPException(409, "incomplete_backfill_block")
        blocks.append([m for rnd in chunk for m in rnd])

    checkpoint = last_user_message_id(blocks[-1])
    source_ids = [
        int(m["_history_id"])
        for block in blocks for m in block
        if m.get("_history_id") is not None
    ]
    wanted = set(source_ids)
    source_rows = [r for r in rows if int(r["id"]) in wanted]
    source_hash = hashlib.sha256()
    for row in source_rows:
        for key in ("id", "role", "content", "metadata", "created_at"):
            source_hash.update(str(row[key]).encode("utf-8"))
            source_hash.update(b"\x00")

    selected_round = rounds[start_round]
    selected_user = next(
        (m for m in selected_round if m.get("role") == "user"), None
    )
    previous_round = rounds[start_round - 1] if start_round > 0 else []
    previous_user = next(
        (m for m in previous_round if m.get("role") == "user"), None
    )

    state_token = _state_token(state)
    source_digest = source_hash.hexdigest()
    preview_token = hashlib.sha256(json.dumps([
        session_id, first_unsummarized_user_id, prior_checkpoint,
        start_round, end_round, checkpoint, state_token, source_digest,
    ], ensure_ascii=False, separators=(",", ":")).encode("utf-8")).hexdigest()

    return {
        "state": state,
        "existing_parts": _parts(state["summary"]),
        "start_round": start_round,
        "end_round": end_round,
        "blocks": blocks,
        "checkpoint": checkpoint,
        "prior_checkpoint": prior_checkpoint,
        "source_ids": source_ids,
        "source_hash": source_digest,
        "state_token": state_token,
        "preview_token": preview_token,
        "total_rounds": len(rounds),
        "selected_user": selected_user,
        "previous_user": previous_user,
        "first_unsummarized_user_id": first_unsummarized_user_id,
    }


async def preview(session_id, first_unsummarized_user_id=DEFAULT_FIRST_UNSUMMARIZED_USER_ID):
    s = await _source(session_id, int(first_unsummarized_user_id))
    first = s["blocks"][0][0]
    last = s["blocks"][-1][-1]
    return {
        "session_id": session_id,
        "first_unsummarized_user_id": s["first_unsummarized_user_id"],
        "previous_user_id": s["prior_checkpoint"],
        "previous_user_preview": _message_text(s["previous_user"])[:1200] if s["previous_user"] else "",
        "selected_user_preview": _message_text(s["selected_user"])[:1800] if s["selected_user"] else "",
        "start_round": s["start_round"],
        "target_a_start_round": s["end_round"],
        "target_checkpoint_user_id": s["checkpoint"],
        "total_blocks": len(s["blocks"]),
        "remaining_rounds_after_backfill": s["total_rounds"] - s["end_round"],
        "source_first_at": str(first.get("created_at") or ""),
        "source_last_at": str(last.get("created_at") or ""),
        "preview_token": s["preview_token"],
        "changes_on_preview": False,
    }


async def _commit(session_id, source, generated):
    from database import get_pool
    pool = await get_pool()
    async with pool.acquire() as conn:
        async with conn.transaction():
            current = await conn.fetchrow(
                "SELECT summary,a_start_round,summary_checkpoint_user_id,updated_at "
                "FROM session_cache_state WHERE session_id=$1 FOR UPDATE", session_id,
            )
            if _state_token(current) != source["state_token"]:
                raise HTTPException(409, "summary_state_changed_during_backfill_no_changes_applied")

            rows = await conn.fetch(
                "SELECT id,role,content,metadata,created_at FROM conversations "
                "WHERE session_id=$1 AND id=ANY($2::bigint[]) ORDER BY created_at ASC,id ASC",
                session_id, source["source_ids"],
            )
            check = hashlib.sha256()
            for row in rows:
                for key in ("id", "role", "content", "metadata", "created_at"):
                    check.update(str(row[key]).encode("utf-8"))
                    check.update(b"\x00")
            if len(rows) != len(source["source_ids"]) or check.hexdigest() != source["source_hash"]:
                raise HTTPException(409, "backfill_source_changed_no_changes_applied")

            snapshot = json.dumps({
                "format": "summary_repair_snapshot_v1",
                "reason": "legacy_gap_backfill",
                "summary_parts": source["existing_parts"],
                "a_start_round": int(current["a_start_round"] or 0),
                "summary_checkpoint_user_id": current["summary_checkpoint_user_id"],
                "first_unsummarized_user_id": source["first_unsummarized_user_id"],
                "saved_at": datetime.now(timezone.utc).isoformat(),
            }, ensure_ascii=False)
            snap = await conn.fetchrow(
                "INSERT INTO historical_summaries(session_id,period_label,content,source) "
                "VALUES($1,$2,$3,'repair_snapshot') RETURNING id",
                session_id, "缺失摘要补齐前自动快照", snapshot,
            )
            next_parts = source["existing_parts"] + generated
            await conn.execute(
                "UPDATE session_cache_state SET summary=$2,a_start_round=$3,"
                "summary_checkpoint_user_id=$4,updated_at=NOW() WHERE session_id=$1",
                session_id, json.dumps(next_parts, ensure_ascii=False),
                source["end_round"], source["checkpoint"],
            )
    return int(snap["id"])


async def _run(job, source, generator):
    session_id = job["session_id"]
    job["status"] = "running"
    job["stage"] = "generating"
    try:
        generated = []
        for index, block in enumerate(source["blocks"], start=1):
            job["current_block"] = index
            text = await generator(block, session_id)
            text = text.strip() if isinstance(text, str) else ""
            if not text:
                raise HTTPException(502, f"summary_block_{index}_empty_no_state_changed")
            generated.append(text)
            job["generated_blocks"] = len(generated)
        job["stage"] = "committing"
        snapshot_id = await _commit(session_id, source, generated)
        job.update(
            status="succeeded", stage="finished", snapshot_id=snapshot_id,
            checkpoint_user_id=source["checkpoint"], a_start_round=source["end_round"],
        )
    except Exception as exc:
        logging.exception("[summary-backfill] failed job_id=%s", job["job_id"])
        detail = getattr(exc, "detail", None)
        job.update(status="failed", stage="finished", error=str(detail or type(exc).__name__)[:220])
    finally:
        job["finished_at"] = datetime.now(timezone.utc).isoformat()
        async with _lock:
            if _session_active.get(session_id) == job["job_id"]:
                _session_active.pop(session_id, None)
            _tasks.pop(job["job_id"], None)


async def start(session_id, first_unsummarized_user_id, preview_token, generator):
    async with _lock:
        active = _session_active.get(session_id)
        if active:
            return _public(_jobs[active])
        source = await _source(session_id, int(first_unsummarized_user_id))
        if not preview_token or preview_token != source["preview_token"]:
            raise HTTPException(409, "preview_stale_refresh_before_start")
        jid = uuid.uuid4().hex
        job = {
            "job_id": jid, "session_id": session_id, "status": "queued", "stage": "queued",
            "created_at": datetime.now(timezone.utc).isoformat(), "finished_at": None,
            "error": None, "generated_blocks": 0, "total_blocks": len(source["blocks"]),
            "current_block": 0, "snapshot_id": None, "checkpoint_user_id": None,
            "a_start_round": None,
            "first_unsummarized_user_id": source["first_unsummarized_user_id"],
        }
        _jobs[jid] = job
        _session_active[session_id] = jid
        _tasks[jid] = asyncio.create_task(_run(job, source, generator))
        return _public(job)


def status(session_id, job_id):
    job = _jobs.get(job_id)
    if not job or job.get("session_id") != session_id:
        return None
    return _public(job)


def latest_status(session_id):
    active = _session_active.get(session_id)
    if active and active in _jobs:
        return _public(_jobs[active])
    matches = [j for j in _jobs.values() if j.get("session_id") == session_id]
    if not matches:
        return {"status": "none"}
    matches.sort(key=lambda j: j.get("created_at") or "", reverse=True)
    return _public(matches[0])


def is_active(session_id):
    jid = _session_active.get(session_id)
    job = _jobs.get(jid) if jid else None
    return bool(job and job.get("status") in ("queued", "running"))
