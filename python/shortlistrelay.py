"""Read-only ShortlistRelay client. Python 3.10+, standard library."""
import json
import math
import re
from urllib.error import HTTPError
from urllib.parse import urlencode
from urllib.request import Request, urlopen

BASE = "https://shortlistrelay.com/api/v1/"


class APIError(RuntimeError):
    def __init__(self, status, retry_after=None):
        self.status = status
        self.retry_after = retry_after
        super().__init__(f"ShortlistRelay returned HTTP {status}")


def _get(path, **params):
    url = BASE + path + ("?" + urlencode(params) if params else "")
    try:
        with urlopen(Request(url, headers={"Accept": "application/json",
                                          "User-Agent": "ShortlistRelay-Python/0.1"}), timeout=15) as r:
            return json.load(r)
    except HTTPError as exc:
        raise APIError(exc.code, exc.headers.get("Retry-After")) from exc


def _id(value):
    if not isinstance(value, str) or not re.fullmatch("[a-z0-9-]{1,64}", value):
        raise ValueError("Expected a public offer or plan identifier")
    return value


def search(*, market=None, model=None, provider_id=None, limit=15, cursor=None):
    if type(limit) is not int or not 1 <= limit <= 25:
        raise ValueError("limit must be an integer from 1 to 25")
    if market is not None and not re.fullmatch("[A-Z]{2}", market):
        raise ValueError("Use an uppercase two-letter market")
    params = dict(market=market, model=model, provider_id=provider_id, limit=limit, cursor=cursor)
    return _get("offers", **{k: v for k, v in params.items() if v is not None})


def offer(cost_id):
    return _get("offers/" + _id(cost_id))


def compare(a, b):
    if a == b:
        raise ValueError("Choose different offers")
    return _get("compare", a=_id(a), b=_id(b))


def estimate(plan_id, quantity):
    if type(quantity) is not int or quantity <= 0:
        raise ValueError("Quantity must be a positive integer")
    return _get("estimate", plan_id=_id(plan_id), quantity=quantity)


def shortlist(offers, *, currency, unit, max_rate):
    """Filter comparable base rates locally. Preserve order and full evidence."""
    if type(max_rate) not in (int, float) or not math.isfinite(max_rate) or max_rate < 0:
        raise ValueError("Use a finite nonnegative rate ceiling")
    return [row for row in offers
            if row["currency"] == currency and row["unit"] == unit
            and type(row["rate"]) in (int, float) and 0 <= row["rate"] <= max_rate
            and row["basis"] in ("from", "published")]
