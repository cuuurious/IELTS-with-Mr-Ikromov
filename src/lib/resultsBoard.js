/*
 * RESULTS BOARD — pure helpers for the Intensive IELTS "Results" tab (2026-12-19).
 * One row per student for the chosen day, one cell per part, plus an overall band.
 * No React and no Supabase here, so tests/resultsBoard.test.mjs can run it with node --test.
 */

export const BOARD_COLS = [
  { key: 'reading', label: 'Reading', short: 'R', skill: 'reading', parts: ['reading'] },
  { key: 'listening', label: 'Listening', short: 'L', skill: 'listening', parts: ['listening'] },
  { key: 'writing1', label: 'Writing 1', short: 'W1', skill: 'writing', parts: ['writing1'] },
  { key: 'writing2', label: 'Writing 2', short: 'W2', skill: 'writing', parts: ['writing2'] },
  { key: 'speaking', label: 'Speaking', short: 'S', skill: 'speaking', parts: ['speaking1', 'speaking2'] },
]

const num = (v) => (v == null || v === '' || Number.isNaN(Number(v)) ? null : Number(v))
/** IELTS rounding: to the nearest half band (x.25 goes up to x.5, x.75 up to x+1). */
export const roundBand = (v) => (v == null ? null : Math.round(v * 2) / 2)
export const fmtBand = (v) => (v == null ? '' : Number(v).toFixed(1))

/** green 7+, amber 5.5–6.5, red under 5.5 */
export function bandTone(b) {
  if (b == null) return 'none'
  if (b >= 7) return 'good'
  if (b >= 5.5) return 'mid'
  return 'low'
}

export const isAiPart = (part) => /^(writing|speaking)/.test(part)

/** What a single handed-in part needs: 'you' (give your band), 'ai' (AI still checking), 'failed', or ''. */
export function cellNeed(r) {
  if (!r || !isAiPart(r.part)) return ''
  if (num(r.tband) != null) return ''
  if (r.ai === 'error') return 'failed'
  if (r.ai !== 'done') return 'ai'
  return 'you'
}

/** Keep the newest try of each part. */
function latest(rows) {
  const out = {}
  for (const r of rows) {
    const cur = out[r.part]
    if (!cur || r.attempt_no > cur.attempt_no || (r.attempt_no === cur.attempt_no && r.submitted_at > cur.submitted_at)) out[r.part] = r
  }
  return out
}

/** Overall band from the parts handed in: R, L, W (Task 2 counts double), S (mean of topics), mean of skills, rounded to .5 */
export function overallBand(parts) {
  const b = (p) => num(parts[p]?.band)
  const skills = []
  if (b('reading') != null) skills.push(b('reading'))
  if (b('listening') != null) skills.push(b('listening'))
  const w1 = b('writing1')
  const w2 = b('writing2')
  if (w1 != null && w2 != null) skills.push((w1 + 2 * w2) / 3)
  else if (w1 != null || w2 != null) skills.push(w1 ?? w2)
  const sp = ['speaking1', 'speaking2'].map(b).filter((v) => v != null)
  if (sp.length) skills.push(sp.reduce((a, c) => a + c, 0) / sp.length)
  if (!skills.length) return null
  return roundBand(skills.reduce((a, c) => a + c, 0) / skills.length)
}

/**
 * rows     : pcourse_results rows for one day (with profiles.full_name, ai, tband)
 * enrolled : [{ student_id, profiles: { full_name } }]
 * stepOf   : { step_id: { position, title } }
 */
export function buildBoard(rows, enrolled, stepOf = {}) {
  const byStudent = new Map()
  for (const r of rows || []) {
    if (!byStudent.has(r.student_id)) byStudent.set(r.student_id, { id: r.student_id, name: r.profiles?.full_name || 'Student', rows: [] })
    byStudent.get(r.student_id).rows.push(r)
  }
  const students = [...byStudent.values()].map((s) => {
    const parts = latest(s.rows)
    const lessons = [...new Set(s.rows.map((r) => stepOf[r.step_id]?.position).filter((p) => p != null))].sort((a, b) => a - b)
    const needs = Object.values(parts).map(cellNeed)
    return {
      id: s.id,
      name: s.name,
      parts,
      tries: s.rows.length,
      lessons,
      overall: overallBand(parts),
      needYou: needs.filter((n) => n === 'you' || n === 'failed').length,
      aiPending: needs.filter((n) => n === 'ai').length,
      lastAt: s.rows.reduce((m, r) => (r.submitted_at > m ? r.submitted_at : m), ''),
    }
  })
  const handed = new Set(students.map((s) => s.id))
  const missing = (enrolled || [])
    .filter((e) => !handed.has(e.student_id))
    .map((e) => ({ id: e.student_id, name: e.profiles?.full_name || 'Student' }))
    .sort((a, b) => a.name.localeCompare(b.name))
  return { students, missing }
}

export function lessonText(lessons) {
  if (!lessons.length) return ''
  if (lessons.length === 1) return `Lesson ${lessons[0]}`
  return `Lessons ${lessons.join(', ')}`
}

/** Band shown in a column cell (speaking: mean of the topics handed in). */
export function colBand(student, col) {
  const vals = col.parts.map((p) => num(student.parts[p]?.band)).filter((v) => v != null)
  if (!vals.length) return null
  return roundBand(vals.reduce((a, c) => a + c, 0) / vals.length)
}

export function summarise(students, missing) {
  const mean = (vals) => (vals.length ? roundBand(vals.reduce((a, c) => a + c, 0) / vals.length) : null)
  const withOverall = students.filter((s) => s.overall != null)
  const top = [...withOverall].sort((a, b) => b.overall - a.overall || a.name.localeCompare(b.name))[0] || null
  const perCol = Object.fromEntries(BOARD_COLS.map((c) => [c.key, mean(students.map((s) => colBand(s, c)).filter((v) => v != null))]))
  return {
    handedIn: students.length,
    total: students.length + missing.length,
    average: mean(withOverall.map((s) => s.overall)),
    perCol,
    needYou: students.reduce((a, s) => a + s.needYou, 0),
    needYouStudents: students.filter((s) => s.needYou > 0).length,
    aiPending: students.reduce((a, s) => a + s.aiPending, 0),
    top,
    below55: withOverall.filter((s) => s.overall < 5.5).length,
  }
}

/**
 * sort: { key: 'attention' | 'name' | 'overall' | <col key>, dir: 1 | -1 }
 * 'attention' = students who need your band first, then weakest overall first.
 */
export function sortStudents(students, sort) {
  const { key, dir } = sort
  const val = (s) => {
    if (key === 'name') return s.name.toLowerCase()
    if (key === 'overall') return s.overall
    const col = BOARD_COLS.find((c) => c.key === key)
    return col ? colBand(s, col) : null
  }
  return [...students].sort((a, b) => {
    if (key === 'attention') {
      if (b.needYou !== a.needYou) return b.needYou - a.needYou
      const ao = a.overall ?? 99
      const bo = b.overall ?? 99
      return ao - bo || a.name.localeCompare(b.name)
    }
    const av = val(a)
    const bv = val(b)
    // students without that part always go last, whichever way you sort
    if (av == null && bv == null) return a.name.localeCompare(b.name)
    if (av == null) return 1
    if (bv == null) return -1
    if (av < bv) return -dir
    if (av > bv) return dir
    return a.name.localeCompare(b.name)
  })
}

export const shiftDay = (iso, days) => {
  const [y, m, d] = iso.split('-').map(Number)
  const t = new Date(Date.UTC(y, m - 1, d + days))
  return t.toISOString().slice(0, 10)
}
