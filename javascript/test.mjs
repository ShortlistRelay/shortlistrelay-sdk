import assert from 'node:assert/strict'
import {test} from 'node:test'
import {shortlist, offer, estimate, compare, search, APIError} from './shortlistrelay.mjs'

test('same currency, unit and eligible rate', () => {
  const row = {currency:'JPY', unit:'month', rate:100, basis:'from'}
  const rows = [row, {...row, rate:null}, {...row, unit:'day'},
    {...row, currency:'USD'}, {...row, rate:101}, {...row, basis:'example'}]
  assert.deepEqual(shortlist(rows, {currency:'JPY', unit:'month', maxRate:100}), [row])
})
test('reject malformed inputs', () => {
  for (const call of [() => offer('../a'), () => estimate('sukima-1', 0),
    () => compare('a','a'), () => search({limit:26})]) assert.throws(call)
})
test('page cursor and retry metadata', async t => {
  t.mock.method(globalThis, 'fetch', async url => {
    assert.equal(url.search, '?market=JP&limit=1&cursor=abc_1')
    return new Response(null, {status:429, headers:{'Retry-After':'10'}})
  })
  await assert.rejects(search({market:'JP', limit:1, cursor:'abc_1'}),
    err => err instanceof APIError && err.status === 429 && err.retryAfter === '10')
})

import {outcomes} from './shortlistrelay.mjs'
test('monthly stages and period totals', () => {
  const a = {months:3,cost_usd:4350,bookings_per_month:10,meetings_per_month:8,qualified_per_month:5}
  const r = outcomes({...a,new_customers:2,gross_profit_usd:6000})
  assert.deepEqual([r.attendance_pct,r.per_meeting,r.per_qualified_usd,r.cac_usd,r.roi_pct],[80,181.25,290,2175,37.93])
  assert.equal(outcomes(a).roi_pct,null)
  assert.equal(outcomes({...a,new_customers:0,gross_profit_usd:0}).roi_pct,-100)
  for (const bad of [{new_customers:16},{months:0},{cost_usd:NaN},{qualified_per_month:9}])
    assert.throws(() => outcomes({...a,...bad}),RangeError)
})
