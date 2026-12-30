// The 30 Grammar lessons (grammar/lesson-NN.html, 2026-12-29). They share one engine and one style sheet, which now
// live in src/components/practice (grammarEngine.js, grammarCss.js); each lesson keeps its text and its exercises.
import vm from 'node:vm'
import { createHash } from 'node:crypto'

/** The same mixed order every time the pages are built (`word` decides it). */
export function mixed(list, word) {
  const rank = (i) => createHash('sha1').update(`${word}|${i}`).digest('hex')
  return list.map((x, i) => [rank(i), x]).sort((x, y) => (x[0] < y[0] ? -1 : 1)).map((x) => x[1])
}

/**
 * Takes the answers out of an exercise (2026-12-29): the page keeps the questions, the answers go to the server's
 * table lesson_answers as { "e1#0": { a: [accepted], e: explanation, k: how to compare } } and only the server marks.
 */
function withoutAnswers(id, ex, answers) {
  const out = { ...ex }
  const put = (i, a, e) => {
    answers[`${id}#${i}`] = { a, ...(e ? { e } : {}), ...(ex.type === 'gap' || ex.type === 'tiles' ? { k: ex.type } : {}) }
  }
  const list = (a) => (Array.isArray(a) ? a : [a]).map(String)
  if (ex.type === 'memory') {
    delete out.pairs
    out.terms = ex.pairs.map((p) => p[0])
    out.defs = mixed(ex.pairs.map((p) => p[1]), `${id}${ex.title}`)
    ex.pairs.forEach((p, i) => put(i, [p[1]]))
    return out
  }
  if (ex.type === 'match') out.o = mixed(ex.o, `${id}${ex.title}`)
  let n = 0
  out.items = ex.items.map((it, i) => {
    const { a, e, ...rest } = it
    if (ex.type === 'gap') {
      const each = Array.isArray(a) && Array.isArray(a[0]) ? a : [a]
      rest.w = each.map((x) => Math.max(...list(x).map((t) => t.length)))
      each.forEach((x) => put(n++, list(x)))
      if (each.length !== it.t.split('___').length - 1) throw new Error(`exercise ${id}: gaps and answers differ`)
    } else if (ex.type === 'tiles') {
      // the first word loses its capital letter, so the tiles do not show where the sentence starts
      const words = a[0].split(' ').map((w, k) => (k === 0 && w !== 'I' && !/^I['’]/.test(w) ? w.charAt(0).toLowerCase() + w.slice(1) : w))
      rest.w = mixed(words, `${id}${i}`)
      put(i, list(a), e)
    } else put(i, list(a), e)
    return rest
  })
  return out
}

const units = (ex) => {
  if (ex.type === 'memory') return ex.pairs.length
  if (ex.type !== 'gap') return ex.items.length
  return ex.items.reduce((n, it) => n + it.t.split('___').length - 1, 0)
}

export function grammarLesson(html, url) {
  const scripts = [...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1])
  const data = scripts.find((s) => /\bEX\b/.test(s) && !/buildGap/.test(s))
  if (!data) throw new Error('no exercises')
  const box = { window: {} }
  vm.createContext(box)
  vm.runInContext(`${data}\n;this.OUT = JSON.stringify({ ex: typeof EX !== 'undefined' ? EX : window.EX, dice: window.LESSON_DICE || null })`, box)
  const { ex, dice } = JSON.parse(box.OUT)
  let body = html.slice(html.indexOf('<body'), html.indexOf('</body>'))
  body = body.replace(/^<body[^>]*>/, '').replace(/<script[^>]*>[\s\S]*?<\/script>/g, '').trim()
  if (/\son[a-z]+="|<style|<iframe/i.test(body)) throw new Error('the page has its own code in the text')
  // The exercises of the main path (not in a "More practice" box) in page order.
  const main = {}
  const qs = {}
  const used = []
  let from = 0
  const folds = [...body.matchAll(/<details[^>]*class="[^"]*\bmore\b[^"]*"[\s\S]*?<\/details>/g)].map((m) => [m.index, m.index + m[0].length])
  for (const m of body.matchAll(/data-ex="([^"]+)"/g)) {
    const id = m[1]
    from = m.index
    if (!ex[id]) throw new Error(`exercise ${id} has no data`)
    used.push(id)
    if (folds.some(([a, b]) => from > a && from < b)) continue
    if (ex[id].quick) continue // quick checks never counted for homework
    main[id] = units(ex[id])
    if (ex[id].type !== 'memory') for (let i = 0; i < main[id]; i += 1) qs[`${id}#${i}`] = { type: 'item' }
  }
  const answers = {}
  const shown = Object.fromEntries(used.map((id) => [id, withoutAnswers(id, ex[id], answers)]))
  const title = (html.match(/<title>([^<]*)<\/title>/)?.[1] || '').split(' · ').slice(0, 2).join(' · ')
  return { content: { v: 2, kind: 'grammar', url, title, body, items: shown, dice, main, qs }, answers }
}
