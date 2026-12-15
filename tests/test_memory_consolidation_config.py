import pathlib
import unittest

ROOT = pathlib.Path(__file__).resolve().parents[1]


class MemoryConsolidationConfigTests(unittest.TestCase):
    def test_safe_consolidator_uses_memory_extractor_config(self):
        source = (ROOT / "memory_consolidator.py").read_text(encoding="utf-8")
        self.assertIn("memory_extractor.get_memory_config()", source)
        self.assertIn("memory_extractor._apply_memory_thinking_option(payload)", source)
        self.assertIn("MEMORY_ORGANIZE_MAX_TOKENS", source)

    def test_safe_consolidator_detects_truncation_and_coverage(self):
        source = (ROOT / "memory_consolidator.py").read_text(encoding="utf-8")
        self.assertIn("ConsolidationTruncatedError", source)
        self.assertIn("ConsolidationCoverageError", source)
        self.assertIn("模型遗漏记忆 ID", source)
        self.assertIn("_split_batch", source)


if __name__ == "__main__":
    unittest.main()
