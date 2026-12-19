// Makes the site's Reading screen styles from the old Reading pages' styles (2026-12-19).
//   node tools/native-pages/scope-css.mjs   (after build.mjs, which leaves the old styles in the temp folder)
// Keeps the question and passage rules, scoped under .nr, and drops the old page's header, footer, pop-ups,
// Workshop and dark-mode rules (the site supplies those).
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'

const src = readFileSync(join(tmpdir(), 'ielts-reading-source.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
const DROP = /(^|[\s,.#>+~])(body\.dark|\.dark|\.header|\.footer|\.modal|#ws|\.ws-|\.badge|\.highlight-popup|\.review-grid|\.score-hero|\.big-num|\.verdict|#evid|\.ev-|\.tts|\.toast|\.divider|\.test-container|#answerReviewList|\.answer-review|\.mobile-tabs|\.flag-)/
function parse(css) {
  const out = []
  let i = 0
  while (i < css.length) {
    const open = css.indexOf('{', i)
    if (open < 0) break
    const head = css.slice(i, open).trim()
    let depth = 1
    let k = open + 1
    while (k < css.length && depth) {
      if (css[k] === '{') depth += 1
      else if (css[k] === '}') depth -= 1
      k += 1
    }
    const inner = css.slice(open + 1, k - 1)
    out.push({ head, inner })
    i = k
  }
  return out
}
const scopeSel = (sel) =>
  sel
    .split(',')
    .map((s) => s.trim())
    .filter((s) => s && !DROP.test(s))
    .map((s) => (s === '*' ? '.nr *' : /^(html|body|:root)$/.test(s) ? '.nr' : `.nr ${s.replace(/^(html|body)\s+/, '')}`))
    .join(',')
const seen = new Set()
const lines = []
function emit(rules, wrap) {
  const body = []
  for (const r of rules) {
    if (r.head.startsWith('@keyframes')) {
      body.push(`${r.head}{${r.inner}}`)
      continue
    }
    if (r.head.startsWith('@media')) {
      emit(parse(r.inner), r.head)
      continue
    }
    if (r.head.startsWith('@')) continue
    const sel = scopeSel(r.head)
    if (!sel) continue
    body.push(`${sel}{${r.inner.trim()}}`)
  }
  const text = wrap ? `${wrap}{${body.join('')}}` : body.join('\n')
  for (const t of wrap ? [text] : body) {
    if (seen.has(t)) continue
    seen.add(t)
    lines.push(t)
  }
}
emit(parse(src), null)
const css = lines.join('\n').replace(/height:100vh;?|overflow:hidden;?/g, (m) => (m.startsWith('height') ? '' : m))
writeFileSync(
  'src/components/practice/nativeReadingSource.js',
  `// Made by tools/native-pages/scope-css.mjs from the old Reading pages' styles. Do not edit by hand.\nexport const READING_SOURCE_CSS = ${JSON.stringify(css)}\n`
)
console.log('rules', lines.length, 'bytes', css.length)

// The Workshop's styles (.ws-*, .ev-*), scoped under .nw (the Workshop panel of the site's Reading screen).
const wsSeen = new Set()
const wsLines = []
const WS = /\.ws-|#ws|\.ev-/
const wsScope = (sel) =>
  sel
    .split(',')
    .map((s) => s.trim())
    .filter((s) => s && WS.test(s) && !/body\.dark|\.dark\b/.test(s))
    .map((s) => (s === '#ws-overlay' ? '.nw' : s.startsWith('#ws-overlay') ? `.nw${s.slice('#ws-overlay'.length)}` : `.nw ${s}`))
    .join(',')
function emitWs(rules, wrap) {
  for (const r of rules) {
    if (r.head.startsWith('@media')) {
      emitWs(parse(r.inner), r.head)
      continue
    }
    if (r.head.startsWith('@keyframes')) {
      if (/ws-|ev-/.test(r.head)) {
        const t = `${r.head}{${r.inner}}`
        if (!wsSeen.has(t)) wsSeen.add(t) || wsLines.push(t)
      }
      continue
    }
    if (r.head.startsWith('@')) continue
    const sel = wsScope(r.head)
    if (!sel) continue
    const t = wrap ? `${wrap}{${sel}{${r.inner.trim()}}}` : `${sel}{${r.inner.trim()}}`
    if (wsSeen.has(t)) continue
    wsSeen.add(t)
    wsLines.push(t)
  }
}
emitWs(parse(src), null)
const wsCss = wsLines.join('\n').replace(/\.nw\{display:none;position:fixed;inset:0;z-index:9999;/, '.nw{position:absolute;inset:0;z-index:30;')
writeFileSync(
  'src/components/practice/nativeWorkshopCss.js',
  `// Made by tools/native-pages/scope-css.mjs from the old Reading pages' Workshop styles. Do not edit by hand.\nexport const WORKSHOP_CSS = ${JSON.stringify(wsCss)}\n`
)
console.log('workshop rules', wsLines.length, 'bytes', wsCss.length)
