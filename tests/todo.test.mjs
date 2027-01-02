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
const { dayWord, describe, sortMust } = await import(pathToFileURL(file))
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
