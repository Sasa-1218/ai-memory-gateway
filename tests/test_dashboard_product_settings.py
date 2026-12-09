"""Regression coverage for Dashboard-managed product policy settings."""
import os
from pathlib import Path
import unittest
from unittest.mock import AsyncMock, patch

import main


ROOT = Path(__file__).resolve().parents[1]


class FakeRequest:
    def __init__(self, payload):
        self.payload = payload

    async def json(self):
        return dict(self.payload)


class DashboardProductSettingsTests(unittest.IsolatedAsyncioTestCase):
    async def test_get_preserves_intentional_zero_values(self):
        db_config = {
            "IO_CONTEXT_INGEST_INTERVAL_SECONDS": "0",
            "SHARED_RECALL_MAX_CHARS": "0",
            "SHARED_RECALL_CARD_MAX_CHARS": "0",
        }
        with patch.object(main, "get_all_gateway_config", AsyncMock(return_value=db_config)):
            result = await main.get_settings()

        self.assertEqual(result["settings"]["IO_CONTEXT_INGEST_INTERVAL_SECONDS"], 0)
        self.assertEqual(result["settings"]["SHARED_RECALL_MAX_CHARS"], 0)
        self.assertEqual(result["settings"]["SHARED_RECALL_CARD_MAX_CHARS"], 0)

    async def test_save_persists_normalized_values_and_hot_updates_runtime(self):
        keys = (
            "MEMORY_EXTRACT_ENABLED", "PUSH_MAX_PER_DAY",
            "PUSH_HARD_MINIMUM_MINUTES", "PUSH_NORMAL_MIN_MINUTES",
            "SUMMARY_ALERTS_ENABLED", "SUMMARY_ALERT_AFTER_FAILURES",
            "SUMMARY_ALERT_COOLDOWN_HOURS", "IO_CONTEXT_INGEST_INTERVAL_SECONDS",
            "CONTINUITY_AUTO_POLL_MINUTES", "CONTINUITY_AUTO_SILENCE_MINUTES",
            "EXPERIENCE_CARD_AUTO_GENERATE",
            "EXPERIENCE_CARD_AUTO_POLL_MINUTES",
            "EXPERIENCE_CARD_AUTO_SILENCE_MINUTES",
            "SHARED_RECALL_BUDGET_ENABLED",
            "SHARED_RECALL_MAX_CHARS", "SHARED_RECALL_CARD_MAX_CHARS",
        )
        original = {key: getattr(main, key) for key in keys}
        writer = AsyncMock()
        payload = {
            "MEMORY_EXTRACT_ENABLED": False,
            "PUSH_MAX_PER_DAY": 8,
            "PUSH_HARD_MINIMUM_MINUTES": 180,
            "PUSH_NORMAL_MIN_MINUTES": 60,
            "SUMMARY_ALERTS_ENABLED": False,
            "SUMMARY_ALERT_AFTER_FAILURES": 4,
            "SUMMARY_ALERT_COOLDOWN_HOURS": 12,
            "IO_CONTEXT_INGEST_INTERVAL_SECONDS": 0,
            "CONTINUITY_AUTO_POLL_MINUTES": 360,
            "CONTINUITY_AUTO_SILENCE_MINUTES": 45,
            "EXPERIENCE_CARD_AUTO_GENERATE": True,
            "EXPERIENCE_CARD_AUTO_POLL_MINUTES": 720,
            "EXPERIENCE_CARD_AUTO_SILENCE_MINUTES": 90,
            "SHARED_RECALL_BUDGET_ENABLED": True,
            "SHARED_RECALL_MAX_CHARS": 1000,
            "SHARED_RECALL_CARD_MAX_CHARS": 500,
        }
        try:
            with patch.object(main, "set_gateway_config", writer), patch.dict(os.environ, {}, clear=False):
                result = await main.save_settings(FakeRequest(payload))

            self.assertEqual(result["status"], "ok")
            self.assertEqual(main.PUSH_NORMAL_MIN_MINUTES, 180)
            self.assertEqual(main.SHARED_RECALL_CARD_MAX_CHARS, 200)
            self.assertFalse(main.MEMORY_EXTRACT_ENABLED)
            self.assertTrue(main.EXPERIENCE_CARD_AUTO_GENERATE)
            self.assertTrue(main.SHARED_RECALL_BUDGET_ENABLED)
            writer.assert_any_await("PUSH_NORMAL_MIN_MINUTES", "180")
            writer.assert_any_await("SHARED_RECALL_CARD_MAX_CHARS", "200")
            writer.assert_any_await("IO_CONTEXT_INGEST_INTERVAL_SECONDS", "0")
        finally:
            for key, value in original.items():
                setattr(main, key, value)

    async def test_partial_save_does_not_reset_unsubmitted_settings(self):
        writer = AsyncMock()
        original = main.PUSH_MAX_PER_DAY
        try:
            with patch.object(main, "set_gateway_config", writer):
                result = await main.save_settings(FakeRequest({"PUSH_MAX_PER_DAY": 6}))
            self.assertEqual(result["updated"], ["PUSH_MAX_PER_DAY"])
            writer.assert_awaited_once_with("PUSH_MAX_PER_DAY", "6")
        finally:
            main.PUSH_MAX_PER_DAY = original

    def test_restart_restore_applies_product_values_and_invariants(self):
        keys = (
            "MEMORY_EXTRACT_ENABLED", "PUSH_MAX_PER_DAY",
            "PUSH_HARD_MINIMUM_MINUTES", "PUSH_NORMAL_MIN_MINUTES",
            "SUMMARY_ALERTS_ENABLED", "SUMMARY_ALERT_AFTER_FAILURES",
            "SUMMARY_ALERT_COOLDOWN_HOURS", "IO_CONTEXT_INGEST_INTERVAL_SECONDS",
            "CONTINUITY_AUTO_POLL_MINUTES", "CONTINUITY_AUTO_SILENCE_MINUTES",
            "EXPERIENCE_CARD_AUTO_GENERATE",
            "EXPERIENCE_CARD_AUTO_POLL_MINUTES",
            "EXPERIENCE_CARD_AUTO_SILENCE_MINUTES",
            "SHARED_RECALL_BUDGET_ENABLED",
            "SHARED_RECALL_MAX_CHARS", "SHARED_RECALL_CARD_MAX_CHARS",
        )
        original = {key: getattr(main, key) for key in keys}
        try:
            main.EXPERIENCE_CARD_AUTO_GENERATE = False
            main.SHARED_RECALL_BUDGET_ENABLED = False
            restored = main._restore_dashboard_product_settings({
                "MEMORY_EXTRACT_ENABLED": "false",
                "PUSH_MAX_PER_DAY": "9",
                "PUSH_HARD_MINIMUM_MINUTES": "240",
                "PUSH_NORMAL_MIN_MINUTES": "60",
                "SUMMARY_ALERTS_ENABLED": "false",
                "SUMMARY_ALERT_AFTER_FAILURES": "5",
                "SUMMARY_ALERT_COOLDOWN_HOURS": "24",
                "IO_CONTEXT_INGEST_INTERVAL_SECONDS": "0",
                "CONTINUITY_AUTO_POLL_MINUTES": "720",
                "CONTINUITY_AUTO_SILENCE_MINUTES": "60",
                "EXPERIENCE_CARD_AUTO_GENERATE": "true",
                "EXPERIENCE_CARD_AUTO_POLL_MINUTES": "360",
                "EXPERIENCE_CARD_AUTO_SILENCE_MINUTES": "120",
                "SHARED_RECALL_BUDGET_ENABLED": "true",
                "SHARED_RECALL_MAX_CHARS": "1000",
                "SHARED_RECALL_CARD_MAX_CHARS": "500",
            })
            self.assertIn("PUSH_MAX_PER_DAY", restored)
            self.assertEqual(main.PUSH_MAX_PER_DAY, 9)
            self.assertEqual(main.PUSH_NORMAL_MIN_MINUTES, 240)
            self.assertEqual(main.SHARED_RECALL_CARD_MAX_CHARS, 200)
            self.assertEqual(main.IO_CONTEXT_INGEST_INTERVAL_SECONDS, 0)
            self.assertFalse(main.SUMMARY_ALERTS_ENABLED)
            self.assertTrue(main.EXPERIENCE_CARD_AUTO_GENERATE)
            self.assertTrue(main.SHARED_RECALL_BUDGET_ENABLED)
        finally:
            for key, value in original.items():
                setattr(main, key, value)

    def test_dashboard_exposes_only_product_controls(self):
        html = (ROOT / "templates" / "dashboard.html").read_text(encoding="utf-8")
        script = (ROOT / "static" / "js" / "dashboard.js").read_text(encoding="utf-8")
        for setting_id in (
            "set-PUSH_MAX_PER_DAY", "set-PUSH_HARD_MINIMUM_MINUTES",
            "set-PUSH_NORMAL_MIN_MINUTES", "set-MEMORY_EXTRACT_ENABLED",
            "set-SUMMARY_ALERTS_ENABLED", "set-SUMMARY_ALERT_AFTER_FAILURES",
            "set-SUMMARY_ALERT_COOLDOWN_HOURS", "set-CONTINUITY_AUTO_POLL_MINUTES",
            "set-CONTINUITY_AUTO_SILENCE_MINUTES", "set-IO_CONTEXT_INGEST_INTERVAL_SECONDS",
            "set-EXPERIENCE_CARD_AUTO_POLL_MINUTES",
            "set-EXPERIENCE_CARD_AUTO_SILENCE_MINUTES",
            "set-SHARED_RECALL_MAX_CHARS", "set-SHARED_RECALL_CARD_MAX_CHARS",
        ):
            self.assertIn(f'id="{setting_id}"', html)
        for internal_id in (
            "set-CONTINUITY_AUTO_BATCH_LIMIT",
            "set-EXPERIENCE_CARD_AUTO_BATCH_LIMIT",
            "set-EXPERIENCE_RECALL_MAX_CARDS",
        ):
            self.assertNotIn(f'id="{internal_id}"', html)
        self.assertIn("if (!_settingsLoaded)", script)
        self.assertIn("await loadSettings();", script)


if __name__ == "__main__":
    unittest.main()
