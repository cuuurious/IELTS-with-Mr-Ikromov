import test from 'node:test'
import assert from 'node:assert/strict'
import { bandTone, buildBoard, cellNeed, overallBand, roundBand, shiftDay, sortStudents, summarise } from '../src/lib/resultsBoard.js'

const r = (student, part, extra = {}) => ({ id: `${student}-${part}-${extra.attempt_no || 1}`, student_id: student, step_id: 's1', part, attempt_no: 1, submitted_at: '2026-12-19T05:00:00Z', profiles: { full_name: student }, ...extra })

test('band colours', () => {
  assert.equal(bandTone(7), 'good')
  assert.equal(bandTone(6.5), 'mid')
  assert.equal(bandTone(5.5), 'mid')
  assert.equal(bandTone(5), 'low')
  assert.equal(bandTone(null), 'none')
})

test('IELTS rounding to half bands', () => {
  assert.equal(roundBand(6.25), 6.5)
  assert.equal(roundBand(6.2), 6)
  assert.equal(roundBand(6.75), 7)
})

test('needs your band only for writing/speaking without a teacher band', () => {
  assert.equal(cellNeed(r('a', 'reading', { band: 6 })), '')
  assert.equal(cellNeed(r('a', 'writing2', { ai: 'done', band: 6 })), 'you')
  assert.equal(cellNeed(r('a', 'writing2', { ai: 'done', band: 6, tband: '6.5' })), '')
  assert.equal(cellNeed(r('a', 'speaking1', { ai: null })), 'ai')
  assert.equal(cellNeed(r('a', 'speaking1', { ai: 'error' })), 'failed')
})

test('overall: task 2 counts double, speaking topics averaged', () => {
  const parts = { reading: { band: 6 }, listening: { band: 7 }, writing1: { band: 5 }, writing2: { band: 6.5 }, speaking1: { band: 6 }, speaking2: { band: 7 } }
  // R6 L7 W6 S6.5 -> 6.375 -> 6.5
  assert.equal(overallBand(parts), 6.5)
  assert.equal(overallBand({}), null)
})

test('board keeps newest try, lists missing, sorts needs-you then weakest', () => {
  const rows = [
    r('Ali', 'reading', { band: 5, score: 17, max_score: 40 }),
    r('Ali', 'reading', { band: 6, score: 26, max_score: 40, attempt_no: 2 }),
    r('Bek', 'reading', { band: 7 }),
    r('Bek', 'writing2', { band: 6, ai: 'done' }),
    r('Cho', 'reading', { band: 5 }),
  ]
  const enrolled = ['Ali', 'Bek', 'Cho', 'Dil'].map((n) => ({ student_id: n, profiles: { full_name: n } }))
  const { students, missing } = buildBoard(rows, enrolled, { s1: { position: 3 } })
  const ali = students.find((s) => s.id === 'Ali')
  assert.equal(ali.parts.reading.band, 6)
  assert.deepEqual(ali.lessons, [3])
  assert.deepEqual(missing.map((m) => m.id), ['Dil'])
  const order = sortStudents(students, { key: 'attention', dir: 1 }).map((s) => s.id)
  assert.deepEqual(order, ['Bek', 'Cho', 'Ali'])
  const byWriting = sortStudents(students, { key: 'writing2', dir: 1 }).map((s) => s.id)
  assert.equal(byWriting[0], 'Bek') // students without the part go last
  const sum = summarise(students, missing)
  assert.equal(sum.handedIn, 3)
  assert.equal(sum.total, 4)
  assert.equal(sum.needYou, 1)
  assert.equal(sum.top.id, 'Bek')
})

test('shiftDay crosses months', () => {
  assert.equal(shiftDay('2026-12-31', 1), '2027-01-01')
  assert.equal(shiftDay('2026-12-01', -1), '2026-11-30')
})
