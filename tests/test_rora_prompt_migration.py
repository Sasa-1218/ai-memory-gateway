import ast
import hashlib
import unittest
from pathlib import Path
from unittest.mock import AsyncMock, patch

import database
from rora_prompt import build_prompt_preview, prompt_hash


class _Context:
    def __init__(self, value):
        self.value = value
    async def __aenter__(self):
        return self.value
    async def __aexit__(self, exc_type, exc, tb):
        return False


class _Connection:
    def __init__(self, prompt="旧 Prompt"):
        self.prompt = prompt
        self.snapshots = []

    def transaction(self):
        return _Context(self)

    async def fetchrow(self, sql, *args):
        if "FROM gateway_config" in sql:
            return {"value": self.prompt}
        if "FROM system_prompt_snapshots" in sql:
            snapshot_id = int(args[0])
            return next((dict(x) for x in self.snapshots if x["id"] == snapshot_id), None)
        raise AssertionError(sql)

    async def fetchval(self, sql, *args):
        if "INSERT INTO system_prompt_snapshots" not in sql:
            raise AssertionError(sql)
        snapshot = {
            "id": len(self.snapshots) + 1,
            "prompt_text": args[0], "prompt_hash": args[1],
            "replacement_hash": args[2], "reason": args[3],
            "operator_name": args[4],
        }
        self.snapshots.append(snapshot)
        return snapshot["id"]

    async def execute(self, sql, *args):
        if "INSERT INTO gateway_config" in sql:
            self.prompt = args[0]
            return "INSERT 0 1"
        if "UPDATE system_prompt_snapshots" in sql:
            return "UPDATE 1"
        raise AssertionError(sql)


class _Pool:
    def __init__(self, conn):
        self.conn = conn
    def acquire(self):
        return _Context(self.conn)


class RoraPromptMigrationTests(unittest.IsolatedAsyncioTestCase):
    def test_preview_is_full_and_read_only(self):
        old = "# 林星遥\n她有自己的判断。"
        preview = build_prompt_preview(old, "客户端要求温柔，也允许表达立场。")
        self.assertEqual(preview["current_prompt"], old)
        self.assertIn(old, preview["merged_prompt"])
        self.assertTrue(preview["diff"])
        self.assertFalse(preview["writes_database"])
        self.assertTrue(preview["single_gateway_persona_prompt"])
        self.assertEqual(preview["storage_target"], "gateway_config.systemPrompt")

    def test_startup_contains_no_prompt_migration_write(self):
        main = (Path(__file__).resolve().parents[1] / "main.py").read_text(encoding="utf-8")
        tree = ast.parse(main)
        lifespan_node = next(
            node for node in tree.body
            if isinstance(node, ast.AsyncFunctionDef) and node.name == "lifespan"
        )
        lifespan = ast.unparse(lifespan_node)
        self.assertNotIn("apply_system_prompt_cas", lifespan)
        self.assertNotIn("strengthen_rora_prompt", lifespan)
        self.assertNotIn("RORA_PERSONALITY_CORE_MIGRATION", lifespan)
        get_prompt = main.split("async def get_system_prompt", 1)[1].split(
            "def invalidate_system_prompt_cache", 1)[0]
        self.assertIn('get_gateway_config("systemPrompt"', get_prompt)

    async def test_apply_and_restore_use_hash_cas_and_snapshots(self):
        conn = _Connection("旧 Prompt")
        async def pool():
            return _Pool(conn)
        with patch.object(database, "get_pool", pool):
            replacement = "新 Prompt"
            applied = await database.apply_system_prompt_cas(
                prompt_hash(conn.prompt), replacement, "test", "unit")
            self.assertEqual(applied["status"], "ok")
            self.assertEqual(conn.prompt, replacement)
            self.assertEqual(len(conn.snapshots), 1)
            restored = await database.restore_system_prompt_snapshot_cas(
                applied["snapshot_id"], prompt_hash(replacement), "rollback", "unit")
            self.assertEqual(restored["status"], "ok")
            self.assertEqual(conn.prompt, "旧 Prompt")
            self.assertEqual(len(conn.snapshots), 2)

    async def test_stale_hash_never_writes(self):
        conn = _Connection("changed")
        async def pool():
            return _Pool(conn)
        with patch.object(database, "get_pool", pool):
            result = await database.apply_system_prompt_cas(
                hashlib.sha256(b"old").hexdigest(), "new")
            self.assertEqual(result["status"], "conflict")
            self.assertEqual(conn.prompt, "changed")
            self.assertEqual(conn.snapshots, [])

    async def test_generic_settings_cannot_bypass_prompt_cas_flow(self):
        import main

        class _Request:
            async def json(self):
                return {"systemPrompt": "unsafe direct replacement"}

        writer = AsyncMock()
        with patch.object(main, "set_gateway_config", writer):
            with self.assertRaises(main.HTTPException) as raised:
                await main.save_settings(_Request())
        self.assertEqual(raised.exception.status_code, 400)
        self.assertEqual(
            raised.exception.detail,
            "system_prompt_requires_preview_cas_snapshot_flow",
        )
        writer.assert_not_awaited()


if __name__ == "__main__":
    unittest.main()
