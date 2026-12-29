/*
 * Full Reading tests: what the server gives out after the hand-in is kept small, so sentences of the passage are
 * sent as their ids ("s1_14"). This turns them back into text for the Workshop and the explanations.
 */
const NONE = 'None of these sentences answers the question.'

/** Every sentence of the passage by its id. `read(html)` gives the plain text of a piece of HTML. */
export function sentencesOf(passage, read) {
  const out = {}
  for (const m of String(passage || '').matchAll(/<span class="sent" id="([^"]+)">([\s\S]*?)<\/span>/g)) out[m[1]] = read(m[2])
  return out
}

const pairLine = ([a, sign, b]) =>
  sign === '=' ? `<i>${a}</i> = <i>${b}</i>` : sign === '≠' ? `<i>${a}</i> is not the same as <i>${b}</i>` : `<i>${a}</i>: the passage only says <i>${b}</i>`

export function openFullExtras(x, sent) {
  if (!x?.full) return x
  const text = (id) => sent[id] || id
  const expl = {}
  const workshops = x.full.map((part) => ({
    ptab: part.ptab,
    evid: part.q.map((e) => {
      const lines = (e.p || []).map(pairLine)
      expl[e.n] = {
        en: `Answer: <b>${e.a}</b>.${e.w ? ` ${e.w}` : ''}${lines.length ? ` In the question and in the passage: ${lines.join('; ')}.` : ''}`,
        uz: '',
        at: [text(e.at)],
      }
      const o = e.o.map(text)
      const none = e.a === 'NOT GIVEN'
      let ev = o[e.c]
      for (const [, sign, b] of e.p || []) if (sign === '=' && ev.includes(b) && !ev.includes(`\u0001${b}`)) ev = ev.replace(b, `\u0001${b}\u0002`)
      return { n: String(e.n), lab: e.k, q: e.t, g: e.a, o: [...o, NONE], c: none ? o.length : e.c, ev }
    }),
  }))
  return { expl, workshops }
}
