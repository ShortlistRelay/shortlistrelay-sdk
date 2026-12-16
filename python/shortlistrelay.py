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


def outcomes(*, cost_usd, months, bookings_per_month=None, meetings_per_month=None,
             qualified_per_month=None, new_customers=None, gross_profit_usd=None):
    """Calculate modeled funnel metrics locally. Costs, wins and profit are period totals."""
    import math
    monthly = [bookings_per_month, meetings_per_month, qualified_per_month]
    if type(months) is not int or not 1 <= months <= 120:
        raise ValueError("Expected 1–120 months")
    for value in monthly + [new_customers]:
        if value is not None and (type(value) is not int or not 0 <= value <= 10**9):
            raise ValueError("Invalid count")
    for value in [cost_usd] + ([] if gross_profit_usd is None else [gross_profit_usd]):
        if type(value) not in (int, float) or not (value == 0 or .01 <= value <= 10**12):
            raise ValueError("Invalid USD total")
    stages = [v * months for v in monthly if v is not None]
    if new_customers is not None:
        stages.append(new_customers)
    if any(a < b for a, b in zip(stages, stages[1:])) or (new_customers == 0 and gross_profit_usd):
        raise ValueError("Inconsistent sales funnel")

    def rounded(n):
        x = n * 100
        return (math.floor(x) + (x - math.floor(x) >= .5)) / 100

    return dict(bookings_per_month=bookings_per_month, meetings_per_month=meetings_per_month,
                qualified_per_month=qualified_per_month, new_customers=new_customers,
                gross_profit_usd=gross_profit_usd,
                attendance_pct=rounded(100 * meetings_per_month / bookings_per_month)
                if bookings_per_month and meetings_per_month is not None else None,
                per_meeting=rounded(cost_usd / (months * meetings_per_month)) if meetings_per_month else None,
                per_qualified_usd=rounded(cost_usd / (months * qualified_per_month)) if qualified_per_month else None,
                cac_usd=rounded(cost_usd / new_customers) if new_customers else None,
                roi_pct=rounded(100 * (gross_profit_usd - cost_usd) / cost_usd)
                if cost_usd and gross_profit_usd is not None else None)
