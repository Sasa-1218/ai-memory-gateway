import unittest
import sys
import types
from datetime import date

_original_database = sys.modules.get("database")
sys.modules["database"] = types.SimpleNamespace()
from calendar_content import _as_date, _pool_hash
if _original_database is None:
    del sys.modules["database"]
else:
    sys.modules["database"] = _original_database


class CalendarContentUnitTests(unittest.TestCase):
    def test_date_parser_is_strict_and_safe(self):
        self.assertEqual(_as_date("2026-12-03"), date(2026, 12, 3))
        self.assertIsNone(_as_date("12/03/2026"))
        self.assertIsNone(_as_date(""))

    def test_pool_hash_is_order_stable_and_change_sensitive(self):
        self.assertEqual(_pool_hash([1, 2, 3]), _pool_hash([1, 2, 3]))
        self.assertNotEqual(_pool_hash([1, 2, 3]), _pool_hash([3, 2, 1]))


if __name__ == "__main__":
    unittest.main()

