// Full Reading tests (reading-full/*.html, 2026-12-29): three passages and 40 questions in one page.
// Returns the site content (no answers), the answer keys and the answer-showing extras (both private).

const plain = (t) =>
  String(t || '')
    .replace(/<[^>]+>/g, '')
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&ndash;/g, '–')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim()

// Sub-headings that were printed inside the first sentence of their paragraph ("Schools respond As the sleep research...").
const SUBHEADS = [
  'The creation of Mesopotamian cities', 'Reasons for the creation of cities in Mesopotamia', 'Changes in the organisation of farming', 'The role of the temples', 'The emergence of writing',
  'General Information', 'Theory and Methods', 'Choosing Courses', 'Authenticity and Replication', 'French Painting 1880–1912', 'Medieval European Art', 'Reception of Classical European Art', 'Women, Art and Culture in Early Modern Europe',
  'The melatonin shift', 'Schools respond',
  'Physical features of giraffes: study findings',
  'Cooking on a cleaner fuel', 'Getting smoke out of the house', 'Cutting smoke volumes in improved biomass stoves', 'Reducing the need for fire', 'Changing patterns of behaviour',
]
const HEAD_RE = new RegExp(`(<p[^>]*><span class="sent" id="[^"]+">)(${SUBHEADS.join('|')}) (?=[A-Z])`, 'g')
const HEAD_IN_TEXT = new RegExp(`^(${SUBHEADS.join('|')}) (?=[A-Z])`)
const sentence = (t) => plain(t).replace(HEAD_IN_TEXT, '')

/** Cuts the body into its three passages and three question lists. */
function cut(body) {
  const out = []
  for (let i = 0; i < 3; i += 1) {
    const p0 = `<div class="passage-container" id="passage-container-${i}">`
    const q0 = `<div class="questions-container" id="questions-container-${i}">`
    const a = body.indexOf(p0)
    const b = body.indexOf('<div class="divider"></div>', a)
    const c = body.indexOf(q0, b)
    const d = i < 2 ? body.indexOf(`<div class="part" data-part="${i + 1}">`, c) : body.indexOf('<div class="ws-overlay"', c)
    if (a < 0 || b < 0 || c < 0 || d < 0) throw new Error(`passage ${i + 1} not found`)
    out.push({ passage: body.slice(a + p0.length, b), questions: body.slice(c + q0.length, d) })
  }
  return out
}
/** Drops the closing tags that belong to the wrappers, so the piece is balanced. */
function balance(h, where) {
  const open = (h.match(/<div\b/g) || []).length
  let close = (h.match(/<\/div>/g) || []).length
  let s = h.replace(/<!--[\s\S]*?-->/g, '').trim()
  while (close > open && /<\/div>$/.test(s)) {
    s = s.replace(/<\/div>$/, '').trim()
    close -= 1
  }
  if (close !== open) throw new Error(`tags do not match in ${where}`)
  return s
}

function questionsHtml(h, groups) {
  let s = h
  // one number per line: the number was printed in front of the line and again at the gap
  s = s.replace(/<div class="q-row"><span class="q-num">(\d+)<\/span>((?:(?!<\/div>)[\s\S])*?<span class="q-num">\1<\/span>)/g, '<div class="q-row">$2')
  // a stem that was cut into two lines
  s = s.replace(/<\/span><\/div>(?:<div class="q-group-instructions"><\/div>)<div class="mcq-stem"[^>]*><span>(?!<span)/g, ' ')
  s = s.replace(/<div class="q-group-instructions"><\/div>/g, '')
  // each multiple-choice question becomes one block, as on the other Reading screens
  s = s.replace(/<div class="mcq-stem"[^>]*>[\s\S]*?<\/div>(?:<label class="mcq-option">[\s\S]*?<\/label>)+/g, (m) => `<div class="mcq-block">${m}</div>`)
  s = s.replace(/<input type="checkbox" data-mgroup="([^"]+)" data-pick="(\d+)" value="([A-Z])">/g, (_, gid, max, v) => {
    if (!groups[gid]) throw new Error(`unknown group ${gid}`)
    return `<input type="checkbox" name="qp${groups[gid]}" data-g="${groups[gid]}" data-max="${max}" value="${v}">`
  })
  return s
}

const QTYPE = { select: 'choice', radio: 'choice', text: 'text', heading: 'heading', multi: 'multi' }

export function fullTest({ body, cfg, list, loc, ws, clean }) {
  const pieces = cut(body)
  const groups = {}
  for (const q of list) if (q.kind === 'multi' && !groups[q.group]) groups[q.group] = q.n
  const parts = cfg.parts.map((p, i) => ({ n: i + 1, from: p.qstart, to: p.qend, title: p.title }))
  const wrap = (i, h) => `<div class="nr-part" data-part="${i}">${h}</div>`
  const passage = pieces.map((p, i) => wrap(i, balance(clean(p.passage).replace(HEAD_RE, '<p class="nr-subhead"><b>$2</b></p>$1'), `passage ${i + 1}`))).join('')
  const questions = pieces.map((p, i) => wrap(i, balance(questionsHtml(clean(p.questions), groups), `questions ${i + 1}`))).join('')
  const sent = {}
  for (const m of passage.matchAll(/<span class="sent" id="([^"]+)">([\s\S]*?)<\/span>/g)) sent[m[1]] = sentence(m[2])

  const ids = Object.fromEntries(Object.entries(sent).map(([id, t]) => [t, id]))

  const qs = {}
  const keys = []
  const answers = {}
  const proof = {}
  ws.parts.forEach((p) => p.evidence.forEach((e) => (proof[e.q] = e)))
  for (const q of list) {
    const multi = q.kind === 'multi'
    qs[q.n] = multi ? { type: 'pick', g: groups[q.group], idx: q.idx } : { type: q.kind === 'text' ? 'text' : q.kind === 'heading' ? 'heading' : 'choice' }
    const ok = multi ? questions.includes(`data-g="${groups[q.group]}"`) : q.kind === 'heading' ? passage.includes(`data-qnum="${q.n}"`) : questions.includes(`name="q${q.n}"`)
    if (!ok) throw new Error(`no box for question ${q.n}`)
    let accept = multi ? q.groupAns : q.ao || (Array.isArray(q.ans) ? q.ans : [q.ans])
    // a hyphen or a space is the same answer (the old page allowed it, the server compares letter by letter)
    if (q.kind === 'text') accept = [...new Set([...accept, ...accept.filter((a) => /\w-\w/.test(a)).map((a) => a.replace(/(\w)-(?=\w)/g, '$1 '))])]
    keys.push({ q: String(q.n), type: QTYPE[q.kind], accept, group: multi ? `g${groups[q.group]}` : null })
    answers[q.n] = multi ? q.groupAns.join(', ') : accept[0]
    const e = proof[q.n]
    if (!e || !sent[loc[q.n]]) throw new Error(`no evidence for question ${q.n}`)
  }

  const workshops = []
  const after = []
  ws.parts.forEach((p) => {
    const words = p.vocab.map((v) => ({ head: v.w, pos: v.pos, df: v.d, uz: v.uz, ex: v.ex }))
    const cloze = p.vocab.map((v) => {
      const at = v.ex.toLowerCase().indexOf(v.form.toLowerCase())
      if (at < 0) throw new Error(`the word "${v.w}" is not in its example`)
      return { pre: v.ex.slice(0, at), post: v.ex.slice(at + v.form.length), tok: v.ex.slice(at, at + v.form.length), uz: v.uz, df: v.d }
    })
    workshops.push({ words, cloze })
    const seen = new Set()
    const ptab = p.paraphrase.filter((x) => x.rel === '=' && !seen.has(x.p) && seen.add(x.p)).map((x) => [plain(x.q), plain(x.p)])
    const q = p.evidence.map((e) => ({
      n: e.q,
      k: e.kind,
      t: plain(e.question),
      a: String(answers[e.q]),
      w: plain(e.why) || undefined,
      p: e.pairs.map((x) => plain(x).match(/^(.*?) ([=≠?]) (.*)$/)?.slice(1)).filter(Boolean),
      o: e.options.map((x) => ids[sentence(x.t)] || sentence(x.t)),
      c: e.options.findIndex((x) => x.ok),
      at: loc[e.q],
    }))
    after.push({ ptab, q })
  })
  const content = { v: 1, kind: 'reading', title: `Reading test ${cfg.test}`, info: '3 passages · 40 questions', minutes: cfg.minutes || 60, parts, passage, questions, qs, multiMax: 0, workshop: null, workshops, explained: true }
  return { content, keys, extras: { full: after } }
}
