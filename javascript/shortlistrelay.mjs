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
