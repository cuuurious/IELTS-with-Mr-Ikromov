// Builds the site's own copies of the practice pages (2026-12-19, "pages part of the site").
// Reads public/practice/**.html (never edits them) and writes public/native/<same path>.json with the
// page CONTENT ONLY: questions, pictures and audio, never the answer keys. The keys live in the
// database (homework_page_keys, migration_150) and only the server marks answers.
//   node tools/native-pages/build.mjs            (run from ielts-app)
// Done so far: Listening parts (listening/part-1..4), Listening pre-tests (listening-pretest) and Reading by
// question type (reading/<type>/*.html and reading/*.html).
import { readFileSync, writeFileSync, mkdirSync, readdirSync, existsSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { tmpdir } from 'node:os'
import { drawSections } from './sections.mjs'
import { fullTest } from './full.mjs'
import { createHash } from 'node:crypto'
import { portPage } from './ports.mjs'
import { grammarLesson } from './grammar.mjs'
import { vocabularyUnit } from './vocabulary.mjs'

const ROOT = process.cwd()
const SRC = join(ROOT, 'public', 'practice')
const OUT = join(ROOT, 'public', 'native')
// Parts that show answers (the Workshop's paraphrase table and evidence hunt) go to a PRIVATE folder outside the
// repository, as SQL for the teacher to run; the server hands them out only after the hand-in.
const PRIVATE = process.env.NATIVE_PRIVATE || join(ROOT, '..', '..', 'anti-cheat-private')
const EXTRAS = {}

function readTest(html) {
  const at = html.indexOf('const TEST=')
  if (at < 0) return null
  // The object is JSON; find where it ends by parsing progressively.
  const rest = html.slice(at + 'const TEST='.length)
  let depth = 0
  let inStr = false
  let esc = false
  for (let i = 0; i < rest.length; i += 1) {
    const c = rest[i]
    if (inStr) {
      if (esc) esc = false
      else if (c === '\\') esc = true
      else if (c === '"') inStr = false
      continue
    }
    if (c === '"') inStr = true
    else if (c === '{') depth += 1
    else if (c === '}') {
      depth -= 1
      if (depth === 0) return JSON.parse(rest.slice(0, i + 1))
    }
  }
  return null
}

const KEY_WORDS = /answer key|data-(?:a|ans|answer|correct)=/i
const report = { built: [], failed: [] }
const index = {}

// The original Reading, Listening, Grammar and Vocabulary pages hold every answer, so they are not in this repository any
// more: the files in public/practice only say that the page has moved. To rebuild these pages, set LESSON_PAGES to the
// private folder with the originals (reading/, reading-single/, reading-full/, listening/, listening-pretest/, grammar/...).
const LESSON_SRC = process.env.LESSON_PAGES || SRC
const LESSON_ANSWERS = {}
/** true for a page without its content: the site content that is already built stays as it is. */
const movedAway = (html, url, kind) => {
  if (!html.includes('data-moved-lesson')) return false
  if (existsSync(join(OUT, url.replace('/practice/', '').replace(/\.html$/, '.json')))) index[url] = kind
  return true
}

function listening(folder, kind) {
  const dir = join(LESSON_SRC, folder)
  if (!existsSync(dir)) return
  for (const name of readdirSync(dir).sort()) {
    if (!name.endsWith('.html')) continue
    const url = `/practice/${folder}/${name}`
    const html = readFileSync(join(dir, name), 'utf8')
    if (movedAway(html, url, kind)) continue
    const test = readTest(html)
    if (!test || !Array.isArray(test.parts) || !test.parts.length) {
      report.failed.push([url, 'no TEST object'])
      continue
    }
    const title = (/<title>([^<]*)<\/title>/.exec(html)?.[1] || '').trim()
    const audio = /<audio[^>]*\ssrc="([^"]+)"/.exec(html)?.[1] || null
    // Question types per number (so the screen knows which numbers exist and how "pick" groups pair up), no answers.
    const qs = {}
    for (const p of test.parts) {
      for (let q = p.from; q <= p.to; q += 1) {
        const k = test.key[String(q)]
        if (!k) continue
        qs[q] = k.type === 'pick' ? { type: 'pick', g: k.g, idx: k.idx } : { type: k.type === 'none' ? 'none' : k.type }
      }
    }
    const parts = test.parts.map((p) => ({ n: p.n, from: p.from, to: p.to, range: p.range, html: p.html }))
    if (parts.some((p) => KEY_WORDS.test(p.html))) {
      report.failed.push([url, 'question text mentions a key, check by hand'])
      continue
    }
    const out = { v: 1, kind, title, audio, no: test.no ?? null, parts, qs, zg: test.zg || {} }
    const file = join(OUT, folder, name.replace(/\.html$/, '.json'))
    mkdirSync(dirname(file), { recursive: true })
    writeFileSync(file, JSON.stringify(out))
    index[url] = kind
    report.built.push(url)
  }
}

for (const p of ['part-1', 'part-2', 'part-3', 'part-4']) listening(`listening/${p}`, 'listening')
listening('listening-pretest', 'listening')

// ---------- Reading by question type ----------
function readJsonAt(src, from) {
  let depth = 0
  let inStr = false
  let esc = false
  const start = src.indexOf('{', from)
  for (let k = start; k < src.length; k += 1) {
    const c = src[k]
    if (inStr) {
      if (esc) esc = false
      else if (c === '\\') esc = true
      else if (c === '"') inStr = false
      continue
    }
    if (c === '"') inStr = true
    else if (c === '{') depth += 1
    else if (c === '}') {
      depth -= 1
      if (depth === 0) return JSON.parse(src.slice(start, k + 1))
    }
  }
  return null
}
function grabConst(src, name, opener = '{') {
  const m = new RegExp(`const ${name}\\s*=\\s*`).exec(src)
  if (!m) return null
  const closer = opener === '{' ? '}' : ']'
  let i = src.indexOf(opener, m.index + m[0].length - 1)
  if (i < 0) return null
  let depth = 0
  let inStr = false
  let esc = false
  for (let k = i; k < src.length; k += 1) {
    const c = src[k]
    if (inStr) {
      if (esc) esc = false
      else if (c === '\\') esc = true
      else if (c === '"') inStr = false
      continue
    }
    if (c === '"') inStr = true
    else if (c === opener) depth += 1
    else if (c === closer) {
      depth -= 1
      if (depth === 0) return JSON.parse(src.slice(i, k + 1))
    }
  }
  return null
}
const between = (src, startRe, endStr) => {
  const m = startRe.exec(src)
  if (!m) return null
  const from = m.index + m[0].length
  const to = src.indexOf(endStr, from)
  return to < 0 ? null : src.slice(from, to)
}
const READING_CSS = new Set()
function cleanReadingHtml(h) {
  return h
    .replace(/<script[\s\S]*?<\/script>/g, '')
    .replace(/<button[^>]*class="flag-toggle"[\s\S]*?<\/button>/g, '')
    .replace(/<i class="fa[^"]*"[^>]*><\/i>/g, '')
    .replace(/\son[a-z]+="[^"]*"/gi, '')
    .trim()
}
function readingPage(url, file) {
  const html = readFileSync(file, 'utf8')
  if (movedAway(html, url, 'reading')) return undefined
  const body = html.slice(html.indexOf('<body'))
  let passage = between(body, /<div class="passage-container" id="passage-container-1">/, '<div class="divider"')
  let questions = between(body, /<div class="questions-container" id="questions-container-1">/, '<div class="footer">')
  if (!passage || !questions) return report.failed.push([url, 'passage or questions not found'])
  // The passage marks where each answer is ("answer-location"): that is a hint, so it is removed.
  const locs = (passage.match(/class="answer-location"/g) || []).length
  passage = passage.replace(/<span class="answer-location"[^>]*>([\s\S]*?)<\/span>/g, '$1')
  if (/answer-location/.test(passage)) return report.failed.push([url, `answer marks left in the passage (${locs})`])
  passage = cleanReadingHtml(passage).replace(/<\/div>\s*$/, '')
  questions = cleanReadingHtml(questions).replace(/(<\/div>\s*){2}$/, '')
  const qs = {}
  for (const k of Object.keys(grabConst(html, 'TEXT_ANSWERS') || {})) qs[k.replace(/^q/, '')] = { type: 'text' }
  for (const k of Object.keys(grabConst(html, 'answerKey') || {})) qs[k.replace(/^q/, '')] = { type: 'choice' }
  for (const k of Object.keys(grabConst(html, 'headingAnswers') || {})) qs[k.replace(/^q/, '')] = { type: 'heading' }
  const multi = grabConst(html, 'multiQuestions', '[') || []
  for (const k of multi) qs[String(k)] = { type: 'multi', idx: multi.indexOf(k) }
  // every question must have its box on the screen
  for (const [n, t] of Object.entries(qs)) {
    const ok =
      t.type === 'multi'
        ? /name="qm"/.test(questions)
        : t.type === 'heading'
          ? new RegExp(`data-qnum="${n}"`).test(passage)
          : new RegExp(`name="q${n}"`).test(questions)
    if (!ok) return report.failed.push([url, `no box for question ${n} (${t.type})`])
  }
  if (!Object.keys(qs).length) return report.failed.push([url, 'no questions'])
  if (/answer key|data-(?:a|ans|answer|correct)=/i.test(passage + questions)) return report.failed.push([url, 'content mentions a key'])
  for (const css of html.match(/<style[^>]*>[\s\S]*?<\/style>/g) || []) READING_CSS.add(css.replace(/<\/?style[^>]*>/g, ''))
  const head = body.match(/<div class="header__candidate">([\s\S]*?)<\/div>/)?.[1] || ''
  // The Workshop: words and "use the words" are public; the paraphrase table and evidence hunt are private.
  let workshop = null
  const ws = html.indexOf('<script id="ws-script">')
  if (ws >= 0) {
    const wsSrc = html.slice(ws, html.indexOf('</script>', ws))
    const at = wsSrc.indexOf('const D=')
    const D = at >= 0 ? readJsonAt(wsSrc, at + 'const D='.length) : null
    if (!D || !Array.isArray(D.words)) return report.failed.push([url, 'Workshop data not readable'])
    workshop = { words: D.words, cloze: D.cloze || [] }
    EXTRAS[url] = { ptab: D.ptab || [], evid: D.evid || [], para: D.para || [] }
  }
  const out = {
    v: 1,
    kind: 'reading',
    title: (passage.match(/<div class="passage-title">([\s\S]*?)<\/div>/)?.[1] || '').replace(/<[^>]+>/g, '').trim(),
    info: head.replace(/<br\s*\/?>/g, ' · ').replace(/<[^>]+>/g, '').replace(/&bull;/g, '·').replace(/\s+/g, ' ').trim(),
    minutes: Number(head.match(/(\d+)\s*minutes/)?.[1]) || null,
    passage,
    questions,
    qs,
    multiMax: multi.length || 0,
    workshop,
  }
  const outFile = join(OUT, url.replace(/^\/practice\//, '').replace(/\.html$/, '.json'))
  mkdirSync(dirname(outFile), { recursive: true })
  writeFileSync(outFile, JSON.stringify(out))
  index[url] = 'reading'
  report.built.push(url)
}
function readingAll() {
  const dir = join(LESSON_SRC, 'reading')
  if (!existsSync(dir)) return
  for (const e of readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    if (e.isDirectory()) {
      for (const name of readdirSync(join(dir, e.name)).sort()) if (name.endsWith('.html')) readingPage(`/practice/reading/${e.name}/${name}`, join(dir, e.name, name))
    } else if (e.name.endsWith('.html')) readingPage(`/practice/reading/${e.name}`, join(dir, e.name))
  }
}
readingAll()

// ---------- Reading: single passages (2026-12-29) ----------
// Explanations show answers, so they go to the private folder like the Workshop parts.
const EXPL = {}
function singlePage(url, file) {
  const html = readFileSync(file, 'utf8')
  if (movedAway(html, url, 'reading')) return undefined
  const sections = grabConst(html, 'SECTIONS')
  const passages = grabConst(html, 'PASSAGES')
  const notes = grabConst(html, 'READING_EXPLANATIONS') || {}
  const n = Object.keys(passages || {}).find((k) => (sections?.[k] || []).length)
  if (!n) return report.failed.push([url, 'no SECTIONS'])
  const pas = passages[n]
  let passage = `<div class="passage-title">${pas.title}</div>${cleanReadingHtml(pas.content)}`
  let drawn
  try {
    drawn = drawSections(sections[n], pas)
  } catch (e) {
    return report.failed.push([url, e.message])
  }
  const { questions, qs } = drawn
  for (const slot of pas.headingSlots || []) {
    const re = new RegExp(`<p[^>]*>\\s*<(strong class="para-letter"|b|strong)>${slot.letter}</(?:strong|b)>`)
    if (!re.test(passage)) return report.failed.push([url, `no paragraph ${slot.letter} for heading ${slot.qNum}`])
    passage = passage.replace(re, (m) => `<div class="para-dropzone dz-empty" data-qnum="${slot.qNum}"></div>${m}`)
  }
  for (const [q, t] of Object.entries(qs)) {
    const ok = t.type === 'heading' ? passage.includes(`data-qnum="${q}"`) : questions.includes(t.type === 'pick' ? `name="qp${t.g}"` : `name="q${q}"`)
    if (!ok) return report.failed.push([url, `no box for question ${q} (${t.type})`])
  }
  if (/\{\{|undefined/.test(passage + questions)) return report.failed.push([url, 'unfilled text'])
  if (KEY_WORDS.test(passage + questions)) return report.failed.push([url, 'content mentions a key'])
  const expl = {}
  for (const [q, x] of Object.entries(notes)) if (qs[q]) expl[q] = { en: x.en || x.explanation || '', uz: x.uz || '', at: (x.highlights || []).slice(0, 3) }
  EXPL[url] = { expl }
  const ids = Object.keys(qs)
  const out = {
    v: 1,
    kind: 'reading',
    title: String(pas.title).replace(/<[^>]+>/g, ''),
    info: `Reading Passage ${n} · Questions ${ids[0]}–${ids[ids.length - 1]}`,
    minutes: 20,
    passage,
    questions,
    qs,
    multiMax: 0,
    workshop: null,
    explained: Object.keys(expl).length > 0,
  }
  const outFile = join(OUT, url.replace(/^\/practice\//, '').replace(/\.html$/, '.json'))
  mkdirSync(dirname(outFile), { recursive: true })
  writeFileSync(outFile, JSON.stringify(out))
  index[url] = 'reading'
  report.built.push(url)
}
for (const name of readdirSync(join(LESSON_SRC, 'reading-single')).sort()) {
  if (name.endsWith('.html')) singlePage(`/practice/reading-single/${name}`, join(LESSON_SRC, 'reading-single', name))
}
if (Object.keys(EXPL).length && existsSync(PRIVATE)) {
  const rows = Object.entries(EXPL).map(([u, d]) => `('${u.replace(/'/g, "''")}', $ex$${JSON.stringify(d)}$ex$::jsonb)`)
  writeFileSync(
    join(PRIVATE, 'explanations_reading_single.sql'),
    `insert into public.native_page_extras (page_path, data) values\n${rows.join(',\n')}\non conflict (page_path) do update set data = excluded.data;\nselect count(*) as pages_with_extras from public.native_page_extras;\n`
  )
}

// ---------- Reading: full tests (2026-12-29) ----------
// The keys of these pages were never in the database: they go to a private SQL file together with the extras.
const FULL = []
for (const name of readdirSync(join(LESSON_SRC, 'reading-full')).sort()) {
  if (!name.endsWith('.html')) continue
  const url = `/practice/reading-full/${name}`
  const html = readFileSync(join(LESSON_SRC, 'reading-full', name), 'utf8')
  if (movedAway(html, url, 'reading')) continue
  let made
  try {
    made = fullTest({
      body: html.slice(html.indexOf('<body')),
      cfg: grabConst(html, 'CFG'),
      list: grabConst(html, 'QS', '['),
      loc: grabConst(html, 'LOC'),
      ws: grabConst(html, 'WS'),
      clean: cleanReadingHtml,
    })
    if (KEY_WORDS.test(made.content.passage + made.content.questions)) throw new Error('content mentions a key')
  } catch (e) {
    report.failed.push([url, e.message])
    continue
  }
  const outFile = join(OUT, 'reading-full', name.replace(/\.html$/, '.json'))
  mkdirSync(dirname(outFile), { recursive: true })
  writeFileSync(outFile, JSON.stringify(made.content))
  FULL.push([url, made])
  index[url] = 'reading'
  report.built.push(url)
}
if (FULL.length && existsSync(PRIVATE)) {
  const qt = (t) => `'${String(t).replace(/'/g, "''")}'`
  const keys = FULL.flatMap(([u, m]) => m.keys.map((k) => `(${qt(u)}, ${qt(k.q)}, 'reading-full', ${qt(k.type)}, ${qt(JSON.stringify(k.accept))}::jsonb, true, ${k.group ? qt(k.group) : 'null'}, null)`))
  const pages = FULL.map(([u]) => `(${qt(u)}, 'reading-full', 40)`)
  const extras = FULL.map(([u, m]) => `(${qt(u)}, $ex$${JSON.stringify(m.extras)}$ex$::jsonb)`)
  writeFileSync(
    join(PRIVATE, 'keys_reading_full.sql'),
    `insert into public.homework_pages (page_path, kind, counter_total) values\n${pages.join(',\n')}\non conflict (page_path) do update set kind = excluded.kind, counter_total = excluded.counter_total;\n` +
      `insert into public.homework_page_keys (page_path, q_key, ex_id, qtype, accept, scored, group_key, word_limit) values\n${keys.join(',\n')}\non conflict (page_path, q_key) do update set ex_id = excluded.ex_id, qtype = excluded.qtype, accept = excluded.accept, scored = excluded.scored, group_key = excluded.group_key, word_limit = excluded.word_limit;\n` +
      `select count(*) as answers_loaded from public.homework_page_keys where page_path like '/practice/reading-full/%';\n`
  )
  writeFileSync(
    join(PRIVATE, 'extras_reading_full.sql'),
    `insert into public.native_page_extras (page_path, data) values\n${extras.join(',\n')}\non conflict (page_path) do update set data = excluded.data;\nselect count(*) as pages_with_extras from public.native_page_extras;\n`
  )
}

// ---------- Grammar lessons (2026-12-29) ----------
for (const name of readdirSync(join(LESSON_SRC, 'grammar')).sort()) {
  if (!name.endsWith('.html')) continue
  const url = `/practice/grammar/${name}`
  try {
    const page = readFileSync(join(LESSON_SRC, 'grammar', name), 'utf8')
    if (movedAway(page, url, 'grammar')) continue
    const { content: out, answers } = grammarLesson(page, url)
    LESSON_ANSWERS[url] = answers
    const outFile = join(OUT, 'grammar', name.replace(/\.html$/, '.json'))
    mkdirSync(dirname(outFile), { recursive: true })
    writeFileSync(outFile, JSON.stringify(out))
    index[url] = 'grammar'
    report.built.push(url)
  } catch (e) {
    report.failed.push([url, e.message])
  }
}

// ---------- Pages with a script of their own: Writing, lessons, Writing Lab, Shadowing (2026-12-29) ----------
const PORTS = new Map()
const PORT_DIR = join(ROOT, 'src/components/practice/ports')
const PIC_DIR = join(OUT, 'pictures')
const savePicture = (kind, bytes) => {
  const name = `${createHash('sha1').update(bytes).digest('hex').slice(0, 16)}.${kind === 'jpeg' ? 'jpg' : kind.replace('+xml', '')}`
  mkdirSync(PIC_DIR, { recursive: true })
  if (!existsSync(join(PIC_DIR, name))) writeFileSync(join(PIC_DIR, name), bytes)
  return `/native/pictures/${name}`
}
const portFiles = (dir) =>
  readdirSync(join(SRC, dir), { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? portFiles(`${dir}/${d.name}`) : d.name.endsWith('.html') && d.name !== 'index.html' ? [`${dir}/${d.name}`] : []))
for (const rel of ['writing', 'task1-lessons', 'task2-lessons', 'writing-lab', 'shadowing'].flatMap(portFiles).sort()) {
  const url = `/practice/${rel}`
  try {
    const { content, engine, module } = portPage(readFileSync(join(SRC, rel), 'utf8'), url, savePicture)
    let name = engine
    for (let n = 2; PORTS.has(name) && PORTS.get(name) !== module; n += 1) name = `${engine}-${n}`
    PORTS.set(name, module)
    const outFile = join(OUT, rel.replace(/\.html$/, '.json'))
    mkdirSync(dirname(outFile), { recursive: true })
    writeFileSync(outFile, JSON.stringify({ ...content, engine: name }))
    index[url] = 'port'
    report.built.push(url)
  } catch (e) {
    report.failed.push([url, e.message])
  }
}

// ---------- Vocabulary units (2026-12-29) ----------
// Their exercises changed (no speaking part any more), so the answers in the database are replaced as well.
const VOCAB = []
const saveSound = (bytes) => {
  const name = `${createHash('sha1').update(bytes).digest('hex').slice(0, 16)}.mp3`
  mkdirSync(join(OUT, 'sound'), { recursive: true })
  if (!existsSync(join(OUT, 'sound', name))) writeFileSync(join(OUT, 'sound', name), bytes)
  return `/native/sound/${name}`
}
for (const book of ['vocabulary', 'vocabulary-advanced']) {
  for (const name of readdirSync(join(LESSON_SRC, book)).sort()) {
    if (!name.endsWith('.html')) continue
    const url = `/practice/${book}/${name}`
    try {
      const page = readFileSync(join(LESSON_SRC, book, name), 'utf8')
      if (movedAway(page, url, 'vocabulary')) continue
      const made = vocabularyUnit(page, url, saveSound, savePicture)
      LESSON_ANSWERS[url] = made.answers
      const outFile = join(OUT, book, name.replace(/\.html$/, '.json'))
      mkdirSync(dirname(outFile), { recursive: true })
      writeFileSync(outFile, JSON.stringify(made.content))
      VOCAB.push([url, made])
      index[url] = 'vocabulary'
      report.built.push(url)
    } catch (e) {
      report.failed.push([url, e.message])
    }
  }
}
if (Object.keys(LESSON_ANSWERS).length && existsSync(PRIVATE)) writeFileSync(join(PRIVATE, 'lesson_answers.json'), JSON.stringify(LESSON_ANSWERS))
if (VOCAB.length && existsSync(PRIVATE)) {
  // { page: [exercises, { exercise: [type, scored, [answers of item 0, of item 1...]] }] }: small enough for one paste.
  const all = Object.fromEntries(
    VOCAB.map(([u, m]) => {
      const ex = {}
      for (const k of m.keys) (ex[k.ex] ||= [k.type, k.scored, []])[2].push(k.accept)
      return [u.replace('/practice/', '').replace('.html', ''), [m.total, ex]]
    })
  )
  const json = JSON.stringify(all)
  if (json.includes('$vk$')) throw new Error('Vocabulary answers contain $vk$')
  writeFileSync(
    join(PRIVATE, 'keys_vocabulary.sql'),
    `-- Vocabulary: the answers and the number of exercises of the 40 units (the speaking part was taken away).
begin;
create temp table vk on commit drop as
  select '/practice/' || p.key || '.html' as page, (p.value ->> 0)::integer as total, p.value -> 1 as ex
    from jsonb_each($vk$${json}$vk$::jsonb) p;
delete from public.homework_page_keys where page_path in (select page from vk);
insert into public.homework_pages (page_path, kind, counter_total) select page, 'vocabulary', total from vk
  on conflict (page_path) do update set kind = excluded.kind, counter_total = excluded.counter_total;
insert into public.homework_page_keys (page_path, q_key, ex_id, qtype, accept, scored)
  select vk.page, e.key || '#' || (a.n - 1), e.key, e.value ->> 0, a.value, (e.value ->> 1)::boolean
    from vk, jsonb_each(vk.ex) e, jsonb_array_elements(e.value -> 2) with ordinality a(value, n);
commit;
select count(*) as vocabulary_answers from public.homework_page_keys where page_path like '/practice/vocabulary%';
`
  )
}

mkdirSync(PORT_DIR, { recursive: true })
for (const [name, module] of PORTS) writeFileSync(join(PORT_DIR, `${name}.js`), module)

mkdirSync(OUT, { recursive: true })
writeFileSync(join(OUT, 'index.json'), JSON.stringify(index))
// Private Workshop parts -> SQL, two files of about 1 MB (the SQL editor refuses about 2 MB in one query).
// The JSON goes in $wk$ quotes, because the text is full of apostrophes that broke the '' version on paste.
if (Object.keys(EXTRAS).length && existsSync(PRIVATE)) {
  const rows = Object.entries(EXTRAS).map(([u, d]) => {
    const j = JSON.stringify(d)
    if (j.includes('$wk$')) throw new Error('Workshop text contains $wk$: ' + u)
    return `('${u.replace(/'/g, "''")}', $wk$${j}$wk$::jsonb)`
  })
  const total = rows.reduce((n, r) => n + Buffer.byteLength(r), 0)
  let acc = 0
  let cut = rows.length
  for (let k = 0; k < rows.length; k++) {
    acc += Buffer.byteLength(rows[k])
    if (acc > total / 2) {
      cut = k
      break
    }
  }
  const files = [rows.slice(0, cut), rows.slice(cut)].filter((f) => f.length)
  files.forEach((rs, i) => {
    writeFileSync(
      join(PRIVATE, `workshop_HALF_${i + 1}_of_${files.length}.sql`),
      `insert into public.native_page_extras (page_path, data) values\n${rs.join(',\n')}\non conflict (page_path) do update set data = excluded.data;\nselect count(*) as workshop_pages_loaded from public.native_page_extras;\n`
    )
  })
  console.log(`private Workshop parts: ${rows.length} pages in ${files.length} SQL files in ${PRIVATE}`)
} else if (Object.keys(EXTRAS).length) console.log(`NOTE: private folder ${PRIVATE} not found, Workshop SQL not written`)
if (READING_CSS.size) writeFileSync(join(tmpdir(), 'ielts-reading-source.css'), [...READING_CSS].join('\n'))
console.log(`built ${report.built.length} pages; failed ${report.failed.length}`)
for (const f of report.failed) console.log('  FAILED', f[0], '-', f[1])
