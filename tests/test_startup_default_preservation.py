import unittest
from unittest.mock import AsyncMock, patch

import database
import main


class StartupDefaultPreservationTests(unittest.IsolatedAsyncioTestCase):
    async def test_continuity_migration_only_initializes_missing_keys(self):
        config = {
            "CONTINUITY_CONTEXT_ENABLED": "false",
            "CONTINUITY_AUTO_POLL_MINUTES": "37",
            "CONTINUITY_RECENT_DAYS": "",
        }
        writer = AsyncMock()
        with patch.object(main, "set_gateway_config", writer):
            initialized = await main._initialize_missing_continuity_defaults(config)

        self.assertEqual(config["CONTINUITY_CONTEXT_ENABLED"], "false")
        self.assertEqual(config["CONTINUITY_AUTO_POLL_MINUTES"], "37")
        self.assertEqual(config["CONTINUITY_RECENT_DAYS"], "")
        self.assertNotIn("CONTINUITY_CONTEXT_ENABLED", initialized)
        self.assertNotIn("CONTINUITY_AUTO_POLL_MINUTES", initialized)
        self.assertNotIn("CONTINUITY_RECENT_DAYS", initialized)
        self.assertEqual(config["DIARY_AUTO_SYNC_SUMMARY_ENABLED"], "false")
        self.assertEqual(config["DAILY_SUMMARY_AUTO_ENABLED"], "false")
        self.assertEqual(config["DIARY_AUTO_ENABLED"], "false")
        writer.assert_any_await("RORA_PRODUCT_AUTOMATION_V3_DEFAULTS_APPLIED", "true")

    async def test_completed_continuity_migration_does_not_write(self):
        config = {"RORA_PRODUCT_AUTOMATION_V3_DEFAULTS_APPLIED": "true"}
        writer = AsyncMock()
        with patch.object(main, "set_gateway_config", writer):
            self.assertEqual(
                await main._initialize_missing_continuity_defaults(config), []
            )
        writer.assert_not_awaited()

    async def test_anniversary_seed_uses_insert_only_conflict_policy(self):
        conn = AsyncMock()
        await database._seed_missing_important_dates(conn)

        self.assertEqual(conn.execute.await_count, len(database.IMPORTANT_DATES_SEED))
        for call in conn.execute.await_args_list:
            statement = call.args[0]
            self.assertIn("ON CONFLICT (event_type) DO NOTHING", statement)
            self.assertNotIn("DO UPDATE", statement)
            self.assertNotIn("DELETE FROM important_dates", statement)


if __name__ == "__main__":
    unittest.main()
