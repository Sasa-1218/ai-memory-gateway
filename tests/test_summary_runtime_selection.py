import unittest
import sys
import types

_database = sys.modules.get("database")
sys.modules["database"] = types.SimpleNamespace()
from rora_product import select_runtime_summary_parts
if _database is None:
    del sys.modules["database"]
else:
    sys.modules["database"] = _database


class RuntimeSummarySelectionTests(unittest.TestCase):
    def test_finalized_day_replaces_only_its_exact_chunks(self):
        parts = ["legacy", "chunk-a", "chunk-b", "chunk-c"]
        chunks = [
            {"id": 1, "content": "chunk-a", "source_start_at": "2026-12-13T01:00:00Z", "daily_summary_id": 7},
            {"id": 2, "content": "chunk-b", "source_start_at": "2026-12-13T02:00:00Z", "daily_summary_id": 7},
            {"id": 3, "content": "chunk-c", "source_start_at": "2026-12-14T01:00:00Z", "daily_summary_id": None},
        ]
        daily = [{"id": 7, "summary_date": "2026-12-13", "title": "一天", "content": "正式摘要"}]
        result = select_runtime_summary_parts(parts, chunks, daily)
        self.assertEqual(result["parts"], ["legacy", "【2026-12-13】一天\n正式摘要", "chunk-c"])
        self.assertEqual(result["legacy_prefix_count"], 1)
        self.assertEqual(result["finalized_daily_summary_count"], 1)
        self.assertEqual(result["active_summary_chunk_count"], 1)
        self.assertFalse(result["fallback"])

    def test_strict_suffix_mismatch_falls_back_without_daily_injection(self):
        result = select_runtime_summary_parts(
            ["legacy", "edited chunk"],
            [{"id": 1, "content": "original chunk", "source_start_at": "2026-12-13", "daily_summary_id": 7}],
            [{"id": 7, "summary_date": "2026-12-13", "content": "must not appear"}],
        )
        self.assertEqual(result["parts"], ["legacy", "edited chunk"])
        self.assertTrue(result["fallback"])
        self.assertEqual(result["fallback_reason"], "strict_suffix_mismatch")
        self.assertNotIn("must not appear", "\n".join(result["parts"]))

    def test_largest_matching_tail_preserves_untracked_legacy_prefix(self):
        result = select_runtime_summary_parts(
            ["legacy one", "legacy two", "tracked"],
            [{"id": 3, "content": "tracked", "source_start_at": "2026-12-14", "daily_summary_id": None}],
            [],
        )
        self.assertEqual(result["parts"], ["legacy one", "legacy two", "tracked"])
        self.assertEqual(result["legacy_prefix_count"], 2)
        self.assertEqual(result["traceable_suffix_count"], 1)

    def test_finalized_days_outside_recent_window_do_not_fall_back_to_chunks(self):
        from datetime import date
        result = select_runtime_summary_parts(
            ["legacy", "old chunk", "new chunk"],
            [
                {"id": 1, "content": "old chunk", "source_start_at": "2026-12-01", "daily_summary_id": 1},
                {"id": 2, "content": "new chunk", "source_start_at": "2026-12-15", "daily_summary_id": None},
            ],
            [{"id": 1, "summary_date": "2026-12-01", "content": "old daily"}],
            recent_days=2, today=date(2026, 12, 15),
        )
        self.assertEqual(result["parts"], ["legacy", "new chunk"])
        self.assertTrue(any(item["reason"] == "outside_recent_window" for item in result["omitted"]))


if __name__ == "__main__":
    unittest.main()
