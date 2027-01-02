import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

// splitCoins is read from the file, because coinPurse.js also opens the database client.
const src = readFileSync(new URL('../src/lib/coinPurse.js', import.meta.url), 'utf8')
const splitCoins = new Function(`${src.match(/export (function splitCoins[\s\S]*?\n})/)[1]}; return splitCoins`)()

test('the flying coins always add up to what was earned', () => {
  for (const n of [1, 2, 3, 5, 12, 13, 20, 47, 350]) {
    const parts = splitCoins(n)
    assert.equal(parts.reduce((a, b) => a + b, 0), n)
    assert.ok(parts.length <= 12 && parts.every((x) => x >= 1))
  }
})
