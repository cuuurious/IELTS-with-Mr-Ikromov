// Pure helpers for the site's own practice screens (no network), so they can be tested with node --test.

/** Grammar lessons and Vocabulary units: every answer is marked at once, the first answers are the score. */
export const isLesson = (content) => content?.kind === 'grammar' || content?.kind === 'vocabulary'

/** Numbers of the questions on the screen, in order. */
export function questionNumbers(content) {
  if (isLesson(content)) return Object.keys(content.qs) // 'e1#0' = first item of exercise e1
  if (!content?.parts) return Object.keys(content?.qs || {}).map(Number).sort((a, b) => a - b) // Reading: no parts
  const out = []
  for (const p of content.parts) for (let q = p.from; q <= p.to; q += 1) if (content.qs?.[q]) out.push(q)
  return out
}

/**
 * How many exercises are finished. Grammar: every item of the main path right. Vocabulary: the unit says itself when
 * an exercise is finished (every answer checked; the matching games and tick lists played to the end).
 */
export function lessonProgress(content, ans) {
  if (content.kind === 'vocabulary') return { done: content.ids.filter((id) => (ans.done || []).includes(id)).length, total: content.ids.length }
  const right = {}
  for (const [key, , ok] of ans.log || []) if (ok) (right[key.split('#')[0]] ||= new Set()).add(key)
  const ids = Object.keys(content.main)
  return { done: ids.filter((id) => (right[id]?.size || 0) >= content.main[id]).length, total: ids.length }
}

/** Is question q answered? `ans` keeps text by number, and "choose two" picks as ans['p'+g] = ['A','D']. */
export function isAnswered(content, ans, q) {
  const t = content?.qs?.[q]
  if (!t) return false
  if (content.kind === 'grammar') return (ans.log || []).some((e) => e[0] === q && e[2])
  if (content.kind === 'vocabulary') return (ans.log || []).some((e) => e[0] === q)
  if (t.type === 'pick') return (ans[`p${t.g}`] || []).length > t.idx
  if (t.type === 'multi') return (ans.m || []).length > t.idx
  return String(ans[q] ?? '').trim() !== ''
}

/** The answers in the server's shape: { "<question number>": "<answer>" }. */
export function toServerAnswers(content, ans) {
  const out = {}
  if (isLesson(content)) {
    // The lesson scores "right first time", so the first answer to each question is the one that counts.
    for (const [key, value] of ans.log || []) if (content.qs[key] && !(key in out)) out[key] = String(value ?? '').slice(0, 200)
    return out
  }
  for (const q of questionNumbers(content)) {
    const t = content.qs[q]
    let v
    if (t.type === 'pick') v = [...(ans[`p${t.g}`] || [])].sort()[t.idx]
    else if (t.type === 'multi') v = [...(ans.m || [])].sort()[t.idx] // Reading "choose TWO letters"
    else v = ans[q]
    v = String(v ?? '').trim().slice(0, 200)
    if (v) out[String(q)] = v
  }
  return out
}

/** The exercises of a lesson as the page needs them (see scramble() in tools/native-pages/grammar.mjs). */
export function unscramble(text, word) {
  const bytes = Uint8Array.from(atob(text), (c) => c.charCodeAt(0))
  for (let i = 0; i < bytes.length; i += 1) bytes[i] ^= (word.charCodeAt(i % word.length) + i * 7) & 255
  return JSON.parse(new TextDecoder().decode(bytes))
}
