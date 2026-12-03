import unittest
from unittest.mock import patch

import database


class FakeConnection:
    def __init__(self):
        self.calls = []

    async def fetch(self, sql, *args):
        self.calls.append(("fetch", sql, args))
        return []

    async def fetchrow(self, sql, *args):
        self.calls.append(("fetchrow", sql, args))
        if "WHERE session_id = $1 AND id = $2" in sql:
            from datetime import datetime, timezone
            return {"created_at": datetime(2026, 12, 1, tzinfo=timezone.utc), "id": args[1]}
        return None


class AcquireContext:
    def __init__(self, conn):
        self.conn = conn

    async def __aenter__(self):
        return self.conn

    async def __aexit__(self, exc_type, exc, tb):
        return False


class FakePool:
    def __init__(self, conn):
        self.conn = conn

    def acquire(self):
        return AcquireContext(self.conn)


class PartitionHistoryQueryTests(unittest.IsolatedAsyncioTestCase):
    async def test_checkpoint_query_is_bounded_and_keeps_three_round_continuity(self):
        conn = FakeConnection()
        with patch.object(database, "get_pool", return_value=FakePool(conn)):
            await database.get_partition_conversation_messages("s", 1234, 8)
        self.assertEqual(conn.calls[0][0], "fetchrow")
        kind, sql, args = conn.calls[1]
        self.assertEqual(kind, "fetch")
        self.assertIn("prior_users", sql)
        self.assertIn("(created_at, id)", sql)
        self.assertIn("OFFSET 2", sql)
        self.assertEqual(args[0], "s")
        self.assertEqual(args[2], 1234)

    async def test_legacy_query_reads_only_recent_user_rounds(self):
        conn = FakeConnection()
        with patch.object(database, "get_pool", return_value=FakePool(conn)):
            await database.get_partition_conversation_messages("s", None, 8)
        kind, sql, args = conn.calls[0]
        self.assertEqual(kind, "fetch")
        self.assertIn("role = 'user'", sql)
        self.assertIn("(c.created_at, c.id)", sql)
        self.assertIn("OFFSET $2", sql)
        self.assertEqual(args, ("s", 7))


if __name__ == "__main__":
    unittest.main()
