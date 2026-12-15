import ast
import unittest
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]


class ProductChainContractTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.main = (ROOT / "main.py").read_text(encoding="utf-8")
        cls.html = (ROOT / "templates/dashboard.html").read_text(encoding="utf-8")
        cls.js = (ROOT / "static/js/dashboard.js").read_text(encoding="utf-8")
        ast.parse(cls.main)

    def test_main_summary_request_overrides_old_text_with_chunk_prompt(self):
        function = self.main[self.main.index("async def generate_summary"):self.main.index("async def fold_summary_parts")]
        last_assignment = function.rfind("prompt = f")
        request = function.index('"messages": [{"role": "user", "content": prompt}]')
        self.assertIn("SUMMARY_CHUNK_PROMPT", function[last_assignment:request])
        self.assertLess(last_assignment, request)

    def test_rotation_does_not_auto_import_diary(self):
        rotation = self.main[self.main.index("async def build_partitioned_messages"):self.main.index("async def ", self.main.index("async def build_partitioned_messages") + 20)]
        self.assertNotIn("import_explicit_summary_sections", rotation)

    def test_old_push_is_product_gated_and_hidden(self):
        self.assertIn("not LEGACY_PUSH_PRODUCT_APPROVED or not PUSH_TRIGGER_ENABLED", self.main)
        self.assertNotIn('id="set-PUSH_TRIGGER_ENABLED"', self.html)
        self.assertNotIn("'PUSH_TRIGGER_ENABLED'", self.js[self.js.index("const _SETTINGS_FIELDS"):])

    def test_diary_selector_and_date_aware_mode_exist(self):
        self.assertIn('id="candidateDiaryId" class="input"', self.html)
        self.assertIn('id="candidateDiarySearch"', self.html)
        self.assertNotIn('id="candidateDiaryId" type="number"', self.html)
        self.assertIn("ymd===_beijingTodayYmd()?'same_day':'next_day'", self.js)

    def test_topic_todo_automation_no_longer_queues_diary(self):
        block = self.main[self.main.index("async def _continuity_auto_tick"):
                          self.main.index("def _scheduled_time_reached")]
        self.assertNotIn("ensure_previous_day_diary_task", block)
        product = self.main[self.main.index("async def _product_organizer_auto_tick"):
                            self.main.index("async def _product_organizer_auto_loop")]
        self.assertIn("DAILY_SUMMARY_AUTO_ENABLED", product)
        self.assertIn("DIARY_AUTO_ENABLED", product)


if __name__ == "__main__":
    unittest.main()
