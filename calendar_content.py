"""Letters and stable daily-quote layers for the shared calendar.

These are deliberately separate from summary date indexes.  The UI may render
them in the same calendar shell, but they never enter continuity context unless
another feature explicitly opts in.
"""
from __future__ import annotations

import hashlib
import json
import random
import uuid
from datetime import date, timedelta

import database as db


def _as_date(value):
    if isinstance(value, date):
        return value
    try:
        return date.fromisoformat(str(value or ""))
    except ValueError:
        return None


def _iso_rows(rows):
    result = []
    for row in rows:
        item = dict(row)
        for key in ("display_date", "starts_on", "ends_on", "created_at", "updated_at"):
            value = item.get(key)
            if value is not None:
                item[key] = value.isoformat()
        result.append(item)
    return result


async def init_calendar_content_tables():
    pool = await db.get_pool()
    async with pool.acquire() as conn:
        await conn.execute("""CREATE TABLE IF NOT EXISTS calendar_letters(
          id BIGSERIAL PRIMARY KEY, stable_id TEXT NOT NULL UNIQUE,
          display_date DATE NOT NULL, title TEXT NOT NULL DEFAULT '', content TEXT NOT NULL,
          source_label TEXT NOT NULL DEFAULT '', version INTEGER NOT NULL DEFAULT 1,
          status TEXT NOT NULL DEFAULT 'active' CHECK(status IN('active','archived','deleted')),
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW())""")
        await conn.execute("""CREATE INDEX IF NOT EXISTS idx_calendar_letters_date
          ON calendar_letters(display_date,id) WHERE status='active'""")
        await conn.execute("""CREATE TABLE IF NOT EXISTS daily_quotes(
          id BIGSERIAL PRIMARY KEY, stable_id TEXT NOT NULL UNIQUE, quote_text TEXT NOT NULL,
          source_label TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'active'
          CHECK(status IN('active','archived','deleted')),
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW())""")
        await conn.execute("""CREATE UNIQUE INDEX IF NOT EXISTS idx_daily_quotes_text
          ON daily_quotes((md5(quote_text))) WHERE status='active'""")
        await conn.execute("""CREATE TABLE IF NOT EXISTS daily_quote_cycles(
          id BIGSERIAL PRIMARY KEY, starts_on DATE NOT NULL UNIQUE, ends_on DATE NOT NULL,
          quote_order BIGINT[] NOT NULL, pool_hash TEXT NOT NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW())""")
        await conn.execute("""CREATE TABLE IF NOT EXISTS daily_quote_assignments(
          display_date DATE PRIMARY KEY, cycle_id BIGINT NOT NULL REFERENCES daily_quote_cycles(id),
          quote_id BIGINT NOT NULL REFERENCES daily_quotes(id), position INTEGER NOT NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW())""")


async def list_letters(start=None, end=None, limit=500):
    start_date, end_date = _as_date(start), _as_date(end)
    clauses = ["status='active'"]
    params = []
    if start_date:
        params.append(start_date)
        clauses.append(f"display_date >= ${len(params)}")
    if end_date:
        params.append(end_date)
        clauses.append(f"display_date <= ${len(params)}")
    params.append(max(1, min(int(limit), 2000)))
    pool = await db.get_pool()
    async with pool.acquire() as conn:
        rows = await conn.fetch(
            "SELECT * FROM calendar_letters WHERE " + " AND ".join(clauses) +
            f" ORDER BY display_date,id LIMIT ${len(params)}", *params)
    return _iso_rows(rows)


async def import_letters(items):
    if not isinstance(items, list):
        raise ValueError("items_must_be_list")
    inserted = skipped = 0
    pool = await db.get_pool()
    async with pool.acquire() as conn:
        async with conn.transaction():
            for raw in items[:500]:
                if not isinstance(raw, dict):
                    skipped += 1
                    continue
                display_date = _as_date(raw.get("display_date"))
                content = str(raw.get("content") or "").strip()
                if not display_date or not content:
                    skipped += 1
                    continue
                stable_id = str(raw.get("stable_id") or uuid.uuid4())
                result = await conn.execute("""INSERT INTO calendar_letters(
                    stable_id,display_date,title,content,source_label)
                    VALUES($1,$2,$3,$4,$5) ON CONFLICT(stable_id) DO NOTHING""",
                    stable_id, display_date, str(raw.get("title") or "")[:180], content,
                    str(raw.get("source_label") or "")[:180])
                count = int(result.split()[-1]) if result else 0
                inserted += count
                skipped += 0 if count else 1
    return {"inserted": inserted, "skipped": skipped}


async def import_quotes(items):
    if not isinstance(items, list):
        raise ValueError("items_must_be_list")
    inserted = skipped = 0
    pool = await db.get_pool()
    async with pool.acquire() as conn:
        async with conn.transaction():
            for raw in items[:5000]:
                if isinstance(raw, str):
                    text, source = raw.strip(), ""
                elif isinstance(raw, dict):
                    text = str(raw.get("text") or raw.get("quote_text") or "").strip()
                    source = str(raw.get("source_label") or "")[:180]
                else:
                    text, source = "", ""
                if not text:
                    skipped += 1
                    continue
                result = await conn.execute("""INSERT INTO daily_quotes(stable_id,quote_text,source_label)
                    VALUES($1,$2,$3) ON CONFLICT DO NOTHING""", str(uuid.uuid4()), text, source)
                count = int(result.split()[-1]) if result else 0
                inserted += count
                skipped += 0 if count else 1
    return {"inserted": inserted, "skipped": skipped}


def _pool_hash(ids):
    return hashlib.sha256(",".join(map(str, ids)).encode()).hexdigest()


async def _cycle_for_date(conn, target):
    existing = await conn.fetchrow(
        "SELECT * FROM daily_quote_cycles WHERE starts_on <= $1 AND ends_on >= $1 ORDER BY starts_on DESC LIMIT 1",
        target,
    )
    if existing:
        return existing
    quote_ids = [int(r["id"]) for r in await conn.fetch(
        "SELECT id FROM daily_quotes WHERE status='active' ORDER BY id")]
    if not quote_ids:
        return None
    previous_end = await conn.fetchval("SELECT MAX(ends_on) FROM daily_quote_cycles")
    starts_on = (previous_end + timedelta(days=1)) if previous_end else target
    if target < starts_on:
        starts_on = target
    order = list(quote_ids)
    random.SystemRandom().shuffle(order)
    ends_on = starts_on + timedelta(days=len(order) - 1)
    return await conn.fetchrow("""INSERT INTO daily_quote_cycles(starts_on,ends_on,quote_order,pool_hash)
        VALUES($1,$2,$3::bigint[],$4) ON CONFLICT(starts_on) DO UPDATE SET starts_on=EXCLUDED.starts_on
        RETURNING *""", starts_on, ends_on, order, _pool_hash(quote_ids))


async def list_daily_quote_assignments(start, end):
    start_date, end_date = _as_date(start), _as_date(end)
    if not start_date or not end_date or end_date < start_date:
        raise ValueError("valid_date_range_required")
    if (end_date - start_date).days > 370:
        raise ValueError("date_range_too_large")
    pool = await db.get_pool()
    async with pool.acquire() as conn:
        async with conn.transaction():
            await conn.execute("SELECT pg_advisory_xact_lock($1)", 9181218)
            day = start_date
            while day <= end_date:
                assigned = await conn.fetchval(
                    "SELECT 1 FROM daily_quote_assignments WHERE display_date=$1", day)
                if not assigned:
                    cycle = await _cycle_for_date(conn, day)
                    if cycle:
                        order = list(cycle["quote_order"] or [])
                        position = (day - cycle["starts_on"]).days
                        if 0 <= position < len(order):
                            await conn.execute("""INSERT INTO daily_quote_assignments(
                                display_date,cycle_id,quote_id,position) VALUES($1,$2,$3,$4)
                                ON CONFLICT(display_date) DO NOTHING""",
                                day, cycle["id"], order[position], position)
                day += timedelta(days=1)
            rows = await conn.fetch("""SELECT a.display_date,a.cycle_id,a.position,q.id AS quote_id,
                q.quote_text,q.source_label FROM daily_quote_assignments a
                JOIN daily_quotes q ON q.id=a.quote_id
                WHERE a.display_date BETWEEN $1 AND $2 ORDER BY a.display_date""", start_date, end_date)
    return _iso_rows(rows)

