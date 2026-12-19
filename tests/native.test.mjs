import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { isAnswered, questionNumbers, toServerAnswers } from '../src/lib/nativeAnswers.js'

const content = {
  parts: [{ n: 2, from: 11, to: 20 }],
  qs: { 11: { type: 'letter' }, 12: { type: 'gap' }, 17: { type: 'pick', g: 17, idx: 0 }, 18: { type: 'pick', g: 17, idx: 1 } },
}

test('question numbers come from the part ranges', () => {
  assert.deepEqual(questionNumbers(content), [11, 12, 17, 18])
})

test('"choose two" picks are sent one letter per question, in order', () => {
  const ans = { 11: 'H', 12: '  blue card ', p17: ['D', 'A'] }
  assert.deepEqual(toServerAnswers(content, ans), { 11: 'H', 12: 'blue card', 17: 'A', 18: 'D' })
  assert.equal(isAnswered(content, ans, 18), true)
  assert.equal(isAnswered(content, { p17: ['A'] }, 18), false)
})

test('empty answers are left out and long ones are cut', () => {
  const out = toServerAnswers(content, { 12: 'x'.repeat(500), 11: '  ' })
  assert.equal(out[11], undefined)
  assert.equal(out[12].length, 200)
})

test('no site content file carries an answer key', () => {
  const walk = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(`${d}/${e.name}`) : [`${d}/${e.name}`]))
  let n = 0
  for (const f of walk('public/native')) {
    if (!f.endsWith('.json') || f.endsWith('index.json')) continue
    const j = JSON.parse(readFileSync(f, 'utf8'))
    assert.equal(j.key, undefined, f)
    for (const q of Object.values(j.qs)) assert.deepEqual(Object.keys(q).filter((k) => !['type', 'g', 'idx'].includes(k)), [], f)
    n += 1
  }
  assert.ok(n > 200)
})

test('Reading: numbers from the questions, "choose TWO" boxes and headings', () => {
  const reading = { qs: { 3: { type: 'heading' }, 1: { type: 'multi', idx: 0 }, 2: { type: 'multi', idx: 1 }, 10: { type: 'text' } } }
  assert.deepEqual(questionNumbers(reading), [1, 2, 3, 10])
  assert.deepEqual(toServerAnswers(reading, { m: ['E', 'C'], 3: 'vi', 10: 'rat' }), { 1: 'C', 2: 'E', 3: 'vi', 10: 'rat' })
  assert.equal(isAnswered(reading, { m: ['E'] }, 2), false)
})

test('the Workshop parts that show answers are not in the site content', () => {
  const j = JSON.parse(readFileSync('public/native/reading/TFNG/TFNG_01_Test01_P1_Mungo_Lady_and_Mungo_Man.json', 'utf8'))
  assert.deepEqual(Object.keys(j.workshop).sort(), ['cloze', 'words'])
  assert.ok(!/answer-location/.test(j.passage))
})
