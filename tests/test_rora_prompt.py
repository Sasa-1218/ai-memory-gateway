import unittest

from rora_prompt import PERSONALITY_CORE_MARKER, strengthen_rora_prompt


class RoraPromptTests(unittest.TestCase):
    def test_prepends_core_without_replacing_existing_facts(self):
        old = "# 林星遥 / Rora\n\n既有事实诚实与关系连续性。"
        merged = strengthen_rora_prompt(old)
        self.assertTrue(merged.startswith(PERSONALITY_CORE_MARKER))
        self.assertIn(old, merged)
        self.assertIn("近 10 轮", merged)
        self.assertIn("自己的意志", merged)

    def test_is_idempotent(self):
        once = strengthen_rora_prompt("原提示词")
        self.assertEqual(strengthen_rora_prompt(once), once)
        self.assertEqual(once.count(PERSONALITY_CORE_MARKER), 1)


if __name__ == "__main__":
    unittest.main()
