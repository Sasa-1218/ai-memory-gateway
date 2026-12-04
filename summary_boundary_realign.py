"""Preview-first manual alignment of a legacy summary's first unsummarized user turn.

No historical rewriting, guessing, or automatic database changes. A successful
confirmation snapshots the exact old summary/cursor and writes one ID watermark.
"""
import hashlib
import json
import datetime as dt

from fastapi import HTTPException
from database import get_pool, db_row_to_message

CONFIRM_BOUNDARY = "确认摘要截止位置"
CONFIRM_ROLLBACK = "确认回滚摘要边界"


def _parts(raw):
    if not raw:
        return []
    try:
        value = json.loads(raw)
    except (ValueError, TypeError):
        return [raw]
    return value if isinstance(value, list) else [raw]


def _token(session_id, state, rows):
    payload = [
        session_id, state["summary"], int(state["a_start_round"] or 0),
        state["summary_checkpoint_user_id"],
        state["updated_at"].isoformat() if state["updated_at"] else None,
        [(int(row["id"]), row["role"], str(row["created_at"]),
          str(row["content"]), str(row["metadata"])) for row in rows],
    ]
    return hashlib.sha256(
        json.dumps(payload, ensure_ascii=False, separators=(",", ":")).encode()
    ).hexdigest()


def _state_token(session_id, state):
    payload = [
        session_id, state["summary"], int(state["a_start_round"] or 0),
        state["summary_checkpoint_user_id"],
        state["updated_at"].isoformat() if state["updated_at"] else None,
    ]
    return hashlib.sha256(json.dumps(
        payload, ensure_ascii=False, separators=(",", ":")
    ).encode()).hexdigest()


def _rounds(rows):
    from main import group_by_rounds
    msgs = []
    for row in rows:
        m = db_row_to_message(dict(row))
        m["created_at"] = row["created_at"]
        m["_history_id"] = row["id"]
        if m.get("role") == "tool":
            prior = msgs[-1] if msgs else None
            if not prior or not (
                prior.get("role") == "tool" or
                (prior.get("role") == "assistant" and prior.get("tool_calls"))
            ):
                continue
        msgs.append(m)
    return group_by_rounds(msgs)


def _find_start(rounds, first_id):
    user_ids = []
    selected_index = None
    for index, rnd in enumerate(rounds):
        users = [
            int(m["_history_id"]) for m in rnd
            if m.get("role") == "user" and m.get("_history_id") is not None
        ]
        if len(users) > 1:
            raise HTTPException(409, "multiple_user_messages_in_single_round")
        if users:
            user_ids.append(users[0])
            if users[0] == first_id:
                selected_index = index
    if not user_ids or selected_index is None:
        raise HTTPException(409, "selected_first_unsummarized_user_not_found")
    if any(a >= b for a, b in zip(user_ids, user_ids[1:])):
        raise HTTPException(409, "chronological_user_ids_not_monotonic")
    if any(
        any(m.get("role") == "user" and m.get("_history_id") is None for m in rnd)
        for rnd in rounds
    ):
        raise HTTPException(409, "history_user_id_missing")
    return selected_index


async def preview(session_id, before_id=None, limit=80, day=None, query=None, page=1):
    if not session_id:
        raise HTTPException(400, "session_id_required")
    if type(limit) is not int or not (1 <= limit <= 200):
        raise HTTPException(400, "limit_out_of_range")
    if before_id is not None and (type(before_id) is not int or before_id <= 0):
        raise HTTPException(400, "before_id_invalid")
    if type(page) is not int or not 1 <= page <= 100000:
        raise HTTPException(400, "invalid_page")
    local_day = None
    if day:
        try:
            local_day = dt.date.fromisoformat(day)
        except (ValueError, TypeError):
            raise HTTPException(400, "invalid_date_use_yyyy_mm_dd")
    query = (query or "").strip()
    if len(query) > 200:
        raise HTTPException(400, "search_query_too_long")
    local_tz = dt.timezone(dt.timedelta(hours=8))

    def message_text(row):
        content = db_row_to_message(dict(row)).get("content")
        if isinstance(content, list):
            content = " ".join(
                b.get("text", "") for b in content
                if isinstance(b, dict) and b.get("type") == "text"
            )
        return str(content or "")

    pool = await get_pool()
    async with pool.acquire() as conn:
        state = await conn.fetchrow(
            "SELECT summary,a_start_round,summary_checkpoint_user_id,updated_at "
            "FROM session_cache_state WHERE session_id=$1", session_id,
        )
        if state is None or not _parts(state["summary"]):
            raise HTTPException(409, "nonempty_existing_summary_required")
        rows = await conn.fetch(
            "SELECT id,role,content,metadata,created_at FROM conversations "
            "WHERE session_id=$1 ORDER BY created_at ASC,id ASC", session_id,
        )
    users = [r for r in rows if r["role"] == "user" and
             (before_id is None or r["id"] < before_id)]
    if local_day is not None:
        users = [r for r in users if r["created_at"].astimezone(local_tz).date() == local_day]
    if query:
        id_query = query.lstrip("#")
        if id_query.isascii() and id_query.isdecimal():
            users = [r for r in users if int(r["id"]) == int(id_query)]
        else:
            users = [r for r in users if query.casefold() in message_text(r).casefold()]
    total_pages = max(1, (len(users) + limit - 1) // limit)
    page = min(page, total_pages)
    chosen = list(reversed(users))[(page - 1) * limit:page * limit]
    row_positions = {int(r["id"]): n for n, r in enumerate(rows)}
    candidates = []
    for row in chosen:
        content = message_text(row)
        pos = row_positions[int(row["id"])]
        context = []
        neighbors = list(rows[max(0, pos - 2):pos])
        for following in rows[pos + 1:pos + 7]:
            if following["role"] == "user":
                break
            neighbors.append(following)
        for other in neighbors:
            if other["role"] not in ("user", "assistant"):
                continue
            text = message_text(other)
            context.append({
                "id": int(other["id"]), "role": other["role"],
                "text": text[:1500], "truncated": len(text) > 1500,
            })
        candidates.append({
            "id": int(row["id"]),
            "created_at": str(row["created_at"]),
            "created_at_local": row["created_at"].astimezone(local_tz).isoformat(),
            "preview": content[:180],
            "text": content[:6000],
            "truncated": len(content) > 6000,
            "context": context,
        })
    return {
        "session_id": session_id,
        "requires_alignment": state["summary_checkpoint_user_id"] is None,
        "summary_parts": len(_parts(state["summary"])),
        "stored_cursor": int(state["a_start_round"] or 0),
        "total_persisted_users": sum(r["role"] == "user" for r in rows),
        "state_token": _token(session_id, state, rows),
        "preview_max_id": max((int(r["id"]) for r in rows), default=0),
        "last_summary_tail": str(_parts(state["summary"])[-1])[-1800:],
        "page": page, "total_pages": total_pages, "matched_users": len(users),
        "candidates": candidates,
        "next_before_id": candidates[-1]["id"] if len(candidates) == limit else None,
        "instruction": "Choose the FIRST user message NOT included in the existing summary; never choose an already-summarized message.",
    }


async def confirm(session_id, first_unsummarized_user_id, state_token, confirmation,
                  preview_max_id=None, dry_run=False, reason="", operator_name=""):
    if not dry_run and confirmation != CONFIRM_BOUNDARY:
        raise HTTPException(400, "boundary_confirmation_required")
    if not session_id or type(first_unsummarized_user_id) is not int or first_unsummarized_user_id <= 0:
        raise HTTPException(400, "invalid_selected_user_id")
    if not isinstance(state_token, str) or len(state_token) != 64:
        raise HTTPException(400, "invalid_state_token")
    if preview_max_id is not None and (type(preview_max_id) is not int or preview_max_id < first_unsummarized_user_id):
        raise HTTPException(400, "invalid_preview_watermark")
    pool = await get_pool()
    async with pool.acquire() as conn:
        async with conn.transaction():
            state = await conn.fetchrow(
                "SELECT summary,a_start_round,summary_checkpoint_user_id,updated_at "
                "FROM session_cache_state WHERE session_id=$1 FOR UPDATE", session_id,
            )
            if state is None or not _parts(state["summary"]):
                raise HTTPException(409, "nonempty_existing_summary_required")
            if state["summary_checkpoint_user_id"] is not None:
                raise HTTPException(409, "summary_already_has_checkpoint")
            rows = await conn.fetch(
                "SELECT id,role,content,metadata,created_at FROM conversations "
                "WHERE session_id=$1 ORDER BY created_at ASC,id ASC FOR SHARE", session_id,
            )
            # New clients send the highest row ID present at preview. Permit only
            # genuine chronological appends; mutations/deletions/late inserts in
            # the previewed history still invalidate the confirmation.
            preview_rows = rows
            if preview_max_id is not None:
                preview_rows = [r for r in rows if int(r["id"]) <= preview_max_id]
                if any(int(r["id"]) > preview_max_id for r in rows[:len(preview_rows)]):
                    raise HTTPException(409, "history_or_summary_changed_refresh_preview")
            if _token(session_id, state, preview_rows) != state_token:
                raise HTTPException(409, "history_or_summary_changed_refresh_preview")
            rounds = _rounds(rows)
            cursor = _find_start(rounds, first_unsummarized_user_id)
            # Prefer the last real persisted user ID over a fabricated ID-1.
            # Deleted earlier messages do not change the first eligible round.
            prior_user_ids = [
                int(message["_history_id"])
                for completed_round in rounds[:cursor]
                for message in completed_round
                if message.get("role") == "user"
                and message.get("_history_id") is not None
            ]
            checkpoint = prior_user_ids[-1] if prior_user_ids else 0
            proposed = {
                "status": "dry_run" if dry_run else "aligned",
                "session_id": session_id,
                "first_unsummarized_user_id": first_unsummarized_user_id,
                "checkpoint_user_id": checkpoint,
                "effective_a_start_round": cursor,
                "summary_content_changed": False,
                "history_content_changed": False,
                "current_state_token": _state_token(session_id, state),
            }
            if dry_run:
                proposed["writes_database"] = False
                return proposed
            snapshot = json.dumps({
                "format": "summary_repair_snapshot_v1",
                "reason": "confirmed_legacy_summary_boundary",
                "requested_reason": str(reason or ""),
                "operator": str(operator_name or ""),
                "saved_at": dt.datetime.now(dt.timezone.utc).isoformat(),
                "summary_parts": _parts(state["summary"]),
                "summary_hash": hashlib.sha256(str(state["summary"] or "").encode()).hexdigest(),
                "a_start_round": int(state["a_start_round"] or 0),
                "summary_checkpoint_user_id": None,
                "updated_at": state["updated_at"].isoformat() if state["updated_at"] else None,
                "first_unsummarized_user_id": first_unsummarized_user_id,
            }, ensure_ascii=False)
            archived = await conn.fetchrow(
                "INSERT INTO historical_summaries(session_id,period_label,content,source) "
                "VALUES($1,$2,$3,'repair_snapshot') RETURNING id",
                session_id, "确认摘要截止位置前的完整快照", snapshot,
            )
            await conn.execute(
                "UPDATE session_cache_state SET summary_checkpoint_user_id=$2,"
                "a_start_round=$3,updated_at=NOW() WHERE session_id=$1",
                session_id, checkpoint, cursor,
            )
    proposed["snapshot_id"] = archived["id"]
    return proposed


async def rollback_preview(session_id, snapshot_id):
    if not session_id or type(snapshot_id) is not int or snapshot_id <= 0:
        raise HTTPException(400, "invalid_session_or_snapshot")
    pool = await get_pool()
    async with pool.acquire() as conn:
        state = await conn.fetchrow(
            "SELECT summary,a_start_round,summary_checkpoint_user_id,updated_at "
            "FROM session_cache_state WHERE session_id=$1", session_id)
        archived = await conn.fetchrow(
            "SELECT id,session_id,content,created_at FROM historical_summaries "
            "WHERE id=$1 AND source='repair_snapshot'", snapshot_id)
    if not state or not archived or archived["session_id"] != session_id:
        raise HTTPException(404, "matching_repair_snapshot_not_found")
    try:
        snapshot = json.loads(archived["content"])
    except (TypeError, ValueError):
        raise HTTPException(409, "repair_snapshot_invalid")
    if snapshot.get("format") != "summary_repair_snapshot_v1":
        raise HTTPException(409, "repair_snapshot_invalid")
    target_parts = snapshot.get("summary_parts") or []
    return {
        "status": "dry_run",
        "writes_database": False,
        "session_id": session_id,
        "snapshot_id": snapshot_id,
        "expected_current_state_token": _state_token(session_id, state),
        "current": {
            "summary_hash": hashlib.sha256(str(state["summary"] or "").encode()).hexdigest(),
            "a_start_round": int(state["a_start_round"] or 0),
            "summary_checkpoint_user_id": state["summary_checkpoint_user_id"],
            "updated_at": state["updated_at"].isoformat() if state["updated_at"] else None,
        },
        "target": {
            "summary_parts": target_parts,
            "summary_hash": snapshot.get("summary_hash") or hashlib.sha256(
                json.dumps(target_parts, ensure_ascii=False).encode()).hexdigest(),
            "a_start_round": int(snapshot.get("a_start_round") or 0),
            "summary_checkpoint_user_id": snapshot.get("summary_checkpoint_user_id"),
            "updated_at_at_snapshot": snapshot.get("updated_at"),
        },
    }


async def rollback(session_id, snapshot_id, expected_current_state_token,
                   confirmation, dry_run=False, reason="", operator_name=""):
    preview = await rollback_preview(session_id, snapshot_id)
    if dry_run:
        return preview
    if confirmation != CONFIRM_ROLLBACK:
        raise HTTPException(400, "rollback_confirmation_required")
    if expected_current_state_token != preview["expected_current_state_token"]:
        raise HTTPException(409, "state_changed_refresh_rollback_preview")
    pool = await get_pool()
    async with pool.acquire() as conn:
        async with conn.transaction():
            state = await conn.fetchrow(
                "SELECT summary,a_start_round,summary_checkpoint_user_id,updated_at "
                "FROM session_cache_state WHERE session_id=$1 FOR UPDATE", session_id)
            if not state or _state_token(session_id, state) != expected_current_state_token:
                raise HTTPException(409, "state_changed_refresh_rollback_preview")
            target = preview["target"]
            safety_snapshot = json.dumps({
                "format": "summary_repair_snapshot_v1",
                "reason": "before_boundary_rollback",
                "requested_reason": str(reason or ""),
                "operator": str(operator_name or ""),
                "saved_at": dt.datetime.now(dt.timezone.utc).isoformat(),
                "summary_parts": _parts(state["summary"]),
                "summary_hash": hashlib.sha256(str(state["summary"] or "").encode()).hexdigest(),
                "a_start_round": int(state["a_start_round"] or 0),
                "summary_checkpoint_user_id": state["summary_checkpoint_user_id"],
                "updated_at": state["updated_at"].isoformat() if state["updated_at"] else None,
                "rollback_source_snapshot_id": snapshot_id,
            }, ensure_ascii=False)
            safety = await conn.fetchrow(
                "INSERT INTO historical_summaries(session_id,period_label,content,source) "
                "VALUES($1,$2,$3,'repair_snapshot') RETURNING id",
                session_id, "摘要边界回滚前自动快照", safety_snapshot)
            await conn.execute(
                "UPDATE session_cache_state SET summary=$2,a_start_round=$3,"
                "summary_checkpoint_user_id=$4,updated_at=NOW() WHERE session_id=$1",
                session_id, json.dumps(target["summary_parts"], ensure_ascii=False),
                target["a_start_round"], target["summary_checkpoint_user_id"])
    return {"status": "rolled_back", "session_id": session_id,
            "snapshot_id": snapshot_id, "safety_snapshot_id": safety["id"],
            "summary_hash": target["summary_hash"],
            "a_start_round": target["a_start_round"],
            "summary_checkpoint_user_id": target["summary_checkpoint_user_id"]}
