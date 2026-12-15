import unittest

import memory_consolidator


class SafeMemoryConsolidatorTests(unittest.TestCase):
    def setUp(self):
        self.memories = [
            {
                "id": 1,
                "content": "Sasa明确说喜欢紫色。",
                "importance": 9,
                "layer": 1,
                "title": "",
                "created_at": None,
                "event_date": None,
            },
            {
                "id": 2,
                "content": "Sasa后来补充也喜欢蓝紫色。",
                "importance": 5,
                "layer": 1,
                "title": "",
                "created_at": None,
                "event_date": None,
            },
        ]

    def test_missing_source_id_is_rejected(self):
        with self.assertRaises(memory_consolidator.ConsolidationCoverageError):
            memory_consolidator._normalize_drafts(
                [{
                    "title": "颜色偏好",
                    "content": "Sasa喜欢紫色。",
                    "importance": 6,
                    "source_ids": [1],
                }],
                self.memories,
            )

    def test_duplicate_source_id_is_rejected(self):
        with self.assertRaises(memory_consolidator.ConsolidationCoverageError):
            memory_consolidator._normalize_drafts(
                [
                    {
                        "title": "颜色偏好A",
                        "content": "A",
                        "importance": 6,
                        "source_ids": [1],
                    },
                    {
                        "title": "颜色偏好B",
                        "content": "B",
                        "importance": 6,
                        "source_ids": [1, 2],
                    },
                ],
                self.memories,
            )

    def test_importance_floor_preserves_highest_source(self):
        drafts = memory_consolidator._normalize_drafts(
            [{
                "title": "颜色偏好",
                "content": "Sasa喜欢紫色，也喜欢蓝紫色。",
                "importance": 4,
                "source_ids": [1, 2],
            }],
            self.memories,
        )
        self.assertEqual(drafts[0]["source_importance_max"], 9)
        self.assertEqual(drafts[0]["importance"], 4)
        self.assertEqual(drafts[0]["final_importance"], 9)

    def test_existing_event_can_raise_output_layer(self):
        memories = [dict(self.memories[0], layer=2), self.memories[1]]
        drafts = memory_consolidator._normalize_drafts(
            [{
                "title": "更新事件",
                "content": "合并后的事件",
                "importance": 5,
                "source_ids": [1, 2],
            }],
            memories,
        )
        self.assertEqual(drafts[0]["layer"], 2)


if __name__ == "__main__":
    unittest.main()
