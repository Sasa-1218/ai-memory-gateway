import pathlib
import unittest


ROOT = pathlib.Path(__file__).resolve().parents[1]


class DashboardProductMergeTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.html = (ROOT / "templates" / "dashboard.html").read_text(encoding="utf-8")
        cls.script = (ROOT / "static" / "js" / "dashboard.js").read_text(encoding="utf-8")
        cls.main = (ROOT / "main.py").read_text(encoding="utf-8")

    def test_product_layout_uses_real_dashboard_containers(self):
        for element_id in (
            "continuityCalendar", "continuityDayEntries", "topicList", "todoList",
            "continuityContextCard", "continuityContextLegend", "continuityContextUsage",
        ):
            self.assertIn(f'id="{element_id}"', self.html)
        self.assertIn("RORA · MEMORY GARDEN", self.html)
        self.assertNotIn("20,708", self.html)
        self.assertIn(".summary-settings{display:grid;grid-template-columns:1fr 1fr", self.html)
        self.assertIn(".summary-settings label.summary-status,.summary-settings>.btn{grid-column:1/-1}", self.html)

    def test_product_context_reads_existing_diagnostic_api(self):
        self.assertIn("async function loadContinuityContextDashboard()", self.script)
        self.assertIn("continuityJson('/api/outbound-diagnostic')", self.script)
        self.assertIn("item.context_ledger", self.script)
        self.assertIn("item.provider_usage", self.script)
        self.assertIn("item.hash_chain", self.script)

    def test_prompt_ui_uses_protected_flow_only(self):
        self.assertNotIn('id="set-systemPrompt"', self.html)
        self.assertNotIn("payload.systemPrompt", self.script)
        for endpoint in (
            "/api/system-prompt/personality-core/preview",
            "/api/system-prompt/personality-core/apply",
            "/api/system-prompt/personality-core/snapshots",
            "/api/system-prompt/personality-core/rollback",
        ):
            self.assertIn(endpoint, self.script)
        self.assertIn("system_prompt_requires_preview_cas_snapshot_flow", self.main)


if __name__ == "__main__":
    unittest.main()
