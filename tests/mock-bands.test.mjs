import test from 'node:test'
import assert from 'node:assert/strict'
import { estimateBandFromPercent } from '../src/lib/ieltsBands.js'
import { bandFromPct } from '../src/lib/bands.js'

const from = (rows, raw) => rows.find(([r]) => raw >= r)[1]
const SITE = [[39, 9], [37, 8.5], [35, 8], [32, 7.5], [30, 7], [27, 6.5], [23, 6], [19, 5.5], [15, 5], [13, 4.5], [10, 4], [8, 3.5], [6, 3], [4, 2.5], [2, 2], [0, 1]]
const FORECAST = [[39, 9], [37, 8.5], [35, 8], [33, 7.5], [30, 7], [27, 6.5], [23, 6], [19, 5.5], [15, 5], [13, 4.5], [10, 4], [0, 3.5]]

test('every score out of 40 gets its own band, 23 included', () => {
  for (let raw = 0; raw <= 40; raw++) {
    assert.equal(estimateBandFromPercent((raw / 40) * 100), from(SITE, raw), `${raw}/40`)
    assert.equal(bandFromPct((raw / 40) * 100), from(FORECAST, raw), `${raw}/40`)
  }
})
