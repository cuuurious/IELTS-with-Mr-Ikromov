import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

// speaking.js opens the database client, so only its two constants are handed in
const src = readFileSync(new URL('../src/lib/fcourseSpeaking.js', import.meta.url), 'utf8').replace(/import \{[^}]*\} from '\.\/speaking'/, "const FIXED={thanks:'Thank you.'},LIMITS={part1:45,part2:120,rounding:30,part3:90,prep:60}")
const m = await import(`data:text/javascript,${encodeURIComponent(src)}`)

const klass = { focus: 'x', p1: [{ q: 'A?' }, { q: 'B?' }, { q: 'C?' }], card: { title: 'Describe a friend', bul: ['who', 'how', 'what'], expl: 'why you liked him or her', round: 'R?' }, p3: { qs: [{ q: 'D?' }, { q: 'E?' }, { q: 'F?' }, { q: 'G?' }] } }
const work = { topic: 'x', p1: ['A?', 'B?', 'C?'], card: { title: 'Describe an app', bul: ['a', 'b', 'c'], expl: 'and explain why.', round: 'R?' }, p3: ['D?', 'E?'] }

test('class and Workbook questions become the same list, in test order', () => {
  assert.deepEqual(m.questionsOf(klass).list.map((x) => x.key), ['p1_0', 'p1_1', 'p1_2', 'p2', 'p2r', 'p3_0', 'p3_1', 'p3_2', 'p3_3'])
  assert.deepEqual(m.questionsOf(work).list.map((x) => x.key), ['p1_0', 'p1_1', 'p1_2', 'p2', 'p2r', 'p3_0', 'p3_1'])
  assert.equal(m.questionsOf(klass).card.explain, 'and explain why you liked him or her.')
  assert.equal(m.questionsOf(work).card.explain, 'and explain why.')
})
test('a stopped test goes on with the next question only', () => {
  const steps = m.stepsFor(klass, { p1_0: { p: 'x', s: 9 }, p1_1: { p: 'x', s: 9 }, p1_2: { p: 'x', s: 9 }, p2: { p: 'x', s: 60 } })
  assert.deepEqual(steps.filter((s) => s.type === 'answer').map((s) => s.key), ['p2r', 'p3_0', 'p3_1', 'p3_2', 'p3_3'])
  assert.equal(steps.some((s) => s.audio === 'p1i' || s.type === 'cue'), false)
  assert.deepEqual(m.stepsFor(work, Object.fromEntries(m.questionsOf(work).list.map((x) => [x.key, { p: 'x', s: 5 }]))), [])
})
test('old recordings count once, and a marked try starts again', () => {
  const up = { p1_0: 'a', p1_1: 1, art_x: 'z' }
  const sp = { p1_0: { s: 8 }, p1_1: { s: 8 }, art_x: { s: 99 } }
  assert.deepEqual(m.startRun({ up, sp }, klass).clips, { p1_0: { p: 'a', s: 8 } })
  assert.deepEqual(m.startRun({ up, sp, spk: { passed: false } }, klass).clips, {})
  assert.deepEqual(m.startRun({ up, sp, xr: { clips: { p2: { p: 'q', s: 60 } }, sent: 1 } }, klass).clips, {})
  assert.deepEqual(m.startRun({ xr: { clips: { p2: { p: 'q', s: 60 } }, sent: 0 } }, klass).clips, { p2: { p: 'q', s: 60 } })
})
test('hand-in needs 3 of Part 1, the talk and 3 of Part 3; the result has comments only', () => {
  const c = (...k) => Object.fromEntries(k.map((x) => [x, { p: x, s: 5 }]))
  assert.equal(m.enough(klass, c('p1_0', 'p1_1', 'p1_2', 'p3_0', 'p3_1', 'p3_2', 'p2r')), false)
  assert.equal(m.enough(klass, c('p1_0', 'p1_1', 'p1_2', 'p2', 'p3_0', 'p3_1', 'p3_2')), true)
  const row = m.resultRow({ band: 5.5, passed: false, feedback: { summary: 's', say_it_better: [1], answers: [1], criteria: [] } })
  assert.equal(JSON.stringify(row).includes('say_it_better'), false)
  assert.equal(row.results.speaking.answers.length, 0)
})
test('recordings that ask an old question are never played', () => {
  assert.equal(m.hasRecording(4, 'workbook', 'p3_0'), false)
  assert.equal(m.hasRecording(4, 'workbook', 'p2'), false)
  assert.equal(m.hasRecording(4, 'workbook', 'p1_0'), true)
  assert.equal(m.hasRecording(4, 'workbook', 'p3i'), true)
  assert.equal(m.hasRecording(4, 'class', 'p3_0'), true)
  assert.equal(m.hasRecording(5, 'workbook', 'p2'), true)
})
test('a Workbook with old recordings asks the Practice Bank voice for the new questions only', async () => {
  const asked = []
  const make = (lesson, read) => m.foundationSpeaking({ lesson, kind: 'workbook', title: 't', page: { speak: () => work, saved: () => ({}) }, sign: async (f) => `rec:${f}`, read })
  const read = async (texts) => (asked.push(...texts), Object.fromEntries(texts.map((t) => [t, 'new'])))
  const steps = m.stepsFor(work)
  const texts = steps.filter((s) => s.type === 'say').map((s) => s.text)
  const out = await make(4, read).voice(texts, steps)
  assert.deepEqual(asked, [m.questionsOf(work).cardText, 'R?', 'D?', 'E?'])
  assert.equal(out['D?'], 'new')
  assert.equal(out['A?'], 'rec:spk/w/L4_p1_0.mp3')
  asked.length = 0
  assert.equal((await make(5, read).voice(texts, steps))['D?'], 'rec:spk/w/L5_p3_0.mp3')
  assert.deepEqual(asked, [])
  const offline = await make(4, async () => { throw new Error('x') }).voice(texts, steps)
  assert.equal(offline['A?'], 'rec:spk/w/L4_p1_0.mp3')
  assert.equal(offline['D?'], undefined)
})
