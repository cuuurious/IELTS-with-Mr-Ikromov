import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { openFullExtras, sentencesOf } from '../src/lib/fullTestExtras.js'
import { isAnswered, lessonProgress, questionNumbers, toServerAnswers } from '../src/lib/nativeAnswers.js'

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
    if (j.kind === 'port') continue // Writing and lessons: no server marking, they never had a key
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

test('single passages: two "choose TWO" groups are kept apart', () => {
  const c = { qs: { 9: { type: 'pick', g: 9, idx: 0 }, 10: { type: 'pick', g: 9, idx: 1 }, 11: { type: 'pick', g: 11, idx: 0 } } }
  assert.deepEqual(toServerAnswers(c, { p9: ['C', 'A'], p11: ['E'] }), { 9: 'A', 10: 'C', 11: 'E' })
})

test('every full Reading test has 3 passages and 40 questions, and the Workshop holds words only', () => {
  for (const f of readdirSync('public/native/reading-full')) {
    const j = JSON.parse(readFileSync(`public/native/reading-full/${f}`, 'utf8'))
    assert.equal(j.parts.length, 3, f)
    assert.deepEqual(questionNumbers(j), Array.from({ length: 40 }, (_, i) => i + 1), f)
    assert.equal(j.workshops.length, 3, f)
    for (const w of j.workshops) assert.deepEqual(Object.keys(w).sort(), ['cloze', 'words'], f)
  }
})

test('full tests: the short extras are opened with the sentences of the passage', () => {
  const sent = sentencesOf('<p><span class="sent" id="s0_0">Cats sleep.</span> <span class="sent" id="s0_1">They wake at dusk.</span></p>', (h) => h)
  const x = openFullExtras({ full: [{ ptab: [['evening', 'dusk']], q: [
    { n: 1, k: 'TF', t: 'Cats get up in the evening.', a: 'TRUE', p: [['evening', '=', 'dusk']], o: ['s0_0', 's0_1'], c: 1, at: 's0_1' },
    { n: 2, k: 'TF', t: 'Cats dream.', a: 'NOT GIVEN', p: [], o: ['s0_0', 's0_1'], c: 0, at: 's0_0' },
  ] }] }, sent)
  assert.equal(x.workshops[0].evid[0].ev, 'They wake at \u0001dusk\u0002.')
  assert.equal(x.workshops[0].evid[1].c, 2) // NOT GIVEN: "none of these sentences"
  assert.deepEqual(x.expl[1].at, ['They wake at dusk.'])
})

test('Grammar: the first answers are sent, and an exercise counts when every item is right', () => {
  const c = { kind: 'grammar', main: { e1: 2 }, qs: { 'e1#0': { type: 'item' }, 'e1#1': { type: 'item' } } }
  const ans = { log: [['e1#0', 'goed', 0], ['e1#0', 'went', 1], ['x1#0', 'extra', 1], ['e1#1', 'ran', 1]] }
  assert.deepEqual(toServerAnswers(c, ans), { 'e1#0': 'goed', 'e1#1': 'ran' })
  assert.deepEqual(lessonProgress(c, ans), { done: 1, total: 1 })
  assert.deepEqual(lessonProgress(c, { log: ans.log.slice(0, 1) }), { done: 0, total: 1 })
  assert.equal(isAnswered(c, ans, 'e1#0'), true)
})

test('Grammar and Vocabulary: 70 pages, and no answers in any public file', () => {
  let pages = 0
  for (const kind of ['grammar', 'vocabulary', 'vocabulary-advanced']) {
    for (const f of readdirSync(`public/native/${kind}`)) {
      pages += 1
      const j = JSON.parse(readFileSync(`public/native/${kind}/${f}`, 'utf8'))
      assert.equal(j.v, 2, f)
      assert.ok(!('exercises' in j), f)
      const look = (o) => {
        if (!o || typeof o !== 'object') return
        if (!Array.isArray(o)) for (const k of ['a', 'ans', 'answer', 'answers', 'correct', 'accept', 'explain']) assert.ok(!(k in o), `${kind}/${f}: "${k}"`)
        Object.values(o).forEach(look)
      }
      look(j.items)
      const old = readFileSync(`public/practice/${kind}/${f.replace('.json', '.html')}`, 'utf8')
      assert.ok(old.includes('data-moved-lesson') && old.length < 2000, `${kind}/${f}: the old page still has its text`)
    }
  }
  assert.equal(pages, 70)
})

test('pages with their own script: content, module and saved pictures are all there', () => {
  const index = JSON.parse(readFileSync('public/native/index.json', 'utf8'))
  const ports = Object.keys(index).filter((u) => index[u] === 'port')
  assert.equal(ports.length, 241)
  for (const u of ports) {
    const text = readFileSync(`public/native/${u.replace('/practice/', '').replace('.html', '.json')}`, 'utf8')
    const page = JSON.parse(text)
    assert.ok(existsSync(`src/components/practice/ports/${page.engine}.js`), `${u}: no module ${page.engine}`)
    assert.ok(!/<script|\son(click|input)=/.test(page.body), `${u}: script left in the text`)
    for (const [, pic] of text.matchAll(/(\/native\/pictures\/[\w.]+)/g)) assert.ok(existsSync(`public${pic}`), `${u}: ${pic} is missing`)
    if (page.type === 'task1') assert.ok(page.picture && page.taskType && page.data.CFG.model.length === 4, u)
    if (page.type === 'task2') assert.ok(page.data.D.question, u)
  }
})

test('Reading and Listening: the old public pages hold no text and no answers', () => {
  const index = JSON.parse(readFileSync('public/native/index.json', 'utf8'))
  const urls = Object.keys(index).filter((u) => /^\/practice\/(reading|listening)/.test(u))
  assert.equal(urls.length, 702)
  for (const u of urls) {
    const old = readFileSync(`public${u}`, 'utf8')
    assert.ok(old.includes('data-moved-lesson') && old.length < 2000, u)
    assert.ok(existsSync(`public/native/${u.replace('/practice/', '').replace('.html', '.json')}`), u)
  }
})
