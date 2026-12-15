"""Real PostgreSQL checks for startup defaults against gateway_test only."""
import os
import unittest
from unittest.mock import patch

import database
import main


TEST_DSN = "postgresql://test:test@127.0.0.1:5432/gateway_test"


class FakeRequest:
    def __init__(self, payload):
        self.payload = payload

    async def json(self):
        return dict(self.payload)


@unittest.skipUnless(
    os.environ.get("TEST_DATABASE_URL") == TEST_DSN,
    "Requires explicitly isolated gateway_test database",
)
class StartupDefaultsPostgresTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        import asyncpg

        admin = await asyncpg.connect(TEST_DSN)
        await admin.execute("DROP SCHEMA IF EXISTS startup_defaults_test CASCADE")
        await admin.execute("CREATE SCHEMA startup_defaults_test")
        await admin.close()
        self.pool = await asyncpg.create_pool(
            TEST_DSN,
            min_size=1,
            max_size=2,
            server_settings={"search_path": "startup_defaults_test"},
        )
        self.pool_patch = patch.object(database, "get_pool", return_value=self.pool)
        self.pool_patch.start()

    async def asyncTearDown(self):
        self.pool_patch.stop()
        await self.pool.close()

    async def test_existing_config_and_anniversaries_survive_repeated_startup_seed(self):
        async with self.pool.acquire() as conn:
            await conn.execute(
                "CREATE TABLE gateway_config(key TEXT PRIMARY KEY, value TEXT DEFAULT '')"
            )
            await conn.executemany(
                "INSERT INTO gateway_config(key,value) VALUES($1,$2)",
                [
                    ("CONTINUITY_CONTEXT_ENABLED", "false"),
                    ("CONTINUITY_AUTO_POLL_MINUTES", "37"),
                    ("CONTINUITY_RECENT_DAYS", ""),
                ],
            )
            await conn.execute(
                """
                CREATE TABLE important_dates (
                    event_type TEXT PRIMARY KEY, date_text TEXT DEFAULT '',
                    date_start TEXT DEFAULT '', date_end TEXT DEFAULT '',
                    event_year INTEGER, name TEXT DEFAULT '', importance TEXT DEFAULT '',
                    cooldown_bypass BOOLEAN DEFAULT FALSE, details TEXT DEFAULT '',
                    metadata JSONB DEFAULT '{}'::jsonb,
                    updated_at TIMESTAMPTZ DEFAULT NOW()
                )
                """
            )
            await conn.execute(
                """
                INSERT INTO important_dates(event_type,date_text,name,importance,updated_at)
                VALUES('user_birthday','09-09','人工生日','manual','2020-01-01T00:00:00Z'),
                      ('story_anniversary','02-02','人工保留旧纪念日','manual','2020-01-01T00:00:00Z')
                """
            )

        config = await database.get_all_gateway_config()
        await main._initialize_missing_continuity_defaults(config)
        await main._initialize_missing_continuity_defaults(config)
        await database.init_tables()
        await database.init_tables()

        stored = await database.get_all_gateway_config()
        self.assertEqual(stored["CONTINUITY_CONTEXT_ENABLED"], "false")
        self.assertEqual(stored["CONTINUITY_AUTO_POLL_MINUTES"], "37")
        self.assertEqual(stored["CONTINUITY_RECENT_DAYS"], "")
        self.assertEqual(stored["DIARY_AUTO_SYNC_SUMMARY_ENABLED"], "false")
        self.assertEqual(stored["DAILY_SUMMARY_AUTO_ENABLED"], "false")
        self.assertEqual(stored["DIARY_AUTO_ENABLED"], "false")
        self.assertEqual(stored["RORA_PRODUCT_AUTOMATION_V3_DEFAULTS_APPLIED"], "true")

        async with self.pool.acquire() as conn:
            birthday = await conn.fetchrow(
                "SELECT date_text,name,importance,updated_at FROM important_dates "
                "WHERE event_type='user_birthday'"
            )
            legacy = await conn.fetchrow(
                "SELECT date_text,name,importance FROM important_dates "
                "WHERE event_type='story_anniversary'"
            )
            event_types = set(await conn.fetch("SELECT event_type FROM important_dates"))
        self.assertEqual(tuple(birthday)[:3], ("09-09", "人工生日", "manual"))
        self.assertEqual(birthday["updated_at"].isoformat(), "2020-01-01T00:00:00+00:00")
        self.assertEqual(tuple(legacy), ("02-02", "人工保留旧纪念日", "manual"))
        self.assertTrue(
            {item["event_type"] for item in database.IMPORTANT_DATES_SEED}
            .issubset({row["event_type"] for row in event_types})
        )

    async def test_dashboard_product_settings_persist_and_restore_from_postgres(self):
        async with self.pool.acquire() as conn:
            await conn.execute(
                "CREATE TABLE gateway_config(key TEXT PRIMARY KEY, value TEXT DEFAULT '')"
            )

        keys = (
            "MEMORY_EXTRACT_ENABLED", "PUSH_MAX_PER_DAY",
            "PUSH_HARD_MINIMUM_MINUTES", "PUSH_NORMAL_MIN_MINUTES",
            "SUMMARY_ALERTS_ENABLED", "SUMMARY_ALERT_AFTER_FAILURES",
            "SUMMARY_ALERT_COOLDOWN_HOURS", "IO_CONTEXT_INGEST_INTERVAL_SECONDS",
            "CONTINUITY_AUTO_POLL_MINUTES", "CONTINUITY_AUTO_SILENCE_MINUTES",
            "EXPERIENCE_CARD_AUTO_GENERATE",
            "EXPERIENCE_CARD_AUTO_POLL_MINUTES",
            "EXPERIENCE_CARD_AUTO_SILENCE_MINUTES",
            "SHARED_RECALL_BUDGET_ENABLED",
            "SHARED_RECALL_MAX_CHARS", "SHARED_RECALL_CARD_MAX_CHARS",
            "DAILY_SUMMARY_AUTO_ENABLED", "DAILY_SUMMARY_AUTO_TIME", "DAILY_SUMMARY_MODEL",
            "DIARY_AUTO_ENABLED", "DIARY_AUTO_MODE", "DIARY_AUTO_TIME",
            "DIARY_AUTO_SILENCE_MINUTES", "DIARY_MODEL",
        )
        original = {key: getattr(main, key) for key in keys}
        try:
            result = await main.save_settings(FakeRequest({
                "MEMORY_EXTRACT_ENABLED": False,
                "PUSH_MAX_PER_DAY": 9,
                "PUSH_HARD_MINIMUM_MINUTES": 240,
                "PUSH_NORMAL_MIN_MINUTES": 60,
                "SUMMARY_ALERTS_ENABLED": False,
                "SUMMARY_ALERT_AFTER_FAILURES": 5,
                "SUMMARY_ALERT_COOLDOWN_HOURS": 24,
                "IO_CONTEXT_INGEST_INTERVAL_SECONDS": 0,
                "CONTINUITY_AUTO_POLL_MINUTES": 720,
                "CONTINUITY_AUTO_SILENCE_MINUTES": 60,
                "EXPERIENCE_CARD_AUTO_GENERATE": True,
                "EXPERIENCE_CARD_AUTO_POLL_MINUTES": 360,
                "EXPERIENCE_CARD_AUTO_SILENCE_MINUTES": 120,
                "SHARED_RECALL_BUDGET_ENABLED": True,
                "SHARED_RECALL_MAX_CHARS": 1000,
                "SHARED_RECALL_CARD_MAX_CHARS": 500,
                "DAILY_SUMMARY_AUTO_ENABLED": True,
                "DAILY_SUMMARY_AUTO_TIME": "08:30",
                "DAILY_SUMMARY_MODEL": "summary/model",
                "DIARY_AUTO_ENABLED": True,
                "DIARY_AUTO_MODE": "same_day",
                "DIARY_AUTO_TIME": "10:15",
                "DIARY_AUTO_SILENCE_MINUTES": 45,
                "DIARY_MODEL": "diary/model",
            }))
            self.assertEqual(result["status"], "ok")

            stored = await database.get_all_gateway_config()
            self.assertEqual(stored["PUSH_NORMAL_MIN_MINUTES"], "240")
            self.assertEqual(stored["SHARED_RECALL_CARD_MAX_CHARS"], "200")
            self.assertEqual(stored["IO_CONTEXT_INGEST_INTERVAL_SECONDS"], "0")
            self.assertEqual(stored["DAILY_SUMMARY_AUTO_TIME"], "08:30")
            self.assertEqual(stored["DIARY_AUTO_MODE"], "same_day")

            # Simulate process defaults before startup restoration.
            main.PUSH_MAX_PER_DAY = 7
            main.PUSH_HARD_MINIMUM_MINUTES = 30
            main.PUSH_NORMAL_MIN_MINUTES = 120
            main.IO_CONTEXT_INGEST_INTERVAL_SECONDS = 86400
            main.EXPERIENCE_CARD_AUTO_GENERATE = False
            main.SHARED_RECALL_BUDGET_ENABLED = False
            main.SHARED_RECALL_MAX_CHARS = 8000
            main.SHARED_RECALL_CARD_MAX_CHARS = 600
            restored = main._restore_dashboard_product_settings(stored)

            self.assertIn("PUSH_MAX_PER_DAY", restored)
            self.assertEqual(main.PUSH_MAX_PER_DAY, 9)
            self.assertEqual(main.PUSH_HARD_MINIMUM_MINUTES, 240)
            self.assertEqual(main.PUSH_NORMAL_MIN_MINUTES, 240)
            self.assertEqual(main.IO_CONTEXT_INGEST_INTERVAL_SECONDS, 0)
            self.assertEqual(main.SHARED_RECALL_CARD_MAX_CHARS, 200)
            self.assertFalse(main.MEMORY_EXTRACT_ENABLED)
            self.assertFalse(main.SUMMARY_ALERTS_ENABLED)
            self.assertTrue(main.EXPERIENCE_CARD_AUTO_GENERATE)
            self.assertTrue(main.SHARED_RECALL_BUDGET_ENABLED)
            self.assertTrue(main.DAILY_SUMMARY_AUTO_ENABLED)
            self.assertEqual(main.DAILY_SUMMARY_AUTO_TIME, "08:30")
            self.assertTrue(main.DIARY_AUTO_ENABLED)
            self.assertEqual(main.DIARY_AUTO_MODE, "same_day")
            self.assertEqual(main.DIARY_AUTO_SILENCE_MINUTES, 45)
        finally:
            for key, value in original.items():
                setattr(main, key, value)


if __name__ == "__main__":
    unittest.main()
