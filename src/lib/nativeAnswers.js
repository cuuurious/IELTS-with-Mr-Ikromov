// Pure helpers for the site's own practice screens (no network), so they can be tested with node --test.

/** Numbers of the questions on the screen, in order. */
export function questionNumbers(content) {
  if (!content?.parts) return Object.keys(content?.qs || {}).map(Number).sort((a, b) => a - b) // Reading: no parts
  const out = []
  for (const p of content.parts) for (let q = p.from; q <= p.to; q += 1) if (content.qs?.[q]) out.push(q)
  return out
}

/** Is question q answered? `ans` keeps text by number, and "choose two" picks as ans['p'+g] = ['A','D']. */
export function isAnswered(content, ans, q) {
  const t = content?.qs?.[q]
  if (!t) return false
  if (t.type === 'pick') return (ans[`p${t.g}`] || []).length > t.idx
  if (t.type === 'multi') return (ans.m || []).length > t.idx
  return String(ans[q] ?? '').trim() !== ''
}

/** The answers in the server's shape: { "<question number>": "<answer>" }. */
export function toServerAnswers(content, ans) {
  const out = {}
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
