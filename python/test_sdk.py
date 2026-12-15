import io
import unittest
from unittest.mock import patch
from urllib.error import HTTPError
import shortlistrelay as sr


class TestClient(unittest.TestCase):
    def test_filter(self):
        row = dict(currency="JPY", unit="month", rate=100, basis="from")
        rows = [row, dict(row, rate=None), dict(row, unit="day"),
                dict(row, currency="USD"), dict(row, rate=101), dict(row, basis="example")]
        self.assertEqual(sr.shortlist(rows, currency="JPY", unit="month", max_rate=100), [row])

    def test_query(self):
        with patch.object(sr, "urlopen", return_value=io.BytesIO(b'{"offers":[]}')) as get:
            sr.search(market="JP", cursor="abc_1", limit=1)
            self.assertEqual(get.call_args.args[0].full_url, sr.BASE + "offers?market=JP&limit=1&cursor=abc_1")

    def test_validation(self):
        for call in (lambda: sr.offer("../a"), lambda: sr.estimate("sukima-1", 0),
                     lambda: sr.compare("a", "a"), lambda: sr.search(limit=26)):
            self.assertRaises(ValueError, call)

    def test_retry_after(self):
        with patch.object(sr, "urlopen", side_effect=HTTPError("", 429, "", {"Retry-After": "10"}, None)):
            with self.assertRaises(sr.APIError) as ctx:
                sr.offer("sukima-1")
            self.assertEqual((ctx.exception.status, ctx.exception.retry_after), (429, "10"))


if __name__ == "__main__":
    unittest.main()
