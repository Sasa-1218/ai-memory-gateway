"""Route-level regression tests for whole-summary edits; no live DB or LLM."""
import ast
import hashlib
import json
import sys
import types
import unittest
from pathlib import Path
from unittest.mock import AsyncMock, patch

ROOT = Path(__file__).resolve().parents[1]


def load_functions(path, names, scope):
    tree = ast.parse(path.read_text(encoding="utf-8"))
    funcs = [n for n in tree.body if isinstance(n, (ast.FunctionDef, ast.AsyncFunctionDef))
             and n.name in names]
    assert {n.name for n in funcs} == names
    for n in funcs:
        n.decorator_list = []
    exec(compile(ast.fix_missing_locations(ast.Module(body=funcs, type_ignores=[])),
                 str(path), "exec"), scope)
    return scope


class WholeSummaryEditorGuard(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        self.state = {"summary_parts": ["old first part", "old second part"],
                      "a_start_round": 8, "summary_checkpoint_user_id": 17,
                      "updated_at": "2026-12-02T12:00:00+00:00"}
        self.digest = load_functions(ROOT / "summary_section_edit.py", {"_digest"},
                                     {"hashlib": hashlib, "json": json})["_digest"]
        self.get_state = AsyncMock(side_effect=lambda sid: dict(self.state))
        self.replace = AsyncMock(return_value=True)
        self.routes = load_functions(
            ROOT / "main.py", {"api_update_summary", "api_clear_summary"},
            {"Request": object, "get_session_cache_state": self.get_state},
        )

    def token(self):
        return self.digest([self.state["summary_parts"], self.state["summary_checkpoint_user_id"],
                            str(self.state["updated_at"])], self.state["a_start_round"])

    async def call(self, name, **body):
        request = types.SimpleNamespace(json=AsyncMock(return_value={"session_id": "s", **body}))
        with patch.dict(sys.modules, {
            "database": types.SimpleNamespace(replace_manual_summary_if_unchanged=self.replace),
            "summary_section_edit": types.SimpleNamespace(_digest=self.digest),
        }):
            return await self.routes[name](request)

    async def test_whole_save_preserves_boundary_and_uses_snapshot_helper(self):
        result = await self.call("api_update_summary", summary="new full text", whole_state_token=self.token())
        self.assertEqual(result["status"], "ok")
        self.assertTrue(result["previous_state_backed_up"])
        self.replace.assert_awaited_once_with("s", self.state["summary_parts"], 8, 17, ["new full text"])

    async def test_append_while_editor_open_blocks_overwrite(self):
        old = self.token()
        self.state["summary_parts"] = self.state["summary_parts"] + ["new rotation"]
        result = await self.call("api_update_summary", summary="stale draft", whole_state_token=old)
        self.assertIn("error", result)
        self.replace.assert_not_awaited()

    async def test_checkpoint_change_blocks_edit(self):
        old = self.token()
        self.state["summary_checkpoint_user_id"] = 19
        result = await self.call("api_update_summary", summary="stale draft", whole_state_token=old)
        self.assertIn("error", result)
        self.replace.assert_not_awaited()

    async def test_clear_uses_same_snapshot_helper(self):
        result = await self.call("api_clear_summary", whole_state_token=self.token())
        self.assertEqual(result["status"], "ok")
        self.assertTrue(result["previous_state_backed_up"])
        self.replace.assert_awaited_once_with("s", self.state["summary_parts"], 8, 17, [])

    async def test_missing_token_rejected(self):
        result = await self.call("api_clear_summary")
        self.assertIn("error", result)
        self.replace.assert_not_awaited()

    async def test_stale_token_rejected_for_clear(self):
        old = self.token()
        self.state["a_start_round"] = 16
        result = await self.call("api_clear_summary", whole_state_token=old)
        self.assertIn("error", result)
        self.replace.assert_not_awaited()

    async def test_bad_payload_cannot_clear_summary(self):
        result = await self.call("api_update_summary", whole_state_token=self.token())
        self.assertEqual(result["error"], "invalid_summary")
        self.replace.assert_not_awaited()

    async def test_concurrent_save_conflict_reported(self):
        self.replace.return_value = False
        result = await self.call("api_update_summary", summary="new text", whole_state_token=self.token())
        self.assertIn("error", result)


if __name__ == "__main__":
    unittest.main()
