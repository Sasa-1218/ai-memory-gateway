"""Real PostgreSQL CAS tests against the disposable gateway_test database only."""
import os
import unittest
from unittest.mock import patch

import database
from rora_prompt import prompt_hash

TEST_DSN = "postgresql://test:test@127.0.0.1:5432/gateway_test"


@unittest.skipUnless(os.environ.get("TEST_DATABASE_URL") == TEST_DSN,
                     "disposable local PostgreSQL test service not available")
class PromptPostgresTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        import asyncpg
        self.pool = await asyncpg.create_pool(TEST_DSN, min_size=1, max_size=2)
        async with self.pool.acquire() as conn:
            await conn.execute("DROP TABLE IF EXISTS system_prompt_snapshots")
            await conn.execute("DROP TABLE IF EXISTS gateway_config")
            await conn.execute("CREATE TABLE gateway_config(key TEXT PRIMARY KEY,value TEXT DEFAULT '')")
            await conn.execute("""
                CREATE TABLE system_prompt_snapshots(
                    id BIGSERIAL PRIMARY KEY,prompt_text TEXT NOT NULL,prompt_hash TEXT NOT NULL,
                    replacement_hash TEXT,reason TEXT NOT NULL DEFAULT '',
                    operator_name TEXT NOT NULL DEFAULT '',action TEXT NOT NULL DEFAULT 'migration',
                    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),restored_at TIMESTAMPTZ)
            """)
            await conn.execute(
                "INSERT INTO gateway_config(key,value) VALUES('systemPrompt','old prompt')")
        self.patch = patch.object(database, "get_pool", return_value=self.pool)
        self.patch.start()

    async def asyncTearDown(self):
        self.patch.stop()
        await self.pool.close()

    async def test_apply_stale_reject_and_restore(self):
        applied = await database.apply_system_prompt_cas(
            prompt_hash("old prompt"), "new prompt", "test", "unit")
        self.assertEqual(applied["status"], "ok")
        stale = await database.apply_system_prompt_cas(
            prompt_hash("old prompt"), "wrong overwrite", "test", "unit")
        self.assertEqual(stale["status"], "conflict")
        restored = await database.restore_system_prompt_snapshot_cas(
            applied["snapshot_id"], prompt_hash("new prompt"), "rollback", "unit")
        self.assertEqual(restored["status"], "ok")
        async with self.pool.acquire() as conn:
            self.assertEqual(await conn.fetchval(
                "SELECT value FROM gateway_config WHERE key='systemPrompt'"), "old prompt")
            self.assertEqual(await conn.fetchval(
                "SELECT COUNT(*) FROM system_prompt_snapshots"), 2)


if __name__ == "__main__":
    unittest.main()
