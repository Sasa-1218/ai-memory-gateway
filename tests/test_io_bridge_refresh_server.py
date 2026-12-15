import importlib.util
import subprocess
import unittest
from pathlib import Path
from unittest.mock import patch


PATH = Path(__file__).resolve().parents[1] / "ops" / "io_bridge_refresh_server.py"
SPEC = importlib.util.spec_from_file_location("io_bridge_refresh_server", PATH)
SERVER = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(SERVER)


class IoBridgeRefreshServerTests(unittest.TestCase):
    def test_secret_comparison_and_date_validation(self):
        self.assertTrue(SERVER.authorized("same", "same"))
        self.assertFalse(SERVER.authorized("wrong", "same"))
        self.assertEqual(SERVER.valid_target_date("2026-12-15"), "2026-12-15")
        with self.assertRaises(ValueError):
            SERVER.valid_target_date("15/12/2026")

    def test_one_shot_response_never_contains_stdout_or_secret(self):
        completed = subprocess.CompletedProcess(["bridge"], 0, stdout="private payload", stderr="secret")
        with patch.object(SERVER.subprocess, "run", return_value=completed):
            self.assertEqual(SERVER.run_one_shot(["bridge"]), {"ok": True, "status": 200})

    def test_failure_is_sanitized(self):
        completed = subprocess.CompletedProcess(["bridge"], 1, stdout="private payload", stderr="secret")
        with patch.object(SERVER.subprocess, "run", return_value=completed):
            result = SERVER.run_one_shot(["bridge"])
        self.assertEqual(result["status"], 502)
        self.assertNotIn("private", str(result))
        self.assertNotIn("secret", str(result))


if __name__ == "__main__":
    unittest.main()
