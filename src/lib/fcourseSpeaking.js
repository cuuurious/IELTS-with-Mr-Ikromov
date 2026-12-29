import { FIXED, LIMITS } from './speaking'

/*
 * FOUNDATION SPEAKING in the site's own speaking screen (2026-12-29, asked by Jasur): the examiner asks one
 * question at a time, the words are never shown, and the answer is recorded straight away. Before this, the
 * lesson page listed every question, so students prepared answers with AI.
 *
 * Every answer is uploaded as soon as it is given and remembered in the page's saved object (ST.xr), so a
 * student who leaves goes on with the next question, here or on another phone.
 *   run = { clips: { <key>: { p: storage path, s: seconds } }, sent: 0 | 1 }
 */
export const P1_INTRO = 'Good morning. This is the Speaking test, Part 1. I would like to ask you some questions. Let us begin.'
export const P3_INTRO = 'Now, Part 3. I would like to ask you some more general questions related to the topic of Part 2.'
export const MIN_SECS = 3
// The Speaking questions of these Workbooks were changed on 29 Dec 2026, after the examiner was recorded: their Part 2,
// rounding-off and Part 3 recordings still ask the OLD questions, so the Practice Bank voice reads the new ones
// (chosen by Jasur; ai-grading action fcourse_voice makes each line once).
// Take a lesson off this list when its new recordings are uploaded.
export const OLD_RECORDINGS = [3, 4, 6, 12, 25, 26, 27, 31, 34]
export const hasRecording = (lesson, kind, id) => !(kind === 'workbook' && OLD_RECORDINGS.includes(Number(lesson)) && /^(p2|p2r|p3_\d+)$/.test(id))
export const PASS_BAND = 6

const qText = (q) => String((typeof q === 'string' ? q : q?.q) || '').trim()
const listOf = (x) => (Array.isArray(x) ? x : x?.qs || [])

/** The lesson's speaking questions (DATA.speak of the page) as a flat list in test order. */
export function questionsOf(speak) {
  const S = speak || {}
  const C = S.card || {}
  const expl = String(C.expl || '').trim()
  const explain = expl ? `${/^and /i.test(expl) ? expl : `and explain ${expl}`}`.replace(/\.*$/, '.') : ''
  const p1 = (S.p1 || []).map((q, i) => ({ key: `p1_${i}`, part: 1, q: qText(q), limit: LIMITS.part1 }))
  const p3 = listOf(S.p3).map((q, i) => ({ key: `p3_${i}`, part: 3, q: qText(q), limit: LIMITS.part3 }))
  const card = { cue: String(C.title || '').trim(), bullets: C.bul || [], explain }
  const cardText = `${card.cue}. You should say: ${card.bullets.join('; ')}${explain ? `; ${explain}` : ''}`
  return {
    card,
    cardText,
    list: [
      ...p1,
      ...(card.cue ? [{ key: 'p2', part: 2, q: cardText, limit: LIMITS.part2, long: true }] : []),
      ...(card.cue && qText(C.round) ? [{ key: 'p2r', part: 2, q: qText(C.round), limit: LIMITS.rounding }] : []),
      ...p3,
    ].filter((x) => x.q),
  }
}

/** The steps for the questions that are not answered yet (same step shapes as buildSteps in speaking.js). */
export function stepsFor(speak, clips = {}) {
  const { list, cardText } = questionsOf(speak)
  const left = list.filter((x) => !clips[x.key])
  const steps = []
  for (const part of [1, 2, 3]) {
    const qs = left.filter((x) => x.part === part)
    if (!qs.length) continue
    steps.push({ type: 'section', part, title: `Part ${part}` })
    if (part === 1) steps.push({ type: 'say', text: P1_INTRO, audio: 'p1i' })
    if (part === 3) steps.push({ type: 'say', text: P3_INTRO, audio: 'p3i' })
    qs.forEach((x) => {
      if (x.long) steps.push({ type: 'say', text: cardText, audio: 'p2' }, { type: 'cue', limit: LIMITS.prep })
      else steps.push({ type: 'say', text: x.q, audio: x.key })
      steps.push({ type: 'answer', key: x.key, part, q: x.q, limit: x.limit, long: Boolean(x.long) })
    })
  }
  if (steps.length) steps.push({ type: 'say', text: FIXED.thanks, last: true, quiet: true })
  return steps
}

/**
 * The work to go on with. After a marked try everything starts again. Recordings made on the old page
 * (ST.up / ST.sp, before 29 Dec) count, so nobody has to record them twice.
 */
export function startRun(saved, speak) {
  const S = saved || {}
  if (S.xr && !S.xr.sent) return { clips: { ...(S.xr.clips || {}) }, sent: 0 }
  const clips = {}
  if (!S.xr && !S.spk) {
    questionsOf(speak).list.forEach(({ key }) => {
      const p = S.up?.[key]
      const s = Number(S.sp?.[key]?.s) || 0
      if (typeof p === 'string' && s >= MIN_SECS) clips[key] = { p, s }
    })
  }
  return { clips, sent: 0 }
}

/** What goes to the server for marking. */
export function clipsOf(speak, clips) {
  return questionsOf(speak)
    .list.filter((x) => clips[x.key]?.p)
    .map((x) => ({ key: x.key, path: clips[x.key].p, secs: Math.round(clips[x.key].s), part: String(x.part), q: x.q }))
}

/** Same minimum as the page had: three Part 1 answers, the Part 2 talk and three Part 3 answers. */
export function enough(speak, clips) {
  const { list } = questionsOf(speak)
  const has = (part, long) => list.filter((x) => x.part === part && (!long || x.long) && clips[x.key]).length
  const need = (part) => Math.min(3, list.filter((x) => x.part === part).length)
  return has(1) >= need(1) && (!list.some((x) => x.long) || has(2, true) === 1) && has(3) >= need(3)
}

/** Only the comments: no better versions and no model answers, because the same questions come again after a fail. */
export function resultRow(r) {
  const fb = r?.feedback || {}
  const n = Number(r?.band ?? r?.overall ?? NaN)
  const band = Number.isFinite(n) ? n : null // null: practice after a pass, not marked again
  return {
    id: 'foundation',
    attempt_no: r?.attempt_no || 1,
    band,
    passed: Boolean(r?.passed) || r?.status === 'practice',
    results: { speaking: { answers: [] }, ai: { status: 'done', overall_band: band, summary: fb.summary || (typeof fb === 'string' ? fb : ''), criteria: fb.criteria || [], strengths: fb.strengths || [], improvements: fb.improvements || [] } },
  }
}

/**
 * The `course` object of SpeakingTask for one lesson page.
 *   page    { speak(), saved(), setRun(run), result(r) }   the lesson page in the frame
 *   upload  (key, blob) => storage path      sign (file) => url      mark (clips) => result
 *   read    (texts) => { text: url }, for questions without a recording
 */
export function foundationSpeaking({ lesson, kind, title, page, upload, sign, mark, read }) {
  const speak = page.speak()
  let run = startRun(page.saved(), speak)
  const folder = `spk/${kind === 'class' ? 'c' : 'w'}/L${lesson}_`
  const total = questionsOf(speak).list.length
  const waiting = new Map() // key -> { blob, secs, job }
  const send = (key, blob, secs) => {
    const job = upload(key, blob).then((p) => {
      run = { clips: { ...run.clips, [key]: { p, s: secs } }, sent: 0 }
      page.setRun(run)
      waiting.delete(key)
    })
    job.catch(() => {})
    waiting.set(key, { blob, secs, job })
    return job
  }
  return {
    key: `foundation-${lesson}-${kind}`,
    title,
    total,
    row: null,
    load: async () => ({ id: null, number: lesson, title, topics: '', content: { part1: [], part2: questionsOf(speak).card, part3: { questions: [] } }, done: Object.keys(run.clips).length, clips: { ...run.clips } }),
    steps: (set) => stepsFor(speak, set.clips),
    voice: async (texts, steps) => {
      const files = new Map((steps || []).filter((s) => s.type === 'say' && s.audio).map((s) => [s.text, s.audio]))
      const out = {}
      await Promise.all(
        texts.map(async (t) => {
          if (!files.has(t) || !hasRecording(lesson, kind, files.get(t))) return
          try {
            out[t] = await sign(`${folder}${files.get(t)}.mp3`)
          } catch {
            /* read by the Practice Bank voice below */
          }
        })
      )
      const left = [...files.keys()].filter((t) => !out[t])
      // Still nothing (no internet, no credit): the browser's own voice reads the question.
      return left.length && read ? { ...(await read(left).catch(() => ({}))), ...out } : out
    },
    save: send,
    hand: async () => {
      await Promise.allSettled([...waiting.values()].map((w) => w.job))
      if (waiting.size) await Promise.allSettled([...waiting].map(([key, w]) => send(key, w.blob, w.secs)))
      if (waiting.size) throw new Error(`${waiting.size === 1 ? 'One recording has' : `${waiting.size} recordings have`} not reached the site yet. Check your internet and press the button again.`)
      if (!enough(speak, run.clips)) throw new Error('Some answers are missing. Press “Answer the missing questions”.')
      const r = await mark(clipsOf(speak, run.clips))
      const band = Number(r?.band ?? r?.overall)
      if (r?.error || r?.status === 'error' || (r?.band == null && r?.overall == null) || !Number.isFinite(band)) {
        if (r?.status !== 'practice') throw new Error(`Your recordings are saved, but they are not marked yet. ${r?.error || ''} Press the button again in a few minutes.`.replace(/\s+/g, ' '))
      }
      run = { clips: run.clips, sent: 1 }
      page.setRun(run)
      page.result(r)
      return resultRow(r)
    },
    restart: () => {
      run = { clips: {}, sent: 0 }
      page.setRun(run)
    },
    missing: () => total - Object.keys(run.clips).length - waiting.size,
  }
}
