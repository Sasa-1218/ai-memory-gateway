import unittest
from contextlib import ExitStack
from unittest.mock import AsyncMock, patch

import main


class MemoryExtractionIsolationTests(unittest.IsolatedAsyncioTestCase):
    async def test_worldbook_and_previous_assistant_are_not_memory_sources(self):
        extracted = AsyncMock(return_value=[])
        with ExitStack() as stack:
            patches = {
                "MEMORY_EXTRACT_ENABLED": True,
                "MEMORY_EXTRACT_INTERVAL": 1,
                "SHADOW_MIND_RULES_ENABLED": False,
                "get_last_user_content": AsyncMock(return_value=""),
                "save_message": AsyncMock(),
                "_record_operational_success_safe": AsyncMock(),
                "get_recent_memories": AsyncMock(return_value=[]),
                "get_recent_conversation_messages": AsyncMock(return_value=[
                    {"role": "user", "content": "CURRENT_USER", "metadata": None, "created_at": None},
                    {"role": "assistant", "content": "CURRENT_ASSISTANT", "metadata": None, "created_at": None},
                ]),
                "extract_memories": extracted,
                "check_duplicate_memory": AsyncMock(return_value={
                    "is_duplicate": False,
                    "reason": None,
                    "matched_id": None,
                    "similarity": None,
                }),
                "get_all_memories_count": AsyncMock(return_value=0),
            }
            for name, value in patches.items():
                stack.enter_context(patch.object(main, name, value))

            await main.process_memories_background(
                "session",
                "CURRENT_USER",
                "CURRENT_ASSISTANT",
                "model",
                context_messages=[
                    {"role": "assistant", "content": "PREVIOUS_ASSISTANT"},
                    {"role": "assistant", "content": "WORLDBOOK_RULES"},
                    {"role": "user", "content": "CURRENT_USER"},
                ],
            )

        args, kwargs = extracted.await_args
        self.assertEqual(
            args[0],
            [
                {"role": "user", "content": "CURRENT_USER"},
                {"role": "assistant", "content": "CURRENT_ASSISTANT"},
            ],
        )
        self.assertNotIn("WORLDBOOK_RULES", str(args[0]))
        self.assertNotIn("PREVIOUS_ASSISTANT", str(args[0]))

    async def test_duplicate_candidate_is_not_saved(self):
        save_memory = AsyncMock()
        extracted = AsyncMock(return_value=[
            {"content": "Sasa很怕虫类。", "importance": 8},
        ])
        duplicate = {
            "is_duplicate": True,
            "reason": "similarity",
            "matched_id": 415,
            "similarity": 0.91,
        }

        with ExitStack() as stack:
            patches = {
                "MEMORY_EXTRACT_ENABLED": True,
                "MEMORY_EXTRACT_INTERVAL": 1,
                "SHADOW_MIND_RULES_ENABLED": False,
                "get_last_user_content": AsyncMock(return_value=""),
                "save_message": AsyncMock(),
                "_record_operational_success_safe": AsyncMock(),
                "get_recent_memories": AsyncMock(return_value=[]),
                "get_recent_conversation_messages": AsyncMock(return_value=[
                    {"role": "user", "content": "我还是很怕虫子", "metadata": None, "created_at": None},
                    {"role": "assistant", "content": "知道了", "metadata": None, "created_at": None},
                ]),
                "extract_memories": extracted,
                "check_duplicate_memory": AsyncMock(return_value=duplicate),
                "save_memory": save_memory,
                "get_all_memories_count": AsyncMock(return_value=2768),
            }
            for name, value in patches.items():
                stack.enter_context(patch.object(main, name, value))

            await main.process_memories_background(
                "session",
                "我还是很怕虫子",
                "知道了",
                "model",
                context_messages=[
                    {"role": "assistant", "content": "WORLDBOOK_RULES"},
                    {"role": "user", "content": "我还是很怕虫子"},
                ],
            )

        save_memory.assert_not_awaited()


    async def test_richer_containment_update_is_preserved(self):
        save_memory = AsyncMock()
        extracted = AsyncMock(return_value=[
            {"content": "Sasa喜欢紫色，也新确认喜欢蓝紫色。", "importance": 7},
        ])
        richer_update = {
            "is_duplicate": True,
            "reason": "containment_update",
            "matched_id": 100,
            "similarity": 0.55,
        }
        duplicate_check = AsyncMock(return_value=richer_update)

        with ExitStack() as stack:
            patches = {
                "MEMORY_EXTRACT_ENABLED": True,
                "MEMORY_EXTRACT_INTERVAL": 1,
                "SHADOW_MIND_RULES_ENABLED": False,
                "get_last_user_content": AsyncMock(return_value=""),
                "save_message": AsyncMock(),
                "_record_operational_success_safe": AsyncMock(),
                "get_recent_memories": AsyncMock(return_value=[]),
                "get_recent_conversation_messages": AsyncMock(return_value=[
                    {"role": "user", "content": "我也喜欢蓝紫色", "metadata": None, "created_at": None},
                    {"role": "assistant", "content": "记住了", "metadata": None, "created_at": None},
                ]),
                "extract_memories": extracted,
                "check_duplicate_memory": duplicate_check,
                "save_memory": save_memory,
                "get_all_memories_count": AsyncMock(return_value=2769),
            }
            for name, value in patches.items():
                stack.enter_context(patch.object(main, name, value))

            await main.process_memories_background(
                "session",
                "我也喜欢蓝紫色",
                "记住了",
                "model",
            )

        save_memory.assert_awaited_once()
        duplicate_check.assert_awaited_once_with(
            "Sasa喜欢紫色，也新确认喜欢蓝紫色。",
            threshold=0.9,
        )


if __name__ == "__main__":
    unittest.main()
