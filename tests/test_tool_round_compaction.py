import unittest

from main import _compact_historical_tool_round


class ToolRoundCompactionTests(unittest.TestCase):
    def test_active_tool_round_is_preserved(self):
        round_messages = [
            {"role": "user", "content": "look it up", "_history_id": 1},
            {
                "role": "assistant",
                "content": None,
                "tool_calls": [{"id": "call_1", "type": "function", "function": {"name": "lookup", "arguments": "{}"}}],
                "_history_id": 2,
            },
            {"role": "tool", "tool_call_id": "call_1", "content": "result", "_history_id": 3},
        ]
        cleaned = _compact_historical_tool_round(round_messages)
        self.assertEqual([m["role"] for m in cleaned], ["user", "assistant", "tool"])
        self.assertIn("tool_calls", cleaned[1])
        self.assertEqual(cleaned[2]["content"], "result")

    def test_completed_tool_round_drops_raw_tool_payload(self):
        round_messages = [
            {"role": "user", "content": "look it up"},
            {
                "role": "assistant",
                "content": None,
                "tool_calls": [{"id": "call_1", "type": "function", "function": {"name": "lookup", "arguments": "{}"}}],
            },
            {"role": "tool", "tool_call_id": "call_1", "content": "very large raw result"},
            {"role": "assistant", "content": "final answer"},
        ]
        cleaned = _compact_historical_tool_round(round_messages)
        self.assertEqual(cleaned, [
            {"role": "user", "content": "look it up"},
            {"role": "assistant", "content": "final answer"},
        ])


if __name__ == "__main__":
    unittest.main()
