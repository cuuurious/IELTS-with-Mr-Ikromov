// The 30 Grammar lessons (grammar/lesson-NN.html, 2026-12-29). They share one engine and one style sheet, which now
// live in src/components/practice (grammarEngine.js, grammarCss.js); each lesson keeps its text and its exercises.
import vm from 'node:vm'

/**
 * The lesson marks every answer at once, so the browser needs the answers. They are not written as plain text:
 * the exercises are scrambled (this only stops reading them from the file; the homework score is marked on the server).
 */
export function scramble(value, word) {
  const bytes = Buffer.from(JSON.stringify(value), 'utf8')
  for (let i = 0; i < bytes.length; i += 1) bytes[i] ^= (word.charCodeAt(i % word.length) + i * 7) & 255
  return bytes.toString('base64')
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
  const shown = Object.fromEntries(used.map((id) => [id, ex[id]]))
  const title = (html.match(/<title>([^<]*)<\/title>/)?.[1] || '').split(' · ').slice(0, 2).join(' · ')
  return { v: 1, kind: 'grammar', url, title, body, exercises: scramble(shown, url), dice, main, qs }
}
