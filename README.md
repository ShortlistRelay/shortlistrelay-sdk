# ShortlistRelay SDK

Find sales providers, compare contract terms and model a pilot with the [ShortlistRelay public API](https://shortlistrelay.com/developers). The Python and JavaScript clients use standard libraries. No account or API key is required.

## Install a client

| Runtime | Package | Install |
| --- | --- | --- |
| Python 3.10+ | [PyPI](https://pypi.org/project/shortlistrelay/) | `python3 -m pip install shortlistrelay` |
| Node.js 20+ | [npm](https://www.npmjs.com/package/shortlistrelay) | `npm install shortlistrelay` |

[When three months costs a year](https://shortlistrelay.github.io/shortlistrelay-sdk/) shows how to reproduce 99 pilot budgets from a fixed snapshot with the Python standard library.

## Import the installed client

For Python, use `import shortlistrelay as sr`. For Node.js, use `import {search, shortlist, offer, compare, estimate} from "shortlistrelay"`. The examples below also work from a source checkout with no installation.

## Run a Japan market entry example

A buyer wants a human agency with a monthly base rate of at most JPY 250,000. The examples search for Japan references, follow every result page, filter the quoted rates locally and then compare monthly service with a separate per-appointment option.

```sh
git clone https://github.com/ShortlistRelay/shortlistrelay-sdk.git
cd shortlistrelay-sdk
python3 python/example.py
node javascript/example.mjs
```

Choose Python 3.10+ or Node.js 20+. Copy [shortlistrelay.py](https://github.com/ShortlistRelay/shortlistrelay-sdk/blob/main/python/shortlistrelay.py) or [shortlistrelay.mjs](https://github.com/ShortlistRelay/shortlistrelay-sdk/blob/main/javascript/shortlistrelay.mjs) beside your own script to use the client without a package registry.

### Python

```python
import shortlistrelay as sr

page = sr.search(market="JP", model="human_agency", limit=25)
for row in sr.shortlist(page["offers"], currency="JPY", unit="month", max_rate=250000):
    print(row["provider"], row["plan"], row["rate"], row["basis"], row["source_url"], row["checked_date"])
print(sr.offer("sukima-1"))
print(sr.compare("sukima-1", "marsiees-1"))
print(sr.estimate("sukima-1", 8))
```

### JavaScript

```js
import {search, shortlist, offer, compare, estimate} from './shortlistrelay.mjs'

const page = await search({market: 'JP', model: 'human_agency', limit: 25})
console.log(shortlist(page.offers, {currency: 'JPY', unit: 'month', maxRate: 250000}))
console.log(await offer('sukima-1'))
console.log(await compare('sukima-1', 'marsiees-1'))
console.log(await estimate('sukima-1', 8))
```

The snippets filter one page. See the runnable [Python](https://github.com/ShortlistRelay/shortlistrelay-sdk/blob/main/python/example.py) and [JavaScript](https://github.com/ShortlistRelay/shortlistrelay-sdk/blob/main/javascript/example.mjs) examples for pagination.

## Interpreting a shortlist

- `search` accepts market, model, provider_id, limit (1–25) and cursor. Pass next_cursor with identical filters until it is null. A market reference is a lead to check with the supplier.
- `shortlist` keeps published and starting rates within one currency and unit, preserving order and source fields. Quotes, examples and unknown rates are excluded. A match may still exceed the budget after minimum terms, setup, commissions, taxes or extra fees. A zero base fee can carry a commission.
- `offer` and `compare` take cost IDs. Preserve the original billing units. Do not infer relative value from a monthly fee and a fee per meeting.
- `estimate` takes a [pilot plan ID](https://shortlistrelay.com/api/v1/pilots.json) and a positive whole quantity in that plan's unit. Eight held meetings at JPY 25,000 would cost JPY 200,000 before taxes. See the [source comparison](https://shortlistrelay.com/en/costs/japan-appointments/) and confirm current terms.

## Using an agent

Connect a Streamable HTTP MCP client to `https://shortlistrelay.com/mcp` without credentials. Available tools are `search_offers`, `get_offer`, `compare_offers` and `estimate_pilot`. Try this prompt.

> Find human agencies with a Japan reference and a base rate up to JPY 250,000 per month. Show minimum terms and additional fees. Compare a per-meeting alternative separately. Cite the original source, date checked and directory URL for each result. Flag unknown terms.

Send public filters and identifiers only. Keep directory links intact. Review the source after review_by. No tool sends leads or orders. Both clients time out after 15 seconds. Handle HTTP 400 by checking inputs, 404 by checking IDs and 409 by restarting pagination. On 429 wait for the APIError retry_after (JavaScript retryAfter) interval before retrying. Stay below 60 calls per minute per IP.

## Offline tests

```sh
python3 python/test_sdk.py
node --test javascript/test.mjs
```

[MIT](https://github.com/ShortlistRelay/shortlistrelay-sdk/blob/main/LICENSE) covers the SDK code. The [published dataset](https://huggingface.co/datasets/ShortlistRelay/sales-cost-scenarios) has [separate CC BY 4.0 terms](https://github.com/ShortlistRelay/sales-cost-scenarios/blob/main/LICENSE.md). See the [website terms](https://shortlistrelay.com/terms) for API content.

## Calculate sales outcomes offline (0.2.0)

Use the [calculator](https://shortlistrelay.com/calculator#routes) to estimate total period cost including management time. Enter monthly counts for bookings, held meetings and qualified meetings. Customers and gross profit before acquisition costs cover the entire period. The following hypothetical three-month pilot costs $290 per qualified meeting and $2,175 per customer. ROI is 37.93%.

```python
from shortlistrelay import outcomes
print(outcomes(cost_usd=4350, months=3, bookings_per_month=10, meetings_per_month=8,
               qualified_per_month=5, new_customers=2, gross_profit_usd=6000))
```

```js
import {outcomes} from 'shortlistrelay'
console.log(outcomes({cost_usd:4350, months:3, bookings_per_month:10, meetings_per_month:8,
  qualified_per_month:5, new_customers:2, gross_profit_usd:6000}))
```

Use 1–120 whole months, whole counts from zero to 1 billion and nonnegative USD totals up to 1 trillion (minimum positive amount $0.01). Omit unknown metrics. Undefined ratios return null or None. ROI is 100 × (gross profit − cost) / cost. Zero profit with positive spend yields −100%. No inputs are sent to a server.
