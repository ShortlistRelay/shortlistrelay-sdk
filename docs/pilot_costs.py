"""Reproduce ShortlistRelay's December 2026 snapshot with Python 3.10+."""
from decimal import Decimal
import json
from urllib.request import urlopen

URL = (
    "https://raw.githubusercontent.com/ShortlistRelay/sales-cost-scenarios/"
    "e50e46c01f92b1923b24c7c631445d090dff45a5/exports/pilot_costs.json"
)

with urlopen(URL, timeout=15) as response:
    rows = json.load(response, parse_float=Decimal)

for months in (3, 6, 12):
    sample = [r for r in rows if r["horizon_months"] == months]
    if len(sample) != len({r["cost_id"] for r in sample}):
        raise ValueError("Duplicate offer in the same time window")
    gaps = [r["base_commitment"] - r["prorated_base"] for r in sample]
    above = sum(gap > 0 for gap in gaps)
    print(f"{months:2} months   {above:2} of {len(sample)} above prorated cost")
