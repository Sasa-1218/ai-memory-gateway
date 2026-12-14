import re
import sys
import types
import unittest
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
_original_database = sys.modules.get("database")
sys.modules["database"] = types.SimpleNamespace()
from rora_product import (  # noqa: E402
    DIARY_PROMPT_NEXT_DAY,
    DIARY_PROMPT_SAME_DAY,
    parse_migration_text,
)
if _original_database is None:
    del sys.modules["database"]
else:
    sys.modules["database"] = _original_database


class ProductPromptAndMigrationTests(unittest.TestCase):
    def test_diary_prompts_keep_specified_perspective_and_source_guard(self):
        for prompt in (DIARY_PROMPT_SAME_DAY, DIARY_PROMPT_NEXT_DAY):
            self.assertIn("你是 {{char}}", prompt)
            self.assertIn("日记是回到原文的索引，不是原文的替代品", prompt)
            self.assertIn("不要输出 JSON", prompt)
        self.assertIn("今天已经结束的一段连续对话", DIARY_PROMPT_SAME_DAY)
        self.assertIn("属于你的日记", DIARY_PROMPT_NEXT_DAY)

    def test_migration_preview_deduplicates_without_inventing_sources(self):
        report = parse_migration_text("diaries", """{"items":[
          {"date_start":"2026-12-01","content":"真实内容"},
          {"date_start":"2026-12-01","content":"真实内容"},
          {"date_start":"bad","content":"无法解析"}
        ]}""", "old-diary.json")
        self.assertEqual(report["recognized"], 1)
        self.assertEqual(report["duplicates_in_source"], 1)
        self.assertEqual(report["unparseable"], 1)
        self.assertEqual(report["date_start"], "2026-12-01")
        self.assertEqual(report["plan"]["items"][0]["source_status"], "imported")
        self.assertEqual(report["plan"]["items"][0]["source_message_ids"], [])


class DashboardProductContractTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.html = (ROOT / "templates/dashboard.html").read_text(encoding="utf-8")
        cls.js = (ROOT / "static/js/dashboard.js").read_text(encoding="utf-8")
        cls.main = (ROOT / "main.py").read_text(encoding="utf-8")

    def test_settings_have_one_canonical_category(self):
        groups = re.findall(r'data-settings-group="([^"]+)"', self.html)
        self.assertTrue(groups)
        self.assertTrue(all(" " not in group for group in groups))
        for label in ("聊天与模型", "记忆与上下文", "摘要与日记", "日历与长期资料",
                      "生活感知 IO", "客户端兼容", "系统保护", "高级 / 调试"):
            self.assertIn(label, self.html)
        self.assertNotIn('id="set-SHADOW_MIND_RULES_ENABLED"', self.html)

    def test_calendar_source_and_version_ui_are_real_controls(self):
        for marker in ("calendarLayerDiary", "sourceViewerModal", "versionDrawerModal",
                       "organizerProgressPanel", "calendarContentFile"):
            self.assertIn(marker, self.html)
        version_body = self.js[self.js.index("async function showContinuityVersions"):
                               self.js.index("async function runContinuityOrganizerNow")]
        self.assertNotIn("prompt(", version_body)
        self.assertIn("openSourceViewer", self.js)

    def test_background_polling_is_visibility_scoped(self):
        self.assertIn("if(document.hidden) return", self.js)
        self.assertEqual(self.js.count("setInterval("), 3)  # one dashboard + two bounded job pollers
        self.assertIn("loadContinuityCore", self.js)
        self.assertIn("loadContinuitySide", self.js)
        self.assertIn("_calendarLoadedRanges", self.js)
        self.assertIn("!force&&_calendarLoadedRanges[_calendarLayer]===rangeKey", self.js)

    def test_io_snapshot_ui_preserves_partial_and_failed_refresh_state(self):
        self.assertIn("_ioSecondaryValue", self.js)
        self.assertIn("_ioUpdateLabel", self.js)
        self.assertIn("loadIoContextTrail().finally(() => selectIoSnapshotOffset(0))", self.js)
        self.assertIn("今天尚未收到", self.js)
        self.assertIn("if(!grid.children.length)", self.js)

    def test_product_routes_cover_traceable_workflow(self):
        for route in (
            "/api/product/daily-summaries/generate",
            "/api/product/diary/preview",
            "/api/product/diary/generate",
            "/api/product/organizer-tasks/reorder",
            "/api/product/sources/{kind}/{object_id}",
            "/api/product/topic-todo-candidates/preview",
            "/api/product/migrations/{batch_id}/apply",
            "/api/product/migrations/{batch_id}/rollback",
            "/api/product/io/refresh",
        ):
            self.assertIn(route, self.main)

    def test_organizer_drag_and_topic_evidence_are_product_controls(self):
        self.assertIn("startOrganizerDrag", self.js)
        self.assertIn("dropOrganizerTask", self.js)
        self.assertIn("topic-evidence", self.js)
        self.assertIn("AI 推断（可能不准）", self.js)
        self.assertNotIn('data-section="shadow-mind"', self.html)


if __name__ == "__main__":
    unittest.main()
