// The 40 Vocabulary units (vocabulary/unit-NN.html and vocabulary-advanced/unit-NN.html, 2026-12-29). They share one
// script, which now lives in src/components/practice/vocabEngine.js; each unit keeps its text, words, sounds and exercises.
import vm from 'node:vm'
import { portCss } from '../../src/components/practice/portEnv.js'

/** The answers of one exercise in the shape of the server's keys. */
function keysOf(e) {
  const at = (i, accept, scored = true) => ({ q: `${e.id}#${i}`, ex: e.id, type: e.type, accept: [...new Set(accept.map(String))], scored })
  if (e.type === 'choice') return e.items.map((x, i) => at(i, [x.a]))
  if (e.type === 'classify') return e.items.map((x, i) => at(i, [x[1]]))
  if (e.type === 'gaps') return e.items.flatMap((x) => x.a).map((a, i) => at(i, a))
  if (e.type === 'form') return e.answers.map((a, i) => at(i, a))
  if (e.type === 'pick') return e.items.map((x, i) => at(i, [x[1] ? 1 : 0]))
  if (e.type === 'multi') return e.items.map((x, i) => at(i, x[1], false)) // any right box is enough: never scored
  return []
}

/**
 * Takes the answers out of an exercise (2026-12-29). They go to the server's table lesson_answers as
 * { "1.2": { "0": { a, n, ev } } }; the page asks for them when the student presses Check.
 */
function withoutAnswers(e, answers) {
  const out = { ...e }
  const mine = {}
  if (e.type === 'choice') {
    out.items = e.items.map(({ a, note, ...rest }, i) => {
      mine[i] = { a, ...(note ? { n: note } : {}), ...(e.ev?.[i] ? { ev: e.ev[i] } : {}) }
      return rest
    })
    delete out.ev
  } else if (e.type === 'classify') {
    e.items.forEach((x, i) => (mine[i] = { a: x[1] }))
    out.items = e.items.map((x) => [x[0]])
  } else if (e.type === 'gaps') {
    let k = 0
    out.items = e.items.map(({ a, n, ...rest }, i) => {
      a.forEach((x) => (mine[k++] = { a: x }))
      if (n) mine[`n${i}`] = { n }
      return { ...rest, g: a.length }
    })
  } else if (e.type === 'form') {
    e.answers.forEach((a, i) => (mine[i] = { a }))
    delete out.answers
    out.g = e.answers.length
  } else if (e.type === 'pick') {
    e.items.forEach((x, i) => (mine[i] = { a: x[1] ? 1 : 0 }))
    out.items = e.items.map((x) => [x[0]])
    out.need = e.items.filter((x) => x[1]).length
  } else if (e.type === 'multi') {
    e.items.forEach((x, i) => (mine[i] = { a: x[1] }))
    out.items = e.items.map((x) => [x[0]])
  } else if (e.type === 'write' && e.model) {
    mine[0] = { a: e.model }
    out.model = true
  }
  if (Object.keys(mine).length) answers[e.id] = mine
  return out
}

/** `saveSound(bytes)` writes a recording as a file of the site and returns its address. */
export function vocabularyUnit(html, url, saveSound, savePicture) {
  const script = html.match(/<script>([\s\S]*?)<\/script>/)[1]
  const box = { window: {} }
  vm.runInNewContext(script.slice(0, script.indexOf('\n(function(){')), box)
  const { AUDIO = {}, WORDS, SENT, SCRIPTS = {}, UNIT } = JSON.parse(JSON.stringify(box.window))
  if (!WORDS || !SENT || !UNIT) throw new Error('no words, sentences or exercises')
  const pictures = (t) => t.replace(/data:image\/([a-z+]+);base64,([A-Za-z0-9+/=]+)/g, (m, kind, b64) => savePicture(kind, Buffer.from(b64, 'base64')))
  const unit = JSON.parse(pictures(JSON.stringify(UNIT)))
  const audio = Object.fromEntries(Object.entries(AUDIO).map(([k, v]) => [k, saveSound(Buffer.from(v.split(',')[1], 'base64'))]))
  const css = portCss([...html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map((m) => m[1]).join('\n'))
  const body = pictures(html.slice(html.indexOf('>', html.indexOf('<body')) + 1, html.indexOf('<script>'))).trim()
  if (/\son[a-z]+="|<style|<iframe|data:/i.test(body)) throw new Error('the page has its own code in the text')
  const all = [...unit.sections.flatMap((s) => s.ex), ...unit.test.ex]
  const ids = ['wm', 'ws', ...all.map((e) => e.id)]
  if (new Set(ids).size !== ids.length) throw new Error('two exercises with one number')
  if (unit.total !== ids.length) throw new Error(`the page counts ${unit.total} exercises, it has ${ids.length}`)
  for (const e of all) {
    if (e.type === 'gaps' && e.items.some((x) => x.h.split('{}').length - 1 !== x.a.length)) throw new Error(`exercise ${e.id}: gaps and answers differ`)
    if (e.type === 'form' && e.html.split('{}').length - 1 !== e.answers.length) throw new Error(`exercise ${e.id}: gaps and answers differ`)
    if (e.audio && !audio[e.aud]) throw new Error(`exercise ${e.id} has no recording`)
    if (/speak|cue|checklist/.test(e.type)) throw new Error(`exercise ${e.id} is a speaking exercise`)
  }
  const keys = all.flatMap(keysOf)
  const qs = Object.fromEntries(keys.filter((k) => k.scored).map((k) => [k.q, { type: 'item' }]))
  const answers = {}
  unit.sections.forEach((x) => (x.ex = x.ex.map((e) => withoutAnswers(e, answers))))
  unit.test.ex = unit.test.ex.map((e) => withoutAnswers(e, answers))
  const title = html.match(/<title>([^<]*)<\/title>/)[1].replace(/&middot;/g, '·').replace(/&mdash;/g, '—').replace(/&#39;/g, "'").replace(/&amp;/g, '&')
  return { content: { v: 2, kind: 'vocabulary', url, title, css, body, words: WORDS, sent: SENT, scripts: SCRIPTS, audio, items: unit, ids, qs }, keys, answers, total: ids.length }
}
