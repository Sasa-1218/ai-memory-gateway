"""Isolated PostgreSQL coverage for the traceable Rora product data model."""
import os
import unittest
from unittest.mock import patch

DSN = "postgresql://test:test@127.0.0.1:5432/gateway_test"


@unittest.skipUnless(os.getenv("TEST_DATABASE_URL") == DSN, "Disposable CI database required")
class RoraProductPostgresTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        import asyncpg
        import database
        import continuity_memory
        import calendar_content
        import rora_product
        self.db, self.continuity, self.calendar, self.product = (
            database, continuity_memory, calendar_content, rora_product)
        # Some legacy pure-unit modules temporarily replace sys.modules["database"]
        # during discovery.  Bind the real module explicitly so this integration
        # class remains deterministic when the full unittest selection shares a process.
        self.continuity.db = database
        self.calendar.db = database
        self.product.db = database
        admin = await asyncpg.connect(DSN)
        await admin.execute("DROP SCHEMA IF EXISTS rora_product_test CASCADE")
        await admin.execute("CREATE SCHEMA rora_product_test")
        await admin.close()
        self.pool = await asyncpg.create_pool(DSN, min_size=1, max_size=2,
            server_settings={"search_path": "rora_product_test"})
        self.pool_patch = patch.object(database, "get_pool", return_value=self.pool)
        self.pool_patch.start()
        async with self.pool.acquire() as conn:
            await conn.execute("""CREATE TABLE conversations(
              id BIGINT PRIMARY KEY,session_id TEXT NOT NULL,role TEXT NOT NULL,content TEXT,
              metadata TEXT,model TEXT,created_at TIMESTAMPTZ NOT NULL)""")
            await conn.execute("""INSERT INTO conversations VALUES
              (1,'s','user','早上好','{}','m','2026-12-01T00:00:00Z'),
              (2,'s','assistant','一起开始今天','{}','m','2026-12-01T00:01:00Z'),
              (3,'s','user','晚上继续','{}','m','2026-12-01T04:00:00Z'),
              (4,'s','assistant','好呀','{}','m','2026-12-01T04:01:00Z')""")
            await conn.execute("""CREATE TABLE session_cache_state(
              session_id TEXT PRIMARY KEY,summary TEXT,a_start_round INTEGER DEFAULT 0,
              summary_checkpoint_user_id BIGINT,updated_at TIMESTAMPTZ)""")
            await conn.execute("""CREATE TABLE io_context_events(
              id BIGSERIAL PRIMARY KEY,client_event_id TEXT UNIQUE,device_id TEXT,app_instance_id TEXT,
              source_client TEXT,event_type TEXT,observed_at TIMESTAMPTZ,received_at TIMESTAMPTZ DEFAULT NOW(),
              timezone TEXT,permission_state TEXT,payload JSONB,schema_version INTEGER)""")
            await conn.execute("""CREATE TABLE io_context_latest(
              device_id TEXT,event_type TEXT,observed_at TIMESTAMPTZ,timezone TEXT,
              permission_state TEXT,payload JSONB,schema_version INTEGER,updated_at TIMESTAMPTZ,
              PRIMARY KEY(device_id,event_type))""")
        await self.continuity.init_continuity_tables()
        await self.calendar.init_calendar_content_tables()
        await self.product.init_product_tables()

    async def asyncTearDown(self):
        self.pool_patch.stop()
        await self.pool.close()

    async def test_segments_diary_daily_summary_versions_and_sources(self):
        preview = await self.product.conversation_day_segments("s", "2026-12-01", 90)
        self.assertEqual(preview["message_count"], 4)
        self.assertEqual(preview["segment_count"], 2)
        diary = await self.continuity.create_diary_entry({
            "source_session_id": "s", "date_start": "2026-12-01",
            "content": "第一段日记", "source_message_ids": [1, 2],
            "creation_source": "ai_manual", "generator_model": "test-model"})
        source = await self.product.source_messages_for("diary", diary["id"])
        self.assertEqual(source["source_message_ids"], [1, 2])
        chunk = await self.product.create_summary_chunk("s", [1, 2, 3, 4], "小摘要", "test-model")
        daily = await self.product.save_daily_summary({
            "source_session_id": "s", "summary_date": "2026-12-01", "title": "一天",
            "content": "正式摘要", "source_message_ids": [1, 2, 3, 4],
            "summary_chunk_ids": [chunk["id"]], "generator_model": "test-model"})
        updated = await self.product.save_daily_summary({**daily, "content": "人工修改",
            "creation_source": "manual_edit"}, "manual_edit")
        self.assertEqual(updated["version"], 2)
        versions = await self.product.list_daily_summary_versions(daily["id"])
        self.assertEqual(versions[0]["snapshot"]["content"], "正式摘要")

    async def test_migration_prepare_apply_and_soft_rollback(self):
        prepared = await self.product.prepare_migration("letters", """{"items":[
          {"display_date":"2026-12-01","title":"信","content":"内容"}
        ]}""", "letters.json", "s")
        self.assertEqual(prepared["estimated_new"], 1)
        applied = await self.product.apply_migration(prepared["batch_id"], prepared["plan_hash"])
        self.assertEqual(applied["inserted"], 1)
        rolled = await self.product.rollback_migration(prepared["batch_id"], prepared["plan_hash"])
        self.assertEqual(rolled["rolled_back"], 1)
        self.assertEqual(await self.calendar.list_letters("2026-12-01", "2026-12-01"), [])

    async def test_summary_chunk_commits_with_cursor_and_io_snapshot_merges(self):
        from datetime import date, datetime, timezone
        changed = await self.db.save_partition_summary_if_unchanged(
            "s", [], 0, None, ["小摘要"], 8, 3, expected_updated_at=None,
            new_chunks=[{"chunk_id": "chunk-1", "source_message_ids": [1, 2, 3],
              "source_start_at": datetime(2026, 12, 1, tzinfo=timezone.utc),
              "source_end_at": datetime(2026, 12, 1, 4, tzinfo=timezone.utc),
              "generator_model": "test", "prompt_version": "v1", "content": "小摘要"}],
        )
        self.assertTrue(changed)
        async with self.pool.acquire() as conn:
            self.assertEqual(await conn.fetchval("SELECT COUNT(*) FROM summary_chunks"), 1)
            self.assertEqual(await conn.fetchval("SELECT summary_checkpoint_user_id FROM session_cache_state WHERE session_id='s'"), 3)
        await self.db.save_io_context_events("phone", [{"id": "sleep-1", "type": "sleep",
            "observed_at": "2026-12-01T08:00:00+08:00", "timezone": "Asia/Shanghai",
            "payload": {"duration": "7h", "window": "00:30-07:30"}}])
        await self.db.save_io_context_events("phone", [{"id": "sleep-2", "type": "sleep",
            "observed_at": "2026-12-01T08:05:00+08:00", "timezone": "Asia/Shanghai",
            "payload": {"quality": "good", "missing": ""}}])
        rows = await self.db.list_io_daily_snapshot(date(2026, 12, 1), "phone")
        self.assertEqual(rows[0]["payload"], {"duration": "7h", "window": "00:30-07:30", "quality": "good"})

    async def test_topic_and_todo_updates_preserve_and_extend_verified_sources(self):
        topic = await self.continuity.upsert_topic_card({
            "topic_id": "topic-source-chain", "title": "持续主题",
            "source_session_id": "s", "source_message_ids": [1, 2],
            "diary_entry_ids": [11], "creation_source": "history_search",
        })
        topic = await self.continuity.upsert_topic_card({
            "topic_id": topic["topic_id"], "title": "持续主题（更新）",
            "source_session_id": "s", "source_message_ids": [3, 4],
            "diary_entry_ids": [12], "creation_source": "diary_organize",
        })
        self.assertEqual(topic["source_message_ids"], [1, 2, 3, 4])
        self.assertEqual(topic["diary_entry_ids"], [11, 12])
        unchanged = await self.continuity.upsert_topic_card({
            "topic_id": topic["topic_id"], "title": "仅人工改标题",
        })
        self.assertEqual(unchanged["source_message_ids"], [1, 2, 3, 4])
        with self.assertRaisesRegex(ValueError, "topic_source_session_conflict"):
            await self.continuity.upsert_topic_card({
                "topic_id": topic["topic_id"], "title": "错误来源",
                "source_session_id": "other", "source_message_ids": [1],
            })

        todo = await self.continuity.upsert_todo({
            "stable_id": "todo-source-chain", "title": "跟进",
            "source_session_id": "s", "source_message_ids": [1, 2],
            "diary_entry_ids": [11], "creation_source": "history_search",
        })
        todo = await self.continuity.upsert_todo({
            "stable_id": todo["stable_id"], "title": "跟进（更新）",
            "source_session_id": "s", "source_message_ids": [3, 4],
            "diary_entry_ids": [12], "creation_source": "diary_organize",
        })
        self.assertEqual(todo["source_message_ids"], [1, 2, 3, 4])
        self.assertEqual(todo["diary_entry_ids"], [11, 12])
        unchanged = await self.continuity.upsert_todo({
            "stable_id": todo["stable_id"], "title": "仅人工改标题",
        })
        self.assertEqual(unchanged["source_message_ids"], [1, 2, 3, 4])
        with self.assertRaisesRegex(ValueError, "todo_source_session_conflict"):
            await self.continuity.upsert_todo({
                "stable_id": todo["stable_id"], "title": "错误来源",
                "source_session_id": "other", "source_message_ids": [1],
            })

    async def test_organizer_reorder_is_atomic_and_rejects_stale_order(self):
        diary_task = await self.product.enqueue_organizer_task("diary", "s", "2026-12-01")
        summary_task = await self.product.enqueue_organizer_task("daily_summary", "s", "2026-12-01")
        reordered = await self.product.reorder_organizer_tasks([summary_task["id"], diary_task["id"]])
        self.assertEqual([item["id"] for item in reordered], [summary_task["id"], diary_task["id"]])
        with self.assertRaisesRegex(ValueError, "invalid_or_duplicate_task_order"):
            await self.product.reorder_organizer_tasks([diary_task["id"], diary_task["id"]])
        with self.assertRaisesRegex(ValueError, "organizer_task_order_changed"):
            await self.product.reorder_organizer_tasks([diary_task["id"], 999999])

    async def test_daily_summary_and_diary_day_queues_are_independent_and_idempotent(self):
        daily = await self.product.ensure_day_organizer_task(
            "daily_summary", "s", "2026-12-01", "summary-model")
        daily_again = await self.product.ensure_day_organizer_task(
            "daily_summary", "s", "2026-12-01", "summary-model")
        diary = await self.product.ensure_day_organizer_task(
            "diary", "s", "2026-12-01", "diary-model", "next_day")
        self.assertEqual(daily["id"], daily_again["id"])
        self.assertNotEqual(daily["id"], diary["id"])
        self.assertEqual(diary["organizer_mode"], "next_day")
        await self.product.set_organizer_task_result(daily["id"], "failed", error="test")
        failed_again = await self.product.ensure_day_organizer_task(
            "daily_summary", "s", "2026-12-01", "summary-model")
        self.assertEqual(failed_again["id"], daily["id"])


if __name__ == "__main__":
    unittest.main()
