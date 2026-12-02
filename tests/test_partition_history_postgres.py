import os
import unittest
import uuid
from datetime import datetime, timedelta, timezone

import asyncpg
import database


@unittest.skipUnless(os.getenv("TEST_DATABASE_URL"), "TEST_DATABASE_URL not configured")
class PartitionHistoryPostgresIntegrationTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.url = os.environ["TEST_DATABASE_URL"]
        await database.close_pool()
        database.DATABASE_URL = self.url
        self.conn = await asyncpg.connect(self.url, statement_cache_size=0)
        await self.conn.execute("""
            CREATE TABLE IF NOT EXISTS conversations (
                id SERIAL PRIMARY KEY,
                session_id TEXT NOT NULL,
                role TEXT NOT NULL,
                content TEXT,
                model TEXT,
                created_at TIMESTAMPTZ DEFAULT NOW(),
                metadata TEXT
            )
        """)
        self.session_id = "partition-it-" + uuid.uuid4().hex
        base = datetime(2026, 1, 1, tzinfo=timezone.utc)
        self.user_ids = []
        for i in range(10):
            user_id = await self.conn.fetchval(
                """
                INSERT INTO conversations(session_id, role, content, created_at)
                VALUES($1, 'user', $2, $3)
                RETURNING id
                """,
                self.session_id, f"user-{i}", base + timedelta(minutes=i * 2),
            )
            self.user_ids.append(user_id)
            await self.conn.execute(
                """
                INSERT INTO conversations(session_id, role, content, created_at)
                VALUES($1, 'assistant', $2, $3)
                """,
                self.session_id, f"assistant-{i}", base + timedelta(minutes=i * 2 + 1),
            )

    async def asyncTearDown(self):
        await database.close_pool()
        await self.conn.execute("DELETE FROM conversations WHERE session_id = $1", self.session_id)
        await self.conn.close()

    async def test_verified_checkpoint_keeps_three_prior_rounds_and_all_newer_rows(self):
        checkpoint = self.user_ids[5]
        rows = await database.get_partition_conversation_messages(
            self.session_id, checkpoint, 8
        )
        users = [row["content"] for row in rows if row["role"] == "user"]
        self.assertEqual(users, [
            "user-3", "user-4", "user-5", "user-6", "user-7", "user-8", "user-9"
        ])
        self.assertIn("assistant-5", [row["content"] for row in rows])
        self.assertIn("assistant-9", [row["content"] for row in rows])

    async def test_legacy_mode_returns_exactly_latest_x_user_rounds(self):
        rows = await database.get_partition_conversation_messages(
            self.session_id, None, 4
        )
        users = [row["content"] for row in rows if row["role"] == "user"]
        self.assertEqual(users, ["user-6", "user-7", "user-8", "user-9"])
        self.assertNotIn("user-5", users)


if __name__ == "__main__":
    unittest.main()
