/*
 * PRACTICE COURSE — the lesson file (2026-12-18).
 * Pure text work, no network: taking a lesson file apart when the teacher uploads it, and putting the page
 * together again when a student opens it.
 *
 * On upload the file is split into
 *   html    : the page WITHOUT answers, explanations, audioscript, word cards, model essays or speaking models
 *   answers : all of those (kept in the table pcourse_answers, which students cannot read)
 *   audios  : the four recordings
 * A part's answers are put back into the page only after the server has received that part (fillLesson on
 * opening, or lessonEngine.js right after submitting). The teacher's original files are never changed.
 */
export const AUDIO_MARK = (i) => `__PCOURSE_AUDIO_${i}__`

/* Two small corrections every lesson needs (Mr Ikromov, 17 Dec): Reading submits itself at 60 minutes, so the
 * "Stop timer" button is hidden and the start screen says so. */
const FIXES = [
  [
    '<li>The <b>Stop timer</b> button pauses it; the timer keeps counting into extra time if you go over 60 minutes.</li>',
    '<li>When the 60 minutes are over, your answers are <b>submitted automatically</b>.</li>',
  ],
  // Writing now gets a band, so the page must not say the opposite.
  [
    'It does not give a band score: ask your teacher to mark your writing, and compare it with the band 9 models.',
    'Your band and feedback open on the course page in about a minute, under <b>My results and feedback</b>. Meanwhile, compare your writing with the band 9 models.',
  ],
  ['Everything you type is saved on this device, so you can close the page and continue later.', 'Everything you type is saved on the site, so you can close the page and continue later, also on another device.'],
  ['<button class="ebtn" id="etb_R">', '<button class="ebtn" id="etb_R" style="display:none">'],
]

/* ---------- reading and writing pieces of the page ---------- */

/** Where a JSON value that starts at `i` ends. */
function jsonEnd(s, i) {
  let depth = 0
  let str = false
  for (let k = i; k < s.length; k += 1) {
    const c = s[k]
    if (str) {
      if (c === '\\') k += 1
      else if (c === '"') str = false
    } else if (c === '"') str = true
    else if (c === '{' || c === '[') depth += 1
    else if (c === '}' || c === ']') {
      depth -= 1
      if (!depth) return k + 1
    }
  }
  return -1
}

function findVar(html, name) {
  const at = html.indexOf(`var ${name}=`)
  if (at < 0) return null
  const from = at + name.length + 5
  const to = jsonEnd(html, from)
  return to < 0 ? null : { from, to }
}
const readVar = (html, name) => {
  const p = findVar(html, name)
  return p ? JSON.parse(html.slice(p.from, p.to)) : null
}
const writeVar = (html, name, value) => {
  const p = findVar(html, name)
  return html.slice(0, p.from) + JSON.stringify(value).replace(/</g, '\\u003c') + html.slice(p.to)
}

/** The inside of the <div> that contains `mark` in its opening tag: [from, to]. */
function divInner(html, mark, start = 0) {
  const at = html.indexOf(mark, start)
  if (at < 0) return null
  const from = html.indexOf('>', at) + 1
  const re = /<div\b|<\/div>/g
  re.lastIndex = from
  let depth = 1
  for (let m = re.exec(html); m; m = re.exec(html)) {
    depth += m[0] === '</div>' ? -1 : 1
    if (!depth) return [from, m.index]
  }
  return null
}
const setInner = (html, span, value) => html.slice(0, span[0]) + value + html.slice(span[1])

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', nbsp: ' ', apos: "'" }
export function plain(html) {
  return String(html || '')
    .replace(/<div class="wcn">[\s\S]*?<\/div>/g, '')
    .replace(/<\/p>|<br\s*\/?>/g, '\n\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (all, e) => {
      if (e[0] !== '#') return ENT[e.toLowerCase()] ?? all
      return String.fromCodePoint(e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : Number(e.slice(1)))
    })
    .replace(/[ \t]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}
const line = (html) => plain(html).replace(/\s+/g, ' ').trim()
const all = (re, s) => [...s.matchAll(re)]

/* ---------- speaking: the lesson's questions as the site's own speaking sets ---------- */

export function speakingSets(html) {
  const at = html.indexOf('id="p_speak"')
  const end = html.indexOf('id="p_ans"', at)
  if (at < 0 || end < 0) return []
  const cards = html.slice(at, end).split('<div class="card2">').slice(1)
  return cards.map((part) => {
    const spm = part.indexOf('<div class="spm"')
    const ask = spm < 0 ? part : part.slice(0, spm)
    const models = spm < 0 ? '' : part.slice(spm)
    const cue = line(/<div class="ct">([\s\S]*?)<\/div>/.exec(ask)?.[1])
    const mods = all(/<div class="mod">([\s\S]*?<\/p>)\s*(?:<div class="wcn">[\s\S]*?<\/div>)?<\/div>/g, models).map((m) => plain(m[1]))
    const questions = all(/<div class="pqh"><span class="qn">[^<]*<\/span>([\s\S]*?)<\/div>/g, ask).map((m) => line(m[1]))
    const phrases = all(/<tr><td>([\s\S]*?)<\/td><td>([\s\S]*?)<\/td><\/tr>/g, models).map((m) => [line(m[1]), line(m[2])])
    const model = (answer, ph = []) => (answer ? { answer, phrases: ph, grammar: [] } : null)
    return {
      part1: [],
      part2: {
        cue,
        bullets: all(/<li>([\s\S]*?)<\/li>/g, ask.slice(0, ask.indexOf('</ul>'))).map((m) => line(m[1])),
        explain: line(/<\/ul><div>([\s\S]*?)<\/div>/.exec(ask)?.[1]),
        rounding: { q: line(/Rounding-off question:([\s\S]*?)<\/div>/.exec(ask)?.[1]), model: model(mods[1]) },
        model: model(mods[0], phrases),
      },
      part3: {
        theme: cue.replace(/^Describe (an?|the|your|some)?\s*/i, ''),
        intro: line(/<b>EXAMINER<\/b>(We(?:’|'|&#x27;)ve been talking[\s\S]*?)<\/div>/.exec(ask)?.[1]),
        questions: questions.map((q, i) => ({ q, model: model(mods[i + 2]) })),
      },
    }
  })
}
const withoutModels = (c) => ({
  ...c,
  part2: { cue: c.part2.cue, bullets: c.part2.bullets, explain: c.part2.explain, rounding: { q: c.part2.rounding.q } },
  part3: { ...c.part3, questions: c.part3.questions.map((q) => ({ q: q.q })) },
})

/** The lesson page without its written speaking questions: the site's speaking test asks them out loud. */
export function withoutSpeakingQuestions(html) {
  const at = html.indexOf('id="p_speak"')
  const from = html.indexOf('<div class="gh2">', at)
  const to = Math.min(...['id="splock"', 'id="spdone"', 'id="spsub"', 'id="spcount"', 'id="p_ans"'].map((m) => html.indexOf(m, at)).filter((i) => i > 0))
  if (at < 0 || from < 0 || from > to) return html
  return html.slice(0, from) + html.slice(html.lastIndexOf('<', to))
}

/* ---------- upload: take the file apart ---------- */

const PLACE = { audscript: 'id="audscript"', m1: 'class="mdl" id="m1"', m2: 'class="mdl" id="m2"' }

export function splitLesson(text) {
  const audios = []
  let html = text.replace(/(<audio[^>]*?\bsrc=")data:audio\/[a-z0-9.+-]+;base64,([A-Za-z0-9+/=]+)(")/g, (m, a, b64, c) => {
    audios.push(b64)
    return `${a}${AUDIO_MARK(audios.length)}${c}`
  })
  for (const [from, to] of FIXES) html = html.split(from).join(to)

  const data = readVar(html, 'DATA')
  const lang = readVar(html, 'LANG')
  if (!data?.lesson || !data.key || !Array.isArray(lang)) throw new Error('This is not a lesson file of the course.')

  const box = (kind) => Object.fromEntries(lang.filter((b) => b.kind === kind).map((b) => [b.id, { words: b.words, grammar: b.grammar }]))
  const take = (mark) => {
    const span = divInner(html, mark)
    if (!span) throw new Error('A part of this lesson file is missing (model answers or audioscript).')
    const inner = html.slice(span[0], span[1])
    html = setInner(html, span, '')
    return inner
  }
  const sets = speakingSets(html)
  const ww = html.slice(html.indexOf('id="exam_W"'))
  const tasks = all(/<div class="tp">([\s\S]*?)<\/div>/g, ww).map((m) => plain(m[1]))
  const image = /<div class="im">\s*<img src="(data:image\/[^"]+)"/.exec(ww)?.[1] || null
  const answers = {
    R: { key: data.key.R, either: data.either?.R || [], expl: data.expl.R, lang: box('R') },
    L: { key: data.key.L, either: data.either?.L || [], expl: data.expl.L, lang: box('L'), audscript: take(PLACE.audscript) },
    W: { m1: take(PLACE.m1), m2: take(PLACE.m2), q1: tasks[0] || '', q2: tasks[1] || '', image },
    S: { sets, plain: sets.map(withoutModels) },
  }
  for (let span = divInner(html, 'class="spm"'), guard = 0; span && guard < 6; guard += 1) {
    html = setInner(html, span, '')
    span = divInner(html, 'class="spm"', span[0])
  }
  html = writeVar(html, 'DATA', { ...data, key: { L: {}, R: {} }, expl: { L: {}, R: {} } })
  html = writeVar(html, 'LANG', lang.map((b) => ({ ...b, words: [], grammar: [] })))

  const problems = []
  if (mainScriptEnd(html) < 0) problems.push('the page script was not recognised')
  if (audios.length !== 4) problems.push(`${audios.length} recordings instead of 4`)
  for (const t of ['R', 'L']) {
    const n = Object.values(answers[t].key).filter((k) => Array.isArray(k) && k.length).length
    if (n !== 40) problems.push(`${n} ${t === 'R' ? 'Reading' : 'Listening'} answers instead of 40`)
  }
  if (!answers.W.q1 || !answers.W.q2) problems.push('a Writing question was not found')
  if (!sets.length || sets.some((s) => !s.part2.cue || s.part3.questions.length < 3)) problems.push('the Speaking questions were not found')
  return { lesson: Number(data.lesson), html, audios, answers, problems }
}

/* ---------- opening: put the page together ---------- */

/** Puts back the answers of the parts this student has already submitted. */
export function fillLesson(html, unlocked) {
  const u = unlocked || {}
  let out = html
  if (u.reading || u.listening) {
    const data = readVar(out, 'DATA')
    const lang = readVar(out, 'LANG')
    for (const [t, part] of [['R', u.reading], ['L', u.listening]]) {
      if (!part) continue
      data.key[t] = part.key
      data.expl[t] = part.expl
      lang.forEach((b) => Object.assign(b, part.lang?.[b.id] || {}))
    }
    out = writeVar(writeVar(out, 'DATA', data), 'LANG', lang)
  }
  return fillBoxes(out, u)
}
function fillBoxes(html, u) {
  let out = html
  const put = (mark, value) => {
    const span = value && divInner(out, mark)
    if (span) out = setInner(out, span, value)
  }
  put(PLACE.audscript, u.listening?.audscript)
  put(PLACE.m1, u.writing?.m1)
  put(PLACE.m2, u.writing?.m2)
  return out
}

/* ---------- the lesson as built-in content (2026-12-29) ----------
 * The table pcourse_content keeps each lesson as { v, data, lang, body, pics }: no answers, no recordings, no
 * styles (lessonStyle.css). Recordings and pictures are named by a mark and get their private address on opening. */
export const PIC_MARK = (i) => `__PCOURSE_PIC_${i}__`

/** The same as fillLesson, for a built-in lesson. */
export function fillContent(content, unlocked) {
  const u = unlocked || {}
  const data = structuredClone(content.data)
  const lang = structuredClone(content.lang)
  for (const [t, part] of [['R', u.reading], ['L', u.listening]]) {
    if (!part) continue
    data.key[t] = part.key
    data.expl[t] = part.expl
    lang.forEach((b) => Object.assign(b, part.lang?.[b.id] || {}))
  }
  return { data, lang, body: fillBoxes(content.body, u) }
}

/** The closing line of the page's main script (it stands just before the LANG script). */
function mainScriptEnd(html) {
  const lang = html.indexOf('<script>var LANG=')
  const at = lang < 0 ? -1 : html.lastIndexOf('})();', lang)
  return at > 0 && /^\}\)\(\);\s*<\/script>\s*$/.test(html.slice(at, lang)) ? at : -1
}

/* ---------- the pieces LessonScreen.jsx draws ---------- */
export function lessonPieces(html) {
  const data = readVar(html, 'DATA')
  const lang = readVar(html, 'LANG')
  const at = html.indexOf('<body')
  if (!data || !Array.isArray(lang) || at < 0) throw new Error('This lesson page cannot be opened.')
  const end = html.lastIndexOf('</body>')
  return {
    data,
    lang,
    css: all(/<style[^>]*>([\s\S]*?)<\/style>/g, html.slice(0, at)).map((m) => m[1]).join('\n'),
    body: withoutSpeakingQuestions(html.slice(html.indexOf('>', at) + 1, end < 0 ? undefined : end)).replace(/<script[\s\S]*?<\/script>/g, ''),
  }
}

/** Which parts are finished: a test when it was submitted and every mistake reviewed, a Language Box when every card was seen and the matching game completed. */
export function finishedParts(data, lang, get) {
  const pre = `mri_pb${data.lesson}_`
  const json = (k) => {
    try {
      return JSON.parse(get(pre + k))
    } catch {
      return null
    }
  }
  const test = (t) => {
    if (get(`${pre}fin_${t}`) !== '1') return false
    if (!data.revgate) return true
    const right = (json('checked') || {})[t] || {}
    for (let q = 1; q <= 40; q += 1) if (!right[q] && get(`${pre}rv_${t}_${q}`) !== '1') return false
    return true
  }
  const boxes = (t) => {
    const mine = lang.filter((b) => b.kind === t)
    return mine.length > 0 && mine.every((b) => b.words.length && get(`${pre}lb_${b.id}_m`) !== null && (json(`lb_${b.id}_seen`) || []).length >= b.words.length)
  }
  return [test('R') && 'reading', test('L') && 'listening', boxes('R') && 'lb_reading', boxes('L') && 'lb_listening'].filter(Boolean)
}
