import unittest
from unittest.mock import patch

import database


class FakeConnection:
    def __init__(self):
        self.calls = []

    async def fetch(self, sql, *args):
        self.calls.append((sql, args))
        return []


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
        sql, args = conn.calls[0]
        self.assertIn("continuity_cutoff", sql)
        self.assertIn("id <= $2", sql)
        self.assertIn("OFFSET 2", sql)
        self.assertEqual(args, ("s", 1234))
        self.assertNotIn("WHERE session_id = $1\n                ORDER BY", sql)

    async def test_legacy_query_reads_only_recent_user_rounds(self):
        conn = FakeConnection()
        with patch.object(database, "get_pool", return_value=FakePool(conn)):
            await database.get_partition_conversation_messages("s", None, 8)
        sql, args = conn.calls[0]
        self.assertIn("role = 'user'", sql)
        self.assertIn("OFFSET $2", sql)
        self.assertEqual(args, ("s", 7))


if __name__ == "__main__":
    unittest.main()
