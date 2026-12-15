#!/usr/bin/env python3
"""Isolated candidate HTTP wrapper for the existing one-shot IO bridge.

This file is not deployed automatically.  It intentionally returns only
status metadata and never the perception payload or either secret.
"""
from __future__ import annotations

import hmac
import json
import os
import subprocess
import threading
from datetime import date
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer


BRIDGE_COMMAND = os.getenv(
    "IO_BRIDGE_COMMAND",
    "/usr/bin/python3 /home/ubuntu/io-perception-bridge/bridge.py",
).split()
REFRESH_SECRET = os.getenv("IO_BRIDGE_REFRESH_SECRET", "")
_refresh_lock = threading.Lock()


def valid_target_date(value: object) -> str:
    text = str(value or "")
    date.fromisoformat(text)
    return text


def authorized(provided: str, expected: str = REFRESH_SECRET) -> bool:
    return bool(provided and expected) and hmac.compare_digest(provided, expected)


def run_one_shot(command=None, timeout: int = 125) -> dict:
    completed = subprocess.run(
        command or BRIDGE_COMMAND, text=True, capture_output=True,
        timeout=timeout, check=False,
    )
    if completed.returncode:
        return {"ok": False, "status": 502, "error": "bridge_command_failed"}
    return {"ok": True, "status": 200}


class RefreshHandler(BaseHTTPRequestHandler):
    server_version = "rora-io-refresh/1"

    def _json(self, status: int, payload: dict) -> None:
        body = json.dumps(payload, separators=(",", ":")).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_POST(self):  # noqa: N802 - BaseHTTPRequestHandler API
        if self.path != "/refresh":
            self._json(404, {"ok": False, "error": "not_found"})
            return
        if not authorized(self.headers.get("X-IO-Bridge-Key", "")):
            self._json(401, {"ok": False, "error": "unauthorized"})
            return
        try:
            length = min(int(self.headers.get("Content-Length", "0")), 4096)
            payload = json.loads(self.rfile.read(length) or b"{}")
            target = valid_target_date(payload.get("target_date"))
        except (ValueError, json.JSONDecodeError):
            self._json(400, {"ok": False, "error": "valid_target_date_required"})
            return
        if not _refresh_lock.acquire(blocking=False):
            self._json(409, {"ok": False, "error": "refresh_already_running"})
            return
        try:
            try:
                result = run_one_shot()
            except subprocess.TimeoutExpired:
                result = {"ok": False, "status": 504, "error": "bridge_timeout"}
            self._json(result.pop("status"), {**result, "target_date": target})
        finally:
            _refresh_lock.release()

    def log_message(self, fmt, *args):
        print("[io-refresh] " + (fmt % args), flush=True)


def main() -> None:
    host = os.getenv("IO_BRIDGE_REFRESH_HOST", "127.0.0.1")
    port = int(os.getenv("IO_BRIDGE_REFRESH_PORT", "8765"))
    if not REFRESH_SECRET:
        raise RuntimeError("missing_env:IO_BRIDGE_REFRESH_SECRET")
    ThreadingHTTPServer((host, port), RefreshHandler).serve_forever()


if __name__ == "__main__":
    main()
