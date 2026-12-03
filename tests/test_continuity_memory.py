import unittest
import sys
import types
from unittest.mock import AsyncMock, patch

_original_database = sys.modules.get("database")
sys.modules["database"] = types.SimpleNamespace()
from continuity_memory import (
    parse_explicit_dated_summary_sections, diary_source_hash,
    build_continuity_context_diagnostics,
)
if _original_database is None:
    del sys.modules["database"]
else:
    sys.modules["database"] = _original_database

class ContinuityParserTests(unittest.TestCase):
    def test_only_explicit_dated_headings_are_imported(self):
        parts=["""前言不会被猜日期
### 2026-12-01｜做饭
今天做了菜。

### 2026-12-02 至 12-03｜跨日事情
事情持续到第二天。
"""]
        rows=parse_explicit_dated_summary_sections(parts)
        self.assertEqual(len(rows),2)
        self.assertEqual(rows[0]["date_start"],"2026-12-01")
        self.assertEqual(rows[0]["date_end"],"2026-12-01")
        self.assertEqual(rows[1]["date_start"],"2026-12-02")
        self.assertEqual(rows[1]["date_end"],"2026-12-03")
        self.assertEqual(rows[0]["source_message_ids"],[])
        self.assertNotIn("前言",rows[0]["content"])

    def test_bracketed_summary_format_is_imported(self):
        parts=["""【2026-12-03】网关与摘要日历

把摘要按日期连续整理，并保留最近几天给聊天自动读取。

【2026-12-04 至 2026-12-05】跨日事项

一件事情持续了两天。
"""]
        rows=parse_explicit_dated_summary_sections(parts)
        self.assertEqual(len(rows),2)
        self.assertEqual(rows[0]["date_start"],"2026-12-03")
        self.assertEqual(rows[0]["date_end"],"2026-12-03")
        self.assertEqual(rows[0]["title"],"网关与摘要日历")
        self.assertEqual(rows[1]["date_start"],"2026-12-04")
        self.assertEqual(rows[1]["date_end"],"2026-12-05")
        self.assertEqual(rows[1]["title"],"跨日事项")

    def test_hash_is_deterministic_and_session_scoped(self):
        item={"date_start":"2026-12-01","date_end":"2026-12-01","heading":"h","content":"c"}
        self.assertEqual(diary_source_hash("a",item),diary_source_hash("a",item))
        self.assertNotEqual(diary_source_hash("a",item),diary_source_hash("b",item))


class ContinuityWindowTests(unittest.IsolatedAsyncioTestCase):
    async def test_recent_two_days_is_exactly_two_beijing_calendar_days(self):
        captured = {}

        async def fake_diaries(start, end, limit):
            captured.update(start=start, end=end, limit=limit)
            return []

        with patch("continuity_memory.list_diary_entries", side_effect=fake_diaries), \
             patch("continuity_memory.list_topic_cards", new=AsyncMock(return_value=[])), \
             patch("continuity_memory.list_todos", new=AsyncMock(return_value=[])):
            result = await build_continuity_context_diagnostics(2, 3500, True, True)

        self.assertEqual((captured["end"] - captured["start"]).days, 1)
        self.assertEqual(result["requested_days"], 2)
        self.assertEqual(result["estimated_tokens"], 0)

    async def test_preview_reports_selected_dates_and_budget_omissions(self):
        summaries = [
            {"id": 1, "date_start": "2026-12-02", "date_end": "2026-12-02", "title": "短", "content": "内容"},
            {"id": 2, "date_start": "2026-12-03", "date_end": "2026-12-03", "title": "长", "content": "很长" * 200},
        ]
        with patch("continuity_memory.list_diary_entries", new=AsyncMock(return_value=summaries)), \
             patch("continuity_memory.list_topic_cards", new=AsyncMock(return_value=[])), \
             patch("continuity_memory.list_todos", new=AsyncMock(return_value=[])):
            result = await build_continuity_context_diagnostics(2, 150, True, True)

        self.assertIn("2026-12-02", result["included_dates"])
        self.assertTrue(any(x["id"] == 2 and x["reason"] == "character_budget" for x in result["omitted"]))
        self.assertGreater(result["estimated_tokens"], 0)

if __name__=="__main__": unittest.main()
