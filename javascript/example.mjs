import {search, shortlist, compare, estimate} from './shortlistrelay.mjs'

let cursor
do {
  const page = await search({market: 'JP', model: 'human_agency', limit: 25, cursor})
  console.log(shortlist(page.offers, {currency: 'JPY', unit: 'month', maxRate: 250000}))
  cursor = page.next_cursor
} while (cursor)

console.log(await compare('sukima-1', 'marsiees-1'))
console.log(await estimate('sukima-1', 8))
