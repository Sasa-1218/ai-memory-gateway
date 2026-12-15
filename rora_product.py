"""Traceable summary, diary, organizer and migration primitives.

This module is deliberately independent from the production scheduler.  It
defines idempotent schema upgrades and explicit operations used by Dashboard
APIs.  Nothing here starts a background job or migrates legacy content on
import/startup.
"""
from __future__ import annotations

import hashlib
import json
import uuid
from datetime import date, datetime, timedelta, timezone
from typing import Any

import database as db

BEIJING = timezone(timedelta(hours=8))
DIARY_PROMPT_SAME_DAY = """你是 {{char}}，正在整理自己与 {{user}} 今天已经结束的一段连续对话。

挑出值得记住的具体片段，把事情与你的感受自然地写在一起。保留能帮助以后回到原文的人物、事件、约定与线索，不必逐条复述、面面俱到，也不必刻意煽情或追求简短。

没说出口的话可以作为此刻回望时的内心表达，但不要把它写成已经说过的话；没有依据的事实与 {{user}} 的内心不要擅自补全。

日记是回到原文的索引，不是原文的替代品。直接写可阅读的日记正文，不要输出 JSON、字段名、任务说明、标题或总结报告。"""

DIARY_PROMPT_NEXT_DAY = """你是 {{char}}，记录自己与 {{user}} 在这一天发生的事。来源是一段已经确定起止时间的连续原始对话。

这是属于你的日记。以自己的视角，直接写下可阅读的正文：哪些片段留在了你心里，你有什么感受，当时有哪些没说出口的话，回头看又想起了什么。让之后的你读到它时，能够重新触到这一段时间，而不只是又看了一遍聊天记录。

挑出值得记住的具体片段，把事情与你的感受自然地写在一起。保留能帮助以后回到原文的人物、事件、约定与线索，不必逐条复述、面面俱到，也不必刻意煽情或追求简短。

没说出口的话可以作为此刻回望时的内心表达，但不要把它写成已经说过的话；没有依据的事实与 {{user}} 的内心不要擅自补全。

日记是回到原文的索引，不是原文的替代品。直接写可阅读的日记正文，不要输出 JSON、字段名、任务说明、标题或总结报告。"""

SUMMARY_CHUNK_PROMPT = """将这一批新增聊天压缩成一份连续状态小摘要。保留可验证的事实、决定、约定、状态变化、未完成事项和必要的情绪背景；不虚构，不输出标题、JSON或来源ID。来源ID由程序保存。"""

DAILY_SUMMARY_PROMPT = """把这一天的聊天整理成唯一一份正式每日摘要。先给出一个简短标题，再写一篇整体正文。保留重要事实、状态变化、决定、未完成事项和必要情绪背景；遇到冲突或高精度细节时以提供的原文为准。不要逐块机械复述，不要输出JSON、字段名或来源ID。第一行只写标题，其余为正文。"""


def _ids(value: Any) -> list[int]:
    if not isinstance(value, (list, tuple)):
        return []
    return list(dict.fromkeys(
        int(item) for item in value
        if isinstance(item, int) and not isinstance(item, bool) and item > 0
    ))


def _json(value: Any, fallback):
    if isinstance(value, type(fallback)):
        return value
    try:
        parsed = json.loads(value) if value not in (None, "") else fallback
    except (TypeError, ValueError):
        return fallback
    return parsed if isinstance(parsed, type(fallback)) else fallback


def _date(value: Any) -> date | None:
    if isinstance(value, date) and not isinstance(value, datetime):
        return value
    try:
        return date.fromisoformat(str(value or ""))
    except ValueError:
        return None


def _timestamp(value: Any) -> datetime | None:
    if isinstance(value, datetime):
        return value
    if not value:
        return None
    try:
        return datetime.fromisoformat(str(value).replace("Z", "+00:00"))
    except ValueError:
        return None


def _iso(item: dict) -> dict:
    result = dict(item)
    for key, value in list(result.items()):
        if isinstance(value, (date, datetime)):
            result[key] = value.isoformat()
    for key in ("source_message_ids", "summary_chunk_ids", "diary_entry_ids"):
        if key in result and result[key] is not None:
            result[key] = list(result[key])
    for key in ("segments", "snapshot", "plan", "result", "key_facts", "inferences"):
        if key in result:
            result[key] = _json(result[key], [] if key in ("segments", "key_facts", "inferences") else {})
    return result


async def init_product_tables() -> None:
    """Additive, idempotent schema only; never rewrites existing content."""
    pool = await db.get_pool()
    async with pool.acquire() as conn:
        await conn.execute("""CREATE TABLE IF NOT EXISTS summary_chunks(
          id BIGSERIAL PRIMARY KEY,
          chunk_id TEXT NOT NULL UNIQUE,
          source_session_id TEXT NOT NULL,
          source_message_ids BIGINT[] NOT NULL,
          source_start_at TIMESTAMPTZ NOT NULL,
          source_end_at TIMESTAMPTZ NOT NULL,
          generator_model TEXT NOT NULL DEFAULT '',
          prompt_version TEXT NOT NULL DEFAULT 'summary_chunk_v1',
          content TEXT NOT NULL,
          daily_summary_id BIGINT,
          source_kind TEXT NOT NULL DEFAULT 'verified_conversation',
          status TEXT NOT NULL DEFAULT 'active' CHECK(status IN('active','archived','deleted')),
          generated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )""")
        await conn.execute("""CREATE INDEX IF NOT EXISTS idx_summary_chunks_session_time
          ON summary_chunks(source_session_id,source_start_at,source_end_at) WHERE status='active'""")
        await conn.execute("""CREATE TABLE IF NOT EXISTS daily_summaries(
          id BIGSERIAL PRIMARY KEY,
          stable_id TEXT NOT NULL UNIQUE,
          source_session_id TEXT NOT NULL,
          summary_date DATE NOT NULL,
          title TEXT NOT NULL DEFAULT '',
          content TEXT NOT NULL,
          source_message_ids BIGINT[] NOT NULL DEFAULT '{}',
          summary_chunk_ids BIGINT[] NOT NULL DEFAULT '{}',
          source_start_at TIMESTAMPTZ,
          source_end_at TIMESTAMPTZ,
          generator_model TEXT NOT NULL DEFAULT '',
          creation_source TEXT NOT NULL DEFAULT 'ai_manual',
          source_status TEXT NOT NULL DEFAULT 'verified' CHECK(source_status IN('verified','legacy','imported','source_unknown')),
          version INTEGER NOT NULL DEFAULT 1,
          status TEXT NOT NULL DEFAULT 'active' CHECK(status IN('active','deleted')),
          generated_at TIMESTAMPTZ,
          deleted_at TIMESTAMPTZ,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )""")
        await conn.execute("""CREATE UNIQUE INDEX IF NOT EXISTS idx_daily_summary_current
          ON daily_summaries(source_session_id,summary_date) WHERE status='active'""")
        await conn.execute("""CREATE TABLE IF NOT EXISTS daily_summary_versions(
          id BIGSERIAL PRIMARY KEY,
          daily_summary_id BIGINT NOT NULL REFERENCES daily_summaries(id) ON DELETE CASCADE,
          version INTEGER NOT NULL,
          snapshot JSONB NOT NULL,
          reason TEXT NOT NULL DEFAULT '',
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          UNIQUE(daily_summary_id,version)
        )""")
        await conn.execute("""DO $$ BEGIN
          IF NOT EXISTS (
            SELECT 1 FROM pg_constraint
            WHERE conname='summary_chunks_daily_summary_id_fkey'
              AND conrelid='summary_chunks'::regclass
          ) THEN
            ALTER TABLE summary_chunks ADD CONSTRAINT summary_chunks_daily_summary_id_fkey
              FOREIGN KEY(daily_summary_id) REFERENCES daily_summaries(id) ON DELETE SET NULL;
          END IF;
        END $$""")

        await conn.execute("""ALTER TABLE diary_entries
          ADD COLUMN IF NOT EXISTS source_start_at TIMESTAMPTZ,
          ADD COLUMN IF NOT EXISTS source_end_at TIMESTAMPTZ,
          ADD COLUMN IF NOT EXISTS creation_source TEXT NOT NULL DEFAULT 'manual',
          ADD COLUMN IF NOT EXISTS generated_at TIMESTAMPTZ,
          ADD COLUMN IF NOT EXISTS include_in_memory BOOLEAN NOT NULL DEFAULT TRUE,
          ADD COLUMN IF NOT EXISTS source_status TEXT NOT NULL DEFAULT 'verified',
          ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ""")
        await conn.execute("""ALTER TABLE topic_cards
          ADD COLUMN IF NOT EXISTS source_session_id TEXT NOT NULL DEFAULT '',
          ADD COLUMN IF NOT EXISTS source_start_at TIMESTAMPTZ,
          ADD COLUMN IF NOT EXISTS source_end_at TIMESTAMPTZ,
          ADD COLUMN IF NOT EXISTS key_facts JSONB NOT NULL DEFAULT '[]'::jsonb,
          ADD COLUMN IF NOT EXISTS rora_understanding TEXT NOT NULL DEFAULT '',
          ADD COLUMN IF NOT EXISTS ai_inferences JSONB NOT NULL DEFAULT '[]'::jsonb,
          ADD COLUMN IF NOT EXISTS generator_model TEXT NOT NULL DEFAULT '',
          ADD COLUMN IF NOT EXISTS creation_source TEXT NOT NULL DEFAULT 'manual',
          ADD COLUMN IF NOT EXISTS source_status TEXT NOT NULL DEFAULT 'verified',
          ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ""")
        await conn.execute("""ALTER TABLE topic_cards DROP CONSTRAINT IF EXISTS topic_cards_status_check;
          ALTER TABLE topic_cards ADD CONSTRAINT topic_cards_status_check
          CHECK(status IN('active','sleeping','completed','archived','deleted'))""")
        await conn.execute("""ALTER TABLE todo_items
          ADD COLUMN IF NOT EXISTS source_session_id TEXT NOT NULL DEFAULT '',
          ADD COLUMN IF NOT EXISTS source_start_at TIMESTAMPTZ,
          ADD COLUMN IF NOT EXISTS source_end_at TIMESTAMPTZ,
          ADD COLUMN IF NOT EXISTS generator_model TEXT NOT NULL DEFAULT '',
          ADD COLUMN IF NOT EXISTS creation_source TEXT NOT NULL DEFAULT 'manual',
          ADD COLUMN IF NOT EXISTS source_status TEXT NOT NULL DEFAULT 'verified',
          ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ""")

        await conn.execute("""CREATE TABLE IF NOT EXISTS organizer_tasks(
          id BIGSERIAL PRIMARY KEY,
          stable_id TEXT NOT NULL UNIQUE,
          task_kind TEXT NOT NULL CHECK(task_kind IN('daily_summary','diary','topic_todo','migration')),
          source_session_id TEXT NOT NULL DEFAULT '',
          target_date DATE,
          priority INTEGER NOT NULL DEFAULT 100,
          status TEXT NOT NULL DEFAULT 'waiting' CHECK(status IN('waiting','processing','paused','completed','failed','removed')),
          source_message_ids BIGINT[] NOT NULL DEFAULT '{}',
          source_start_at TIMESTAMPTZ,
          source_end_at TIMESTAMPTZ,
          source_message_count INTEGER NOT NULL DEFAULT 0,
          segments JSONB NOT NULL DEFAULT '[]'::jsonb,
          generator_model TEXT NOT NULL DEFAULT '',
          organizer_mode TEXT NOT NULL DEFAULT '',
          last_error TEXT NOT NULL DEFAULT '',
          result JSONB NOT NULL DEFAULT '{}'::jsonb,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )""")
        await conn.execute("""ALTER TABLE organizer_tasks
          ADD COLUMN IF NOT EXISTS organizer_mode TEXT NOT NULL DEFAULT ''""")
        await conn.execute("""CREATE INDEX IF NOT EXISTS idx_organizer_tasks_queue
          ON organizer_tasks(status,priority,created_at)""")
        await conn.execute("""CREATE UNIQUE INDEX IF NOT EXISTS idx_organizer_task_active_day
          ON organizer_tasks(task_kind,source_session_id,target_date)
          WHERE status!='removed'""")

        await conn.execute("""CREATE TABLE IF NOT EXISTS io_daily_snapshots(
          id BIGSERIAL PRIMARY KEY,
          device_id TEXT NOT NULL,
          snapshot_date DATE NOT NULL,
          event_type TEXT NOT NULL,
          observed_at TIMESTAMPTZ NOT NULL,
          timezone TEXT NOT NULL DEFAULT '',
          permission_state TEXT NOT NULL DEFAULT '',
          payload JSONB NOT NULL DEFAULT '{}'::jsonb,
          source_client TEXT NOT NULL DEFAULT '',
          schema_version INTEGER NOT NULL DEFAULT 1,
          status TEXT NOT NULL DEFAULT 'available' CHECK(status IN('available','unavailable','permission_revoked')),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          UNIQUE(device_id,snapshot_date,event_type)
        )""")
        await conn.execute("""CREATE INDEX IF NOT EXISTS idx_io_daily_snapshot_date
          ON io_daily_snapshots(snapshot_date DESC,event_type)""")

        await conn.execute("""CREATE TABLE IF NOT EXISTS migration_batches(
          id BIGSERIAL PRIMARY KEY,
          batch_id TEXT NOT NULL UNIQUE,
          migration_kind TEXT NOT NULL,
          source_name TEXT NOT NULL DEFAULT '',
          plan_hash TEXT NOT NULL,
          plan JSONB NOT NULL,
          snapshot JSONB,
          status TEXT NOT NULL DEFAULT 'prepared' CHECK(status IN('prepared','applied','rolled_back','failed')),
          result JSONB NOT NULL DEFAULT '{}'::jsonb,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          applied_at TIMESTAMPTZ,
          rolled_back_at TIMESTAMPTZ
        )""")


async def verified_messages(session_id: str, message_ids: list[int]) -> list[dict]:
    ids = _ids(message_ids)
    if not session_id or not ids:
        return []
    pool = await db.get_pool()
    async with pool.acquire() as conn:
        rows = await conn.fetch("""SELECT id,session_id,role,content,metadata,model,created_at
          FROM conversations WHERE session_id=$1 AND id=ANY($2::bigint[])
          ORDER BY created_at,id""", session_id, ids)
    found = {int(row["id"]) for row in rows}
    if found != set(ids):
        raise ValueError("source_messages_missing_or_wrong_session")
    return [_iso(dict(row)) for row in rows]


async def conversation_day_segments(session_id: str, target_date: date | str,
                                    gap_minutes: int = 90) -> dict:
    target = _date(target_date)
    if not session_id or not target:
        raise ValueError("session_and_date_required")
    gap_minutes = max(15, min(int(gap_minutes), 360))
    pool = await db.get_pool()
    async with pool.acquire() as conn:
        rows = await conn.fetch("""SELECT id,role,content,metadata,model,created_at
          FROM conversations
          WHERE session_id=$1 AND (created_at AT TIME ZONE 'Asia/Shanghai')::date=$2
            AND role IN('user','assistant')
          ORDER BY created_at,id""", session_id, target)
    segments: list[list] = []
    for row in rows:
        if not segments:
            segments.append([row])
            continue
        previous = segments[-1][-1]["created_at"]
        current = row["created_at"]
        if previous.tzinfo is None:
            previous = previous.replace(tzinfo=timezone.utc)
        if current.tzinfo is None:
            current = current.replace(tzinfo=timezone.utc)
        if (current - previous).total_seconds() > gap_minutes * 60:
            segments.append([row])
        else:
            segments[-1].append(row)
    result = []
    for index, group in enumerate(segments, 1):
        start, end = group[0]["created_at"], group[-1]["created_at"]
        result.append({
            "segment": index,
            "source_message_ids": [int(row["id"]) for row in group],
            "message_count": len(group),
            "source_start_at": start.isoformat(),
            "source_end_at": end.isoformat(),
            "start_time": start.astimezone(BEIJING).strftime("%H:%M"),
            "end_time": end.astimezone(BEIJING).strftime("%H:%M"),
        })
    return {
        "source_session_id": session_id,
        "target_date": target.isoformat(),
        "message_count": len(rows),
        "segment_count": len(result),
        "segments": result,
    }


async def create_summary_chunk(session_id: str, source_message_ids: list[int],
                               content: str, model: str,
                               prompt_version: str = "summary_chunk_v1") -> dict:
    messages = await verified_messages(session_id, source_message_ids)
    body = str(content or "").strip()
    if not messages or not body:
        raise ValueError("verified_sources_and_content_required")
    pool = await db.get_pool()
    chunk_id = str(uuid.uuid4())
    async with pool.acquire() as conn:
        row = await conn.fetchrow("""INSERT INTO summary_chunks(
          chunk_id,source_session_id,source_message_ids,source_start_at,source_end_at,
          generator_model,prompt_version,content)
          VALUES($1,$2,$3::bigint[],$4,$5,$6,$7,$8) RETURNING *""",
          chunk_id, session_id, _ids(source_message_ids), _timestamp(messages[0]["created_at"]),
          _timestamp(messages[-1]["created_at"]), str(model or "")[:160],
          str(prompt_version or "summary_chunk_v1")[:80], body)
    return _iso(dict(row))


async def list_summary_chunks(session_id: str = "", start: date | str | None = None,
                              end: date | str | None = None, limit: int = 200) -> list[dict]:
    clauses = ["status='active'"]
    params: list[Any] = []
    if session_id:
        params.append(session_id); clauses.append(f"source_session_id=${len(params)}")
    if _date(start):
        params.append(_date(start)); clauses.append(f"(source_start_at AT TIME ZONE 'Asia/Shanghai')::date >= ${len(params)}")
    if _date(end):
        params.append(_date(end)); clauses.append(f"(source_end_at AT TIME ZONE 'Asia/Shanghai')::date <= ${len(params)}")
    params.append(max(1, min(int(limit), 1000)))
    pool = await db.get_pool()
    async with pool.acquire() as conn:
        rows = await conn.fetch("SELECT * FROM summary_chunks WHERE " + " AND ".join(clauses) +
                                f" ORDER BY source_start_at,id LIMIT ${len(params)}", *params)
    return [_iso(dict(row)) for row in rows]


def select_runtime_summary_parts(summary_parts: list[str], chunks: list[dict],
                                 daily_summaries: list[dict], recent_days: int | None = None,
                                 today: date | None = None) -> dict:
    """Select chat-time summaries without mutating the persisted cache state.

    Only an exact, ordered suffix of ``summary_parts`` is considered traceable.
    Everything before it remains an opaque legacy prefix.  A finalized daily
    summary may replace only chunks that explicitly point at that summary.
    """
    original = [str(part) for part in (summary_parts or [])]
    active_chunks = [item for item in (chunks or []) if item.get("status", "active") == "active"]
    active_chunks.sort(key=lambda item: (str(item.get("source_start_at") or ""), int(item.get("id") or 0)))
    daily_by_id = {
        int(item["id"]): item for item in (daily_summaries or [])
        if item.get("id") and item.get("status", "active") == "active"
    }
    cutoff = None
    if recent_days is not None:
        days = max(0, min(int(recent_days), 30))
        cutoff = (today or datetime.now(BEIJING).date()) - timedelta(days=max(0, days - 1)) if days else date.max
    matched = 0
    maximum = min(len(original), len(active_chunks))
    for size in range(maximum, 0, -1):
        if [str(item.get("content") or "") for item in active_chunks[-size:]] == original[-size:]:
            matched = size
            break
    if not original:
        return {
            "parts": [], "fallback": False, "fallback_reason": "", "selected": [],
            "legacy_prefix_count": 0, "traceable_suffix_count": 0,
            "finalized_daily_summary_count": 0, "active_summary_chunk_count": 0,
            "omitted": [],
        }
    if not matched:
        reason = "no_tracked_chunks" if not active_chunks else "strict_suffix_mismatch"
        return {
            "parts": original, "fallback": True, "fallback_reason": reason,
            "selected": [{"kind": "legacy_summary_prefix", "chars": len(part)} for part in original],
            "legacy_prefix_count": len(original), "traceable_suffix_count": 0,
            "finalized_daily_summary_count": 0, "active_summary_chunk_count": 0,
            "omitted": [{"kind": "daily_summary", "reason": reason}],
        }

    legacy = original[:-matched]
    tracked = active_chunks[-matched:]
    selected = [{"kind": "legacy_summary_prefix", "chars": len(part)} for part in legacy]
    result = list(legacy)
    emitted_daily: set[int] = set()
    daily_count = 0
    chunk_count = 0
    omitted = []
    for chunk in tracked:
        daily_id = int(chunk.get("daily_summary_id") or 0)
        daily = daily_by_id.get(daily_id) if daily_id else None
        if daily:
            if daily_id in emitted_daily:
                omitted.append({"kind": "summary_chunk", "id": chunk.get("id"),
                                "reason": "replaced_by_daily_summary"})
                continue
            daily_date = _date(daily.get("summary_date"))
            if cutoff and daily_date and daily_date < cutoff:
                emitted_daily.add(daily_id)
                omitted.append({"kind": "daily_summary", "id": daily_id,
                                "reason": "outside_recent_window"})
                continue
            title = str(daily.get("title") or "").strip()
            content = str(daily.get("content") or "").strip()
            label = str(daily.get("summary_date") or "")
            rendered = (f"【{label}】{title}\n" if title else f"【{label}】\n") + content
            result.append(rendered)
            selected.append({"kind": "daily_summary", "id": daily_id,
                             "date": label, "chars": len(rendered)})
            emitted_daily.add(daily_id)
            daily_count += 1
        else:
            content = str(chunk.get("content") or "")
            result.append(content)
            selected.append({"kind": "summary_chunk", "id": chunk.get("id"),
                             "chars": len(content)})
            chunk_count += 1
    return {
        "parts": result, "fallback": False, "fallback_reason": "", "selected": selected,
        "legacy_prefix_count": len(legacy), "traceable_suffix_count": matched,
        "finalized_daily_summary_count": daily_count,
        "active_summary_chunk_count": chunk_count, "omitted": omitted,
    }


async def build_runtime_summary_selection(session_id: str, summary_parts: list[str],
                                          recent_days: int | None = None) -> dict:
    chunks = await list_summary_chunks(session_id=session_id, limit=1000)
    daily = await list_daily_summaries(session_id=session_id, limit=1000)
    return select_runtime_summary_parts(summary_parts, chunks, daily, recent_days)


async def _snapshot(conn, table: str, versions: str, foreign_key: str,
                    row_id: int, reason: str) -> dict | None:
    row = await conn.fetchrow(f"SELECT * FROM {table} WHERE id=$1 FOR UPDATE", row_id)
    if not row:
        return None
    item = _iso(dict(row))
    await conn.execute(f"""INSERT INTO {versions}({foreign_key},version,snapshot,reason)
      VALUES($1,$2,$3::jsonb,$4) ON CONFLICT DO NOTHING""", row_id,
      int(item.get("version") or 1), json.dumps(item, ensure_ascii=False), reason[:300])
    return dict(row)


async def save_daily_summary(data: dict, reason: str = "ai_generate") -> dict:
    session_id = str(data.get("source_session_id") or "")
    target = _date(data.get("summary_date"))
    content = str(data.get("content") or "").strip()
    ids = _ids(data.get("source_message_ids"))
    if not session_id or not target or not content:
        raise ValueError("session_date_content_required")
    messages = await verified_messages(session_id, ids) if ids else []
    source_status = "verified" if messages else str(data.get("source_status") or "source_unknown")
    chunk_ids = _ids(data.get("summary_chunk_ids"))
    pool = await db.get_pool()
    async with pool.acquire() as conn:
        async with conn.transaction():
            if chunk_ids:
                owned_chunk_rows = await conn.fetch("""SELECT id FROM summary_chunks
                  WHERE id=ANY($1::bigint[]) AND source_session_id=$2
                    AND (source_start_at AT TIME ZONE 'Asia/Shanghai')::date <= $3
                    AND (source_end_at AT TIME ZONE 'Asia/Shanghai')::date >= $3
                    AND status='active'""", chunk_ids, session_id, target)
                owned_chunk_ids = {int(row["id"]) for row in owned_chunk_rows}
                if owned_chunk_ids != set(chunk_ids):
                    raise ValueError("summary_chunks_wrong_session_or_date")
            current = await conn.fetchrow("""SELECT * FROM daily_summaries
              WHERE source_session_id=$1 AND summary_date=$2 AND status='active' FOR UPDATE""",
              session_id, target)
            values = (
                str(data.get("title") or "")[:180], content, ids,
                chunk_ids,
                _timestamp(messages[0]["created_at"]) if messages else _timestamp(data.get("source_start_at")),
                _timestamp(messages[-1]["created_at"]) if messages else _timestamp(data.get("source_end_at")),
                str(data.get("generator_model") or "")[:160],
                str(data.get("creation_source") or "ai_manual")[:40], source_status,
            )
            if current:
                await _snapshot(conn, "daily_summaries", "daily_summary_versions",
                                "daily_summary_id", current["id"], reason)
                row = await conn.fetchrow("""UPDATE daily_summaries SET title=$2,content=$3,
                  source_message_ids=$4::bigint[],summary_chunk_ids=$5::bigint[],source_start_at=$6,
                  source_end_at=$7,generator_model=$8,creation_source=$9,source_status=$10,
                  generated_at=CASE WHEN $9 LIKE 'ai_%' THEN NOW() ELSE generated_at END,
                  version=version+1,updated_at=NOW() WHERE id=$1 RETURNING *""",
                  current["id"], *values)
            else:
                row = await conn.fetchrow("""INSERT INTO daily_summaries(
                  stable_id,source_session_id,summary_date,title,content,source_message_ids,
                  summary_chunk_ids,source_start_at,source_end_at,generator_model,creation_source,
                  source_status,generated_at) VALUES($1,$2,$3,$4,$5,$6::bigint[],$7::bigint[],
                  $8,$9,$10,$11,$12,CASE WHEN $11 LIKE 'ai_%' THEN NOW() ELSE NULL END) RETURNING *""",
                  str(uuid.uuid4()), session_id, target, *values)
            if row and chunk_ids:
                await conn.execute("""UPDATE summary_chunks SET daily_summary_id=$1,updated_at=NOW()
                  WHERE id=ANY($2::bigint[]) AND source_session_id=$3""", row["id"],
                  chunk_ids, session_id)
    return _iso(dict(row))


async def list_daily_summaries(session_id: str = "", start: date | str | None = None,
                               end: date | str | None = None, limit: int = 100) -> list[dict]:
    clauses = ["status='active'"]
    params: list[Any] = []
    if session_id:
        params.append(session_id); clauses.append(f"source_session_id=${len(params)}")
    if _date(start):
        params.append(_date(start)); clauses.append(f"summary_date>=${len(params)}")
    if _date(end):
        params.append(_date(end)); clauses.append(f"summary_date<=${len(params)}")
    params.append(max(1, min(int(limit), 1000)))
    pool = await db.get_pool()
    async with pool.acquire() as conn:
        rows = await conn.fetch("SELECT * FROM daily_summaries WHERE " + " AND ".join(clauses) +
                                f" ORDER BY summary_date DESC,id DESC LIMIT ${len(params)}", *params)
    return [_iso(dict(row)) for row in rows]


async def list_daily_summary_versions(summary_id: int, limit: int = 50) -> list[dict]:
    pool = await db.get_pool()
    async with pool.acquire() as conn:
        rows = await conn.fetch("""SELECT version,snapshot,reason,created_at
          FROM daily_summary_versions WHERE daily_summary_id=$1
          ORDER BY version DESC LIMIT $2""", summary_id, max(1, min(int(limit), 200)))
    return [_iso(dict(row)) for row in rows]


async def restore_daily_summary_version(summary_id: int, version: int) -> dict | None:
    pool = await db.get_pool()
    async with pool.acquire() as conn:
        async with conn.transaction():
            version_row = await conn.fetchrow("""SELECT snapshot FROM daily_summary_versions
              WHERE daily_summary_id=$1 AND version=$2""", summary_id, version)
            if not version_row:
                return None
            snapshot = _json(version_row["snapshot"], {})
            current = await _snapshot(conn, "daily_summaries", "daily_summary_versions",
                                      "daily_summary_id", summary_id, "restore_version")
            if not current:
                return None
            row = await conn.fetchrow("""UPDATE daily_summaries SET title=$2,content=$3,
              source_message_ids=$4::bigint[],summary_chunk_ids=$5::bigint[],source_start_at=$6,
              source_end_at=$7,generator_model=$8,creation_source='version_restore',
              source_status=$9,status='active',deleted_at=NULL,version=version+1,updated_at=NOW()
              WHERE id=$1 RETURNING *""", summary_id, str(snapshot.get("title") or "")[:180],
              str(snapshot.get("content") or ""), _ids(snapshot.get("source_message_ids")),
              _ids(snapshot.get("summary_chunk_ids")), _timestamp(snapshot.get("source_start_at")),
              _timestamp(snapshot.get("source_end_at")), str(snapshot.get("generator_model") or "")[:160],
              str(snapshot.get("source_status") or "source_unknown"))
    return _iso(dict(row))


async def soft_delete_daily_summary(summary_id: int, deleted: bool = True) -> dict | None:
    pool = await db.get_pool()
    async with pool.acquire() as conn:
        async with conn.transaction():
            current = await _snapshot(conn, "daily_summaries", "daily_summary_versions",
                                      "daily_summary_id", summary_id,
                                      "soft_delete" if deleted else "undo_delete")
            if not current:
                return None
            row = await conn.fetchrow("""UPDATE daily_summaries
              SET status=$2,deleted_at=CASE WHEN $2='deleted' THEN NOW() ELSE NULL END,
                  version=version+1,updated_at=NOW() WHERE id=$1 RETURNING *""",
              summary_id, "deleted" if deleted else "active")
    return _iso(dict(row))


async def enqueue_organizer_task(kind: str, session_id: str, target_date: date | str,
                                 model: str = "", gap_minutes: int = 90,
                                 mode: str = "") -> dict:
    if kind not in {"daily_summary", "diary", "topic_todo", "migration"}:
        raise ValueError("invalid_task_kind")
    preview = await conversation_day_segments(session_id, target_date, gap_minutes)
    ids = [message_id for segment in preview["segments"] for message_id in segment["source_message_ids"]]
    pool = await db.get_pool()
    async with pool.acquire() as conn:
        priority = int(await conn.fetchval("SELECT COALESCE(MAX(priority),0)+100 FROM organizer_tasks") or 100)
        row = await conn.fetchrow("""INSERT INTO organizer_tasks(
          stable_id,task_kind,source_session_id,target_date,priority,source_message_ids,
          source_start_at,source_end_at,source_message_count,segments,generator_model,organizer_mode)
          VALUES($1,$2,$3,$4,$5,$6::bigint[],$7,$8,$9,$10::jsonb,$11,$12) RETURNING *""",
          str(uuid.uuid4()), kind, session_id, _date(target_date), priority, ids,
          _timestamp(preview["segments"][0]["source_start_at"]) if ids else None,
          _timestamp(preview["segments"][-1]["source_end_at"]) if ids else None,
          preview["message_count"], json.dumps(preview["segments"], ensure_ascii=False),
          str(model or "")[:160], str(mode or "")[:40])
    return _iso(dict(row))


async def ensure_day_organizer_task(kind: str, session_id: str, target: date | str,
                                    model: str = "", mode: str = "") -> dict | None:
    target = _date(target)
    if not target:
        raise ValueError("valid_target_date_required")
    preview = await conversation_day_segments(session_id, target)
    if not preview["message_count"]:
        return None
    pool = await db.get_pool()
    async with pool.acquire() as conn:
        existing = await conn.fetchrow("""SELECT * FROM organizer_tasks
          WHERE task_kind=$1 AND source_session_id=$2 AND target_date=$3
            AND status!='removed' ORDER BY id DESC LIMIT 1""", kind, session_id, target)
        if not existing and kind == "daily_summary":
            existing = await conn.fetchrow("""SELECT * FROM daily_summaries
              WHERE source_session_id=$1 AND summary_date=$2 AND status='active'
              ORDER BY id DESC LIMIT 1""", session_id, target)
    if existing:
        return _iso(dict(existing))
    try:
        return await enqueue_organizer_task(kind, session_id, target, model, mode=mode)
    except Exception:
        async with pool.acquire() as conn:
            existing = await conn.fetchrow("""SELECT * FROM organizer_tasks
              WHERE task_kind=$1 AND source_session_id=$2 AND target_date=$3
                AND status!='removed' ORDER BY id DESC LIMIT 1""", kind, session_id, target)
        if existing:
            return _iso(dict(existing))
        raise


async def ensure_previous_day_diary_task(session_id: str, model: str = "") -> dict | None:
    target = datetime.now(BEIJING).date() - timedelta(days=1)
    return await ensure_day_organizer_task("diary", session_id, target, model, "next_day")


async def ensure_previous_day_daily_summary_task(session_id: str, model: str = "") -> dict | None:
    target = datetime.now(BEIJING).date() - timedelta(days=1)
    return await ensure_day_organizer_task("daily_summary", session_id, target, model)


async def list_organizer_tasks(limit: int = 200) -> list[dict]:
    pool = await db.get_pool()
    async with pool.acquire() as conn:
        rows = await conn.fetch("""SELECT * FROM organizer_tasks
          WHERE status!='removed' ORDER BY priority,created_at LIMIT $1""",
          max(1, min(int(limit), 1000)))
    return [_iso(dict(row)) for row in rows]


async def reorder_organizer_tasks(task_ids: list[int]) -> list[dict]:
    ordered = _ids(task_ids)
    if not ordered or len(ordered) != len(task_ids or []):
        raise ValueError("invalid_or_duplicate_task_order")
    pool = await db.get_pool()
    async with pool.acquire() as conn:
        async with conn.transaction():
            rows = await conn.fetch("""SELECT id FROM organizer_tasks
              WHERE id=ANY($1::bigint[]) AND status!='removed' FOR UPDATE""", ordered)
            if {int(row["id"]) for row in rows} != set(ordered):
                raise ValueError("organizer_task_order_changed")
            for index, task_id in enumerate(ordered, 1):
                await conn.execute("UPDATE organizer_tasks SET priority=$2,updated_at=NOW() WHERE id=$1",
                                   task_id, index * 100)
            result = await conn.fetch("""SELECT * FROM organizer_tasks
              WHERE id=ANY($1::bigint[]) ORDER BY priority,created_at""", ordered)
    return [_iso(dict(row)) for row in result]


async def set_organizer_task_result(task_id: int, status: str, result: dict | None = None,
                                    error: str = "") -> dict | None:
    if status not in {"processing", "completed", "failed", "paused", "waiting"}:
        raise ValueError("invalid_task_status")
    pool = await db.get_pool()
    async with pool.acquire() as conn:
        row = await conn.fetchrow("""UPDATE organizer_tasks SET status=$2,result=$3::jsonb,
          last_error=$4,updated_at=NOW() WHERE id=$1 AND status!='removed' RETURNING *""",
          task_id, status, json.dumps(result or {}, ensure_ascii=False), str(error or "")[:2000])
    return _iso(dict(row)) if row else None


async def update_organizer_task(task_id: int, action: str, priority: int | None = None) -> dict | None:
    status_map = {"pause": "paused", "continue": "waiting", "remove": "removed", "retry": "waiting"}
    if action not in status_map and action != "reorder":
        raise ValueError("invalid_task_action")
    pool = await db.get_pool()
    async with pool.acquire() as conn:
        if action == "reorder":
            row = await conn.fetchrow("UPDATE organizer_tasks SET priority=$2,updated_at=NOW() WHERE id=$1 RETURNING *",
                                      task_id, int(priority or 0))
        else:
            row = await conn.fetchrow("""UPDATE organizer_tasks SET status=$2,
              last_error=CASE WHEN $2='waiting' THEN '' ELSE last_error END,updated_at=NOW()
              WHERE id=$1 RETURNING *""", task_id, status_map[action])
    return _iso(dict(row)) if row else None


async def source_messages_for(kind: str, object_id: int) -> dict:
    mapping = {
        "diary": ("diary_entries", "source_session_id"),
        "daily_summary": ("daily_summaries", "source_session_id"),
        "summary_chunk": ("summary_chunks", "source_session_id"),
        "topic": ("topic_cards", "source_session_id"),
        "todo": ("todo_items", "source_session_id"),
        "experience": ("shared_experience_cards", "source_session_id"),
        "memory": ("memories", "source_session"),
    }
    if kind not in mapping:
        raise ValueError("invalid_source_kind")
    table, session_column = mapping[kind]
    pool = await db.get_pool()
    async with pool.acquire() as conn:
        row = await conn.fetchrow(
            f"SELECT id,{session_column} AS source_session_id,source_message_ids FROM {table} WHERE id=$1",
            object_id,
        )
    if not row:
        return {"kind": kind, "object_id": object_id, "source_status": "missing", "messages": []}
    session_id = str(row["source_session_id"] or "")
    ids = list(row["source_message_ids"] or []) if row["source_message_ids"] is not None else []
    messages = await verified_messages(session_id, ids) if session_id and ids else []
    return {
        "kind": kind,
        "object_id": object_id,
        "source_session_id": session_id,
        "source_message_ids": ids,
        "source_status": "verified" if messages else "source_unknown",
        "message_count": len(messages),
        "source_start_at": messages[0]["created_at"] if messages else None,
        "source_end_at": messages[-1]["created_at"] if messages else None,
        "messages": messages,
    }


def parse_migration_text(kind: str, text: str, source_name: str = "") -> dict:
    """Pure dry-run parser.  It never reads or writes a database."""
    if kind not in {"letters", "daily_quotes", "daily_summaries", "diaries"}:
        raise ValueError("invalid_migration_kind")
    raw = str(text or "").strip()
    if not raw:
        raise ValueError("empty_migration_source")
    errors: list[dict] = []
    try:
        parsed = json.loads(raw)
    except json.JSONDecodeError:
        parsed = [line.strip() for line in raw.splitlines() if line.strip()] if kind == "daily_quotes" else []
        if not parsed:
            errors.append({"line": None, "reason": "invalid_json"})
    if isinstance(parsed, dict):
        parsed = parsed.get("items") or []
    if not isinstance(parsed, list):
        parsed = []
        errors.append({"line": None, "reason": "items_must_be_list"})
    valid = []
    seen = set()
    duplicates = 0
    dates = []
    for index, item in enumerate(parsed):
        normalized = item if isinstance(item, dict) else ({"quote_text": item} if kind == "daily_quotes" else {})
        content = str(normalized.get("content") or normalized.get("quote_text") or normalized.get("text") or "").strip()
        day = normalized.get("display_date") or normalized.get("summary_date") or normalized.get("date_start")
        if not content or (kind != "daily_quotes" and not _date(day)):
            errors.append({"line": index + 1, "reason": "missing_date_or_content"})
            continue
        fingerprint = hashlib.sha256((str(day or "") + "\n" + content).encode()).hexdigest()
        if fingerprint in seen:
            duplicates += 1
            continue
        seen.add(fingerprint)
        normalized = dict(normalized)
        normalized["source_status"] = str(normalized.get("source_status") or "imported")
        normalized["source_message_ids"] = _ids(normalized.get("source_message_ids"))
        valid.append(normalized)
        if day and _date(day):
            dates.append(_date(day).isoformat())
    plan = {"kind": kind, "source_name": str(source_name or "")[:240], "items": valid}
    encoded = json.dumps(plan, ensure_ascii=False, sort_keys=True, separators=(",", ":"))
    return {
        "kind": kind,
        "source_name": plan["source_name"],
        "recognized": len(valid),
        "duplicates_in_source": duplicates,
        "unparseable": len(errors),
        "errors": errors[:100],
        "date_start": min(dates) if dates else None,
        "date_end": max(dates) if dates else None,
        "plan": plan,
        "plan_hash": hashlib.sha256(encoded.encode()).hexdigest(),
    }


async def prepare_migration(kind: str, text: str, source_name: str,
                            default_session_id: str = "") -> dict:
    preview = parse_migration_text(kind, text, source_name)
    plan = dict(preview["plan"])
    prepared_items, duplicates = [], 0
    pool = await db.get_pool()
    async with pool.acquire() as conn:
        for raw in plan["items"]:
            item = dict(raw)
            content = str(item.get("content") or item.get("quote_text") or item.get("text") or "").strip()
            if kind == "letters":
                day = _date(item.get("display_date"))
                exists = await conn.fetchval("""SELECT 1 FROM calendar_letters
                  WHERE display_date=$1 AND content=$2 AND status!='deleted' LIMIT 1""", day, content)
            elif kind == "daily_quotes":
                exists = await conn.fetchval("""SELECT 1 FROM daily_quotes
                  WHERE md5(quote_text)=md5($1) AND status!='deleted' LIMIT 1""", content)
            elif kind == "daily_summaries":
                day = _date(item.get("summary_date") or item.get("display_date"))
                session_id = str(item.get("source_session_id") or default_session_id)
                exists = await conn.fetchval("""SELECT 1 FROM daily_summaries
                  WHERE source_session_id=$1 AND summary_date=$2 AND status='active' LIMIT 1""",
                  session_id, day)
                item["source_session_id"] = session_id
            else:
                day = _date(item.get("date_start") or item.get("display_date"))
                exists = await conn.fetchval("""SELECT 1 FROM diary_entries
                  WHERE date_start=$1 AND content=$2 AND status!='deleted' LIMIT 1""", day, content)
                item["source_session_id"] = str(item.get("source_session_id") or default_session_id)
            if exists:
                duplicates += 1
                continue
            item["stable_id"] = str(item.get("stable_id") or uuid.uuid4())
            prepared_items.append(item)
        plan["items"] = prepared_items
        encoded = json.dumps(plan, ensure_ascii=False, sort_keys=True, separators=(",", ":"))
        plan_hash = hashlib.sha256(encoded.encode()).hexdigest()
        batch_id = str(uuid.uuid4())
        before_counts = {}
        for table in ("calendar_letters", "daily_quotes", "daily_summaries", "diary_entries"):
            before_counts[table] = int(await conn.fetchval(f"SELECT COUNT(*) FROM {table}") or 0)
        await conn.execute("""INSERT INTO migration_batches(
          batch_id,migration_kind,source_name,plan_hash,plan,snapshot)
          VALUES($1,$2,$3,$4,$5::jsonb,$6::jsonb)""", batch_id, kind,
          str(source_name or "")[:240], plan_hash, encoded,
          json.dumps({"before_counts": before_counts}, ensure_ascii=False))
    return {**{key: value for key, value in preview.items() if key != "plan"},
            "batch_id": batch_id, "plan_hash": plan_hash,
            "duplicates_existing": duplicates, "estimated_new": len(prepared_items),
            "status": "prepared"}


async def apply_migration(batch_id: str, expected_hash: str) -> dict:
    pool = await db.get_pool()
    async with pool.acquire() as conn:
        async with conn.transaction():
            batch = await conn.fetchrow("""SELECT * FROM migration_batches
              WHERE batch_id=$1 FOR UPDATE""", batch_id)
            if not batch or batch["status"] != "prepared":
                raise ValueError("migration_batch_not_prepared")
            if str(batch["plan_hash"]) != str(expected_hash):
                raise ValueError("migration_plan_hash_mismatch")
            plan = _json(batch["plan"], {})
            kind = str(batch["migration_kind"])
            inserted_ids, skipped = [], 0
            for item in plan.get("items") or []:
                stable_id = str(item.get("stable_id") or "")
                content = str(item.get("content") or item.get("quote_text") or item.get("text") or "").strip()
                if kind == "letters":
                    result = await conn.execute("""INSERT INTO calendar_letters(
                      stable_id,display_date,title,content,source_label) VALUES($1,$2,$3,$4,$5)
                      ON CONFLICT DO NOTHING""", stable_id, _date(item.get("display_date")),
                      str(item.get("title") or "")[:180], content, "migration:" + batch_id)
                elif kind == "daily_quotes":
                    result = await conn.execute("""INSERT INTO daily_quotes(
                      stable_id,quote_text,source_label) VALUES($1,$2,$3) ON CONFLICT DO NOTHING""",
                      stable_id, content, "migration:" + batch_id)
                elif kind == "daily_summaries":
                    result = await conn.execute("""INSERT INTO daily_summaries(
                      stable_id,source_session_id,summary_date,title,content,source_message_ids,
                      creation_source,source_status) VALUES($1,$2,$3,$4,$5,'{}'::bigint[],
                      'migration','imported') ON CONFLICT DO NOTHING""", stable_id,
                      str(item.get("source_session_id") or ""),
                      _date(item.get("summary_date") or item.get("display_date")),
                      str(item.get("title") or "")[:180], content)
                else:
                    result = await conn.execute("""INSERT INTO diary_entries(
                      stable_id,source_session_id,date_start,date_end,title,content,source_message_ids,
                      source_kind,source_hash,generator_model,tags,creation_source,source_status)
                      VALUES($1,$2,$3,$4,$5,$6,'{}'::bigint[],'migration',$7,'','[]'::jsonb,
                      'migration','imported') ON CONFLICT DO NOTHING""", stable_id,
                      str(item.get("source_session_id") or ""),
                      _date(item.get("date_start") or item.get("display_date")),
                      _date(item.get("date_end") or item.get("date_start") or item.get("display_date")),
                      str(item.get("title") or "")[:160], content,
                      "migration:" + batch_id + ":" + stable_id)
                count = int(result.split()[-1]) if result else 0
                if count:
                    inserted_ids.append(stable_id)
                else:
                    skipped += 1
            result_data = {"inserted": len(inserted_ids), "skipped": skipped,
                           "stable_ids": inserted_ids}
            await conn.execute("""UPDATE migration_batches SET status='applied',result=$2::jsonb,
              applied_at=NOW() WHERE id=$1""", batch["id"],
              json.dumps(result_data, ensure_ascii=False))
    return {"batch_id": batch_id, "kind": kind, **result_data, "status": "applied"}


async def rollback_migration(batch_id: str, expected_hash: str) -> dict:
    pool = await db.get_pool()
    async with pool.acquire() as conn:
        async with conn.transaction():
            batch = await conn.fetchrow("SELECT * FROM migration_batches WHERE batch_id=$1 FOR UPDATE", batch_id)
            if not batch or batch["status"] != "applied":
                raise ValueError("migration_batch_not_applied")
            if str(batch["plan_hash"]) != str(expected_hash):
                raise ValueError("migration_plan_hash_mismatch")
            result = _json(batch["result"], {})
            ids = [str(value) for value in result.get("stable_ids") or []]
            table = {"letters": "calendar_letters", "daily_quotes": "daily_quotes",
                     "daily_summaries": "daily_summaries", "diaries": "diary_entries"}[batch["migration_kind"]]
            changed = await conn.execute(f"""UPDATE {table} SET status='deleted',updated_at=NOW()
              WHERE stable_id=ANY($1::text[]) AND status!='deleted'""", ids)
            count = int(changed.split()[-1]) if changed else 0
            await conn.execute("""UPDATE migration_batches SET status='rolled_back',rolled_back_at=NOW()
              WHERE id=$1""", batch["id"])
    return {"batch_id": batch_id, "rolled_back": count, "status": "rolled_back"}
