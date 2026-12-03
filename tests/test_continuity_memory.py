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

    def test_hash_is_deterministic_and_session_scoped(self):
        item={"date_start":"2026-12-01","date_end":"2026-12-01","heading":"h","content":"c"}
        self.assertEqual(diary_source_hash("a",item),diary_source_hash("a",item))
        self.assertNotEqual(diary_source_hash("a",item),diary_source_hash("b",item))

if __name__=="__main__": unittest.main()
