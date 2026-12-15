import pathlib
import unittest

ROOT = pathlib.Path(__file__).resolve().parents[1]


class ConsolidationArchivingTests(unittest.TestCase):
    def test_legacy_direct_write_path_removed(self):
        source = (ROOT / "main.py").read_text(encoding="utf-8")
        self.assertNotIn("async def consolidate_memories_for_date(", source)
        self.assertNotIn("async def consolidate_memories_for_date_range(", source)
        self.assertNotIn("await deactivate_memories(sorted(covered_ids))", source)

    def test_preview_route_uses_safe_consolidator(self):
        source = (ROOT / "main.py").read_text(encoding="utf-8")
        start = source.index('@app.post("/api/memories/consolidate")')
        end = source.index('@app.get("/api/memories/consolidate/status")', start)
        block = source[start:end]
        self.assertIn("memory_consolidator.preview_memories", block)
        self.assertIn("memory_consolidator.preview_date_range", block)
        self.assertNotIn("merge_memories(", block)
        self.assertNotIn("deactivate_memories(", block)

    def test_merge_is_only_explicit_confirm_path(self):
        source = (ROOT / "main.py").read_text(encoding="utf-8")
        start = source.index('@app.post("/api/memories/merge")')
        end = source.index('@app.post("/api/memories/check-duplicate")', start)
        block = source[start:end]
        self.assertIn("merge_memories(", block)
        self.assertIn("来源状态已变化，请重新生成草稿", block)


if __name__ == "__main__":
    unittest.main()
