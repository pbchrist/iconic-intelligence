"""Semantic inference health regression: a token loop must not be healthy."""
import unittest
from unittest.mock import patch
import server


class SemanticHealthProbe(unittest.TestCase):
    def test_exact_canary_success(self):
        m = server.Model()
        with patch.object(m, "stream", return_value=iter([("token", "PE"), ("token", "ACH"), ("usage", 2)])):
            self.assertTrue(m.health_probe("PEACH"))

    def test_degenerate_digit_stream_rejected(self):
        m = server.Model()
        with patch.object(m, "stream", return_value=iter([("token", "4")] * 12)):
            self.assertFalse(m.health_probe("PEACH"))

    def test_wrong_nonempty_and_empty_rejected(self):
        for stream in ([("token", "OK")], [("token", "PEACHPEACH")], [("thinking", None)], []):
            with self.subTest(stream=stream):
                m = server.Model()
                with patch.object(m, "stream", return_value=iter(stream)):
                    self.assertFalse(m.health_probe("PEACH"))


if __name__ == "__main__":
    unittest.main()
