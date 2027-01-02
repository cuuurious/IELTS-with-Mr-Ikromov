import test from 'node:test'
import assert from 'node:assert/strict'
import { addMonths, bannerText, isBanner, longDay, rowStatus, slotText, tally } from '../src/lib/payments.js'

test('dates do not move with the device time zone', () => {
  assert.equal(longDay('2027-01-10'), 'Sunday, 10 January')
  assert.equal(addMonths('2027-01-01', -1), '2026-12-01')
  assert.equal(addMonths('2026-12-01', 1), '2027-01-01')
})

test('banner sentences', () => {
  const s = { month: '2027-01-01', due: '2027-01-18' }
  assert.match(bannerText({ ...s, mode: 'banner' }).join(''), /January payment at the centre cashier by Monday, 18 January/)
  assert.match(bannerText({ ...s, mode: 'due', new: true }).join(''), /first lessons.*due today, Monday, 18 January/)
  assert.match(bannerText({ ...s, mode: 'overdue' }).join(''), /was due on Monday, 18 January/)
  assert.equal(isBanner({ mode: 'popup' }), false)
  assert.equal(isBanner(null), false)
})

test('teacher status and totals', () => {
  const plan = { new: false }
  const rows = [
    { paid: true, plan }, { paid: false, plan, mode: 'banner' }, { paid: false, plan, mode: 'popup', lessons: 1 },
    { paid: false, plan, mode: 'paused', lessons: 1 }, { paid: false, plan: { new: true }, mode: 'banner' }, { free: true }, { paid: false, plan: null },
  ]
  assert.deepEqual(rows.map((r) => rowStatus(r, true).key), ['paid', 'unpaid', 'extended', 'paused', 'welcome', 'free', 'skip'])
  assert.deepEqual(tally(rows, true), { all: 7, paid: 1, unpaid: 3, welcome: 1, extended: 1, paused: 1, other: 2 })
  assert.equal(rowStatus(rows[3], false).label, 'Would be paused')
})

test('class times', () => {
  assert.equal(slotText([{ dow: 1, time: '10:30' }, { dow: 5, time: '10:00' }]), 'Mon 10:30, Fri 10:00')
  assert.equal(slotText([{ dow: 2, time: '09:00' }, { dow: 4, time: '09:00' }]), 'Tue, Thu · 09:00')
})
