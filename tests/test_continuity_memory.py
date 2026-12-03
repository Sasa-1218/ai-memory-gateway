import unittest
from continuity_memory import parse_explicit_dated_summary_sections, diary_source_hash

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

if __name__=="__main__": unittest.main()
