import unittest

from tool_chain import trailing_client_tool_chain, trailing_client_user, reconcile_active_tool_results


def assistant(call_id="call_1"):
    return {
        "role": "assistant",
        "content": None,
        "tool_calls": [{"id": call_id, "type": "function", "function": {"name": "lookup", "arguments": "{}"}}],
    }


def tool(call_id="call_1", content="ok"):
    return {"role": "tool", "tool_call_id": call_id, "content": content}


class ToolChainTests(unittest.TestCase):
    def test_only_trailing_tool_block_is_current(self):
        old_ast = assistant("old")
        current_ast = assistant("new")
        messages = [
            {"role": "user", "content": "old question"},
            old_ast,
            tool("old"),
            {"role": "assistant", "content": "old answer"},
            {"role": "user", "content": "new question"},
            current_ast,
            tool("new"),
        ]
        ast, tools = trailing_client_tool_chain(messages)
        self.assertIs(ast, current_ast)
        self.assertEqual([m["tool_call_id"] for m in tools], ["new"])

    def test_only_tail_user_is_current_user(self):
        current = {"role": "user", "content": "current"}
        messages = [
            {"role": "user", "content": "old"},
            {"role": "assistant", "content": "old answer"},
            current,
        ]
        self.assertIs(trailing_client_user(messages), current)

    def test_tool_tail_has_no_current_user_even_if_history_contains_users(self):
        messages = [
            {"role": "user", "content": "question"},
            assistant("call"),
            tool("call"),
        ]
        self.assertIsNone(trailing_client_user(messages))

    def test_user_tail_means_no_active_tool_continuation(self):
        messages = [assistant("old"), tool("old"), {"role": "user", "content": "next"}]
        ast, tools = trailing_client_tool_chain(messages)
        self.assertIsNone(ast)
        self.assertEqual(tools, [])

    def test_db_expected_tool_is_accepted_without_client_assistant(self):
        db_last = assistant("db_call")
        accepted, rejected, race_ast = reconcile_active_tool_results(
            db_last, None, [tool("db_call")]
        )
        self.assertEqual([m["tool_call_id"] for m in accepted], ["db_call"])
        self.assertEqual(rejected, [])
        self.assertIsNone(race_ast)

    def test_client_assistant_repairs_persistence_race(self):
        ast = assistant("race")
        accepted, rejected, race_ast = reconcile_active_tool_results(
            {"role": "user", "content": "x"}, ast, [tool("race")]
        )
        self.assertEqual([m["tool_call_id"] for m in accepted], ["race"])
        self.assertEqual(rejected, [])
        self.assertIs(race_ast, ast)

    def test_duplicate_and_unrelated_tools_are_rejected(self):
        ast = assistant("wanted")
        accepted, rejected, _ = reconcile_active_tool_results(
            None, ast, [tool("wanted"), tool("wanted", "duplicate"), tool("ghost")]
        )
        self.assertEqual(len(accepted), 1)
        self.assertEqual(len(rejected), 2)


if __name__ == "__main__":
    unittest.main()
