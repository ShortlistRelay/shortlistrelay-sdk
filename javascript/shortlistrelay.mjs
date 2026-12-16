// Read-only ShortlistRelay client for Node.js 20+.
const base = 'https://shortlistrelay.com/api/v1/'

export class APIError extends Error {
  constructor(response) {
    super('ShortlistRelay returned HTTP ' + response.status)
    this.status = response.status
    this.retryAfter = response.headers.get('Retry-After')
  }
}

async function get(path, params = {}) {
  const url = new URL(path, base)
  for (const [key, value] of Object.entries(params)) {
    if (value != null) url.searchParams.set(key, value)
  }
  const response = await fetch(url, {
    headers: { Accept: 'application/json', 'User-Agent': 'ShortlistRelay-JS/0.1' },
    signal: AbortSignal.timeout(15000)
  })
  if (!response.ok) throw new APIError(response)
  return response.json()
}

function id(value) {
  if (typeof value !== 'string' || !/^[a-z0-9-]{1,64}$/.test(value))
    throw new TypeError('Expected a public offer or plan identifier')
  return value
}

export function search({market, model, provider_id, limit = 15, cursor} = {}) {
  if (!Number.isInteger(limit) || limit < 1 || limit > 25)
    throw new RangeError('limit must be an integer from 1 to 25')
  if (market != null && (typeof market !== 'string' || !/^[A-Z]{2}$/.test(market)))
    throw new TypeError('Use an uppercase two-letter market')
  return get('offers', {market, model, provider_id, limit, cursor})
}

export function offer(costId) {
  return get('offers/' + id(costId))
}

export function compare(a, b) {
  if (a === b) throw new TypeError('Choose different offers')
  return get('compare', {a: id(a), b: id(b)})
}

export function estimate(planId, quantity) {
  if (!Number.isSafeInteger(quantity) || quantity <= 0)
    throw new RangeError('Quantity must be a positive integer')
  return get('estimate', {plan_id: id(planId), quantity})
}

// Preserve source fields and input order. A rate ceiling only covers base rates.
export function shortlist(offers, {currency, unit, maxRate}) {
  if (!Number.isFinite(maxRate) || maxRate < 0)
    throw new RangeError('Use a finite nonnegative rate ceiling')
  return offers.filter(row => row.currency === currency && row.unit === unit &&
    Number.isFinite(row.rate) && row.rate >= 0 && row.rate <= maxRate &&
    ['from', 'published'].includes(row.basis))
}

/** USD period cost, monthly funnel counts, period wins and pre-acquisition gross profit. */
export function outcomes({cost_usd: cost, months, bookings_per_month: booked = null,
  meetings_per_month: held = null, qualified_per_month: qualified = null,
  new_customers: customers = null, gross_profit_usd: profit = null}) {
  const counts = [booked, held, qualified, customers]
  if (!Number.isInteger(months) || months < 1 || months > 120 ||
      counts.some(n => n !== null && (!Number.isInteger(n) || n < 0 || n > 1e9)) ||
      !Number.isFinite(cost) || [cost, profit].some(n => n !== null && (!Number.isFinite(n) || n < 0 || n > 1e12 || (n > 0 && n < .01))))
    throw new RangeError('Invalid months, counts or USD totals')
  const result = routeOutcomes(cost, months, booked, held, qualified, customers, profit)
  if (!result) throw new RangeError('Inconsistent sales funnel')
  return result
}

// Shared by the calculator and MCP. Meetings are monthly, customers and gross profit are period totals.
function routeOutcomes(cost, months, booked, held, qualified, customers, profit) {
  const stages = [booked, held, qualified].map(n => n == null ? null : n * months)
  const known = [...stages, customers].filter(n => n != null)
  if (known.some((n,i) => i > 0 && n > known[i-1]) || (customers === 0 && profit)) return null
  const round = n => Math.round(n * 100) / 100
  return {
    bookings_per_month: booked ?? null, meetings_per_month: held ?? null,
    qualified_per_month: qualified ?? null, new_customers: customers ?? null,
    gross_profit_usd: profit ?? null,
    attendance_pct: booked && held != null ? round(100 * held / booked) : null,
    per_meeting: stages[1] ? round(cost / stages[1]) : null,
    per_qualified_usd: stages[2] ? round(cost / stages[2]) : null,
    cac_usd: customers ? round(cost / customers) : null,
    roi_pct: cost && profit != null ? round(100 * (profit - cost) / cost) : null
  }
}
