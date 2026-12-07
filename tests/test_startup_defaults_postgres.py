"""Real PostgreSQL checks for startup defaults against gateway_test only."""
import os
import unittest
from unittest.mock import patch

import database
import main


TEST_DSN = "postgresql://test:test@127.0.0.1:5432/gateway_test"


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
        self.assertEqual(stored["DIARY_AUTO_SYNC_SUMMARY_ENABLED"], "true")
        self.assertEqual(stored["CONTINUITY_V2_AUTOMATION_DEFAULTS_APPLIED"], "true")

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


if __name__ == "__main__":
    unittest.main()
