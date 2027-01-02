import test from 'node:test'
import assert from 'node:assert/strict'
import { nextTopic, putBack, topicMap, unseen } from '../src/lib/spinnerBag.js'

const sizes = { people: 29, places: 21, events: 25, things: 15, media: 4, objects: 7, activities: 7 }
const pool = Object.entries(sizes).flatMap(([category, n]) => Array.from({ length: n }, (_, i) => ({ id: `${category}-${i}`, category })))
const empty = { seen: {}, done: {}, last: null }
const run = (list, n, opts, bag = empty) => {
  const out = []
  for (let i = 0; i < n; i += 1) { const r = nextTopic(list, bag, opts); out.push(r.topic); bag = r.bag }
  return { out, bag }
}

test('no question repeats until all have been shown, pass after pass', () => {
  const { out } = run(pool, pool.length * 3, { rotate: true })
  for (let p = 0; p < 3; p += 1) assert.equal(new Set(out.slice(p * pool.length, (p + 1) * pool.length).map((t) => t.id)).size, pool.length)
  out.forEach((t, i) => i && assert.notEqual(t.id, out[i - 1].id))
})
test('every topic has a turn before a topic comes again', () => {
  const { out } = run(pool, 28, { rotate: true })
  for (let r = 0; r < 4; r += 1) assert.equal(new Set(out.slice(r * 7, r * 7 + 7).map((t) => t.category)).size, 7)
})
test('questions shown with one topic chosen are not shown again under every topic', () => {
  const media = pool.filter((t) => t.category === 'media')
  const { out, bag } = run(media, 4, {})
  const rest = run(pool, pool.length - 4, { rotate: true }, bag).out
  assert.ok(!rest.some((t) => out.includes(t)))
  assert.equal(unseen(pool, bag).length, pool.length - 4)
})
test('one question, and none', () => {
  assert.equal(run([pool[0]], 3, { rotate: true }).out.length, 3)
  assert.equal(nextTopic([], empty), null)
})
test('a skipped question goes back, and the next spin gives another', () => {
  const a = nextTopic(pool, empty, { rotate: true })
  const back = putBack(a.bag, a.topic.id)
  assert.equal(unseen(pool, back).length, pool.length)
  for (let i = 0; i < 50; i += 1) assert.notEqual(nextTopic(pool, back, { rotate: true }).topic.id, a.topic.id)
})
test('topic map: one answer a topic in Part 1, up to three in the others', () => {
  const list = [...pool.filter((t) => t.category === 'people'), { id: 'x1', category: 'small' }]
  const bag = { ...empty, done: { 'people-0': 1, 'people-1': 1, x1: 1 } }
  assert.deepEqual(topicMap(list, bag, 'speaking_p2').map((m) => [m.got, m.need, m.finished]), [[2, 3, false], [1, 1, true]])
  assert.ok(topicMap(list, bag, 'speaking_p1').every((m) => m.finished))
})
