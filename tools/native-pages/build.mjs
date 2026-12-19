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

function listening(folder, kind) {
  const dir = join(SRC, folder)
  if (!existsSync(dir)) return
  for (const name of readdirSync(dir).sort()) {
    if (!name.endsWith('.html')) continue
    const url = `/practice/${folder}/${name}`
    const html = readFileSync(join(dir, name), 'utf8')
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
  const dir = join(SRC, 'reading')
  if (!existsSync(dir)) return
  for (const e of readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    if (e.isDirectory()) {
      for (const name of readdirSync(join(dir, e.name)).sort()) if (name.endsWith('.html')) readingPage(`/practice/reading/${e.name}/${name}`, join(dir, e.name, name))
    } else if (e.name.endsWith('.html')) readingPage(`/practice/reading/${e.name}`, join(dir, e.name))
  }
}
readingAll()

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
