"""Bounded, process-local request diagnostics; never changes forwarded messages."""
import asyncio
import json
import time
import uuid
from datetime import datetime, timezone

MAX_STAGE_BYTES = 16 * 1024 * 1024
MAX_BUFFER_BYTES = 64 * 1024 * 1024
MAX_RECORDS = 10
TTL_SECONDS = 3 * 86400
NO_STORE = {"Cache-Control": "private, no-store, max-age=0",
            "Pragma": "no-cache", "Expires": "0", "X-Content-Type-Options": "nosniff"}

class Snapshot:
    def __init__(self, generation):
        self.id = uuid.uuid4().hex
        self.generation = generation
        self.created = time.monotonic()
        self.at = datetime.now(timezone.utc).isoformat()
        self.parts = {}
        self.omitted = {}
        self.model = ""
        self.mode = ""

    def put(self, stage, value):
        try:
            data = json.dumps(value, ensure_ascii=False, separators=(",", ":"),
                              allow_nan=False).encode("utf-8")
            if len(data) > MAX_STAGE_BYTES:
                self.omitted[stage] = "stage_exceeds_16_MiB_not_truncated"
                self.parts.pop(stage, None)
            else:
                self.parts[stage] = data
                self.omitted.pop(stage, None)
        except Exception:
            self.omitted[stage] = "serialization_failed"
            self.parts.pop(stage, None)

    def filter(self, original, retained, mode, db_count=0, db_mode=None):
        try:
            indexes = {id(m): i for i, m in enumerate(original)}
            order = [indexes[id(m)] for m in retained if id(m) in indexes]
            keep = set(order)
            decisions = []
            for i, m in enumerate(original):
                role = m.get("role")
                if i in keep:
                    if mode == "legacy":
                        reason = "legacy_retained"
                    else:
                        reason = {
                            "system": "retained_for_system_merge",
                            "user": "retained_current_user",
                            "assistant": "retained_current_tool_chain",
                            "tool": "retained_validated_tool",
                        }.get(role, "retained_other_role")
                elif role == "system":
                    reason = "system_passthrough_disabled"
                elif role == "user":
                    reason = "client_user_filtered_by_position"
                elif role == "assistant":
                    reason = "client_assistant_filtered_db_history_path"
                elif role == "tool":
                    reason = "historical_or_unvalidated_tool_filtered"
                else:
                    reason = "filtered_during_client_selection"
                decisions.append({"index": i, "role": role,
                                  "retained": i in keep, "reason": reason})
            self.put("filter", {"mode": mode, "db_history_count": db_count,
                                "db_history_mode": db_mode,
                                "retained_client_order": order,
                                "decisions": decisions})
        except Exception:
            self.omitted["filter"] = "filter_observation_failed"

    @property
    def size(self):
        return sum(len(p) for p in self.parts.values())

    def meta(self):
        return {"id": self.id, "captured_at": self.at, "model": self.model,
                "mode": self.mode, "stage_bytes": {k: len(v) for k, v in self.parts.items()},
                "omitted": dict(self.omitted),
                "status": "prepared_for_upstream_not_delivery_confirmation"}

class ContextBuffer:
    def __init__(self):
        self.records = {}
        self.timers = {}
        self.generation = 0

    def begin(self, messages):
        try:
            s = Snapshot(self.generation)
            s.put("raw", messages)
            return s
        except Exception:
            return None

    def _drop(self, key):
        self.records.pop(key, None)
        timer = self.timers.pop(key, None)
        if timer:
            timer.cancel()

    def _prune(self):
        now = time.monotonic()
        for key, s in list(self.records.items()):
            if now - s.created >= TTL_SECONDS:
                self._drop(key)
        while len(self.records) > MAX_RECORDS or sum(s.size for s in self.records.values()) > MAX_BUFFER_BYTES:
            key = min(self.records, key=lambda k: self.records[k].created)
            self._drop(key)

    def publish(self, snapshot, model, mode, messages):
        try:
            if snapshot is None or snapshot.generation != self.generation:
                return
            snapshot.model = str(model)
            snapshot.mode = str(mode)
            snapshot.put("final", messages)
            self.records[snapshot.id] = snapshot
            self._prune()
            if snapshot.id in self.records:
                try:
                    self.timers[snapshot.id] = asyncio.get_running_loop().call_later(
                        max(0, TTL_SECONDS - (time.monotonic() - snapshot.created)),
                        self._drop, snapshot.id)
                except RuntimeError:
                    pass
        except Exception:
            # Diagnostics must never stop a chat request.
            return

    def list(self):
        self._prune()
        return [s.meta() for s in sorted(self.records.values(), key=lambda s: s.created, reverse=True)]

    def get(self, key):
        self._prune()
        return self.records.get(key)

    def clear(self):
        self.generation += 1
        for key in list(self.records):
            self._drop(key)

buffer = ContextBuffer()
