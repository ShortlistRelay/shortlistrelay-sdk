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
