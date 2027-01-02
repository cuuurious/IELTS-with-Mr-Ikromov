import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

// The words and the order of the to-do list, without the Supabase client.
const src = readFileSync(new URL('../src/lib/todo.js', import.meta.url), 'utf8').replace(/^import .*$/m, 'const supabase = {}')
const file = join(mkdtempSync(join(tmpdir(), 'todo-')), 'todo.mjs')
writeFileSync(file, src)
const { dayWord, describe, pageName, sortMust } = await import(pathToFileURL(file))
const today = '2027-01-06' // Wednesday

test('days are written in words', () => {
  assert.equal(dayWord('2027-01-06', today), 'today')
  assert.equal(dayWord('2027-01-07', today), 'tomorrow')
  assert.equal(dayWord('2027-01-08', today), 'Friday')
  assert.equal(dayWord('2027-01-13', today), 'Wed 13 Jan')
  assert.equal(dayWord('2027-01-04', today), 'Mon 4 Jan')
})
test('a Foundation lesson shows the class time in Tashkent', () => {
  assert.equal(describe({ kind: 'foundation', no: 16, left: 9, due_at: '2027-01-08T09:00:00Z' }, today).info, '9 parts left, before class Friday 14:00')
  assert.equal(describe({ kind: 'foundation', no: 15, left: 1, missed: true, due_at: '2027-01-04T09:00:00Z' }, today).info, 'Missed. 1 part left, you can still finish it')
  // 20:00 UTC is already the next day in Tashkent
  assert.equal(describe({ kind: 'homework', title: 'Essay', due_at: '2027-01-06T20:00:00Z' }, today).info, 'Before tomorrow 01:00')
})
test('missed first, nearest deadline next, finished last', () => {
  const list = [
    { key: 'a', kind: 'foundation', due_at: '2027-01-08T09:00:00Z' },
    { key: 'b', kind: 'intensive', done: true },
    { key: 'c', kind: 'homework', due_at: null },
    { key: 'd', kind: 'foundation', missed: true, due_at: '2027-01-04T09:00:00Z' },
    { key: 'e', kind: 'intensive' },
  ]
  assert.equal(sortMust(list, today).map((t) => t.key).join(''), 'deacb')
})
test('Practice Bank pages have short names and secret topics stay secret', () => {
  const n = (box, kind, title, url = '') => pageName({ box, kind, title, url })
  assert.equal(n('reading', 'passage', 'Passage 1: The early history of olive oil'), 'Reading Passage 1: The early history of olive oil')
  assert.equal(n('reading', 'full', 'Test 21: Western Immigration · Why?'), 'Reading Test 21')
  assert.equal(n('listening', 'part1', 'Part 1 - Test 7'), 'Listening Part 1, Test 7')
  assert.equal(n('listening', 'full', 'Listening Test 1: Park · Maps'), 'Listening Test 1: Park, Maps')
  assert.equal(n('writing', 't1:Maps', 'T67: The village of Ryemouth', '/practice/writing/task1/4_Maps/Task_67_The_village_1995.html'), 'Writing Task 1, graph 67')
  assert.equal(n('writing', 't2:Agree or disagree', 'T1: One Language', '/practice/writing/task2/T01_One.html'), 'Writing Task 2, question 1')
  assert.equal(n('speaking', 'part1', 'Part 1 · Topic 1: Work and Studies'), 'Speaking Part 1: Work and Studies')
  assert.equal(n('vocabulary', 'advanced', 'Vocabulary for IELTS Advanced · Unit 1 · Human nature'), 'Advanced vocabulary Unit 1, Human nature')
})
test('a task with two passages shows how many are done', () => {
  const p = (done) => ({ done, item: { box: 'reading', kind: 'passage', title: 'Passage 1: X' } })
  const t = { kind: 'own', bank: true, due_at: '2027-01-08T15:00:00Z', pages: [p(true), p(false)] }
  assert.deepEqual(describe(t, today), { name: '2 Reading passages', info: '1 of 2 done, before Friday 20:00' })
  assert.equal(describe({ ...t, missed: true, due_at: '2027-01-05T15:00:00Z', pages: [p(false)] }, today).info, 'Late, it was for Tue 5 Jan 20:00. You can still finish it')
  assert.equal(describe({ ...t, done: true }, today).info, 'Finished')
})
