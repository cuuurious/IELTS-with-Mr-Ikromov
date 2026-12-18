import { useEffect, useState } from 'react'
import { supabase } from './supabaseClient'
import { AUDIO_MARK, dressLesson, fillLesson, splitLesson } from './pcourseLesson'
import { deviceId } from './deviceSession'

/*
 * PRACTICE COURSE (2026-12-18, migration_148).
 * 20 lesson files, one new lesson every working day. This file holds everything the student and teacher
 * screens share: who is enrolled, the path, opening a lesson, saving work, handing in, AI marking, uploading.
 *
 * The teacher's lesson files are never edited. Taking them apart (answers out, audio out) and putting the
 * page together again is in pcourseLesson.js.
 */
export const COURSE_BUCKET = 'pcourse'
const pad = (n) => String(n).padStart(2, '0')
export const stepFolder = (n) => `step-${pad(n)}`

/** true = enrolled, false = not (or the course is not installed yet), null = still asking. */
export function usePcourseEnrolled(studentId) {
  const [on, setOn] = useState(null)
  useEffect(() => {
    if (!studentId) return undefined
    let cancelled = false
    supabase
      .from('pcourse_enrolments')
      .select('id')
      .eq('student_id', studentId)
      .limit(1)
      .then(({ data, error }) => !cancelled && setOn(!error && (data || []).length > 0))
    return () => {
      cancelled = true
    }
  }, [studentId])
  return on
}

const OFFLINE = 'No connection to the site. Check your internet and try again.'
const said = (e) => (!e?.message || /failed to fetch|networkerror|load failed|timeout/i.test(e.message) ? OFFLINE : e.message)

export async function rpc(name, args) {
  const { data, error } = await supabase.rpc(name, args).then((r) => r, (error) => ({ error }))
  if (error) throw new Error(said(error))
  return data
}

export const loadPath = async () => (await rpc('pcourse_my_path')) || []

/* ---------------- opening a lesson ---------------- */

export const statePrefix = (lesson) => `mri_pb${lesson}_`
const backupKey = (studentId, stepId) => `ielts-pcourse:${studentId}:${stepId}`

/** Put the student's saved state into this browser before the page starts (and clear any other student's). */
export function applyState(lesson, state) {
  const pre = statePrefix(lesson)
  try {
    const gone = []
    for (let i = 0; i < localStorage.length; i += 1) {
      const k = localStorage.key(i)
      if (k && k.startsWith(pre)) gone.push(k)
    }
    gone.forEach((k) => localStorage.removeItem(k))
    Object.entries(state || {}).forEach(([k, v]) => {
      if (k.startsWith(pre) && typeof v === 'string') localStorage.setItem(k, v)
    })
  } catch {
    /* private mode: the page then works from memory only */
  }
}

export async function loadLessonPage(step) {
  const folder = stepFolder(step.step_no)
  const { data, error } = await supabase.storage.from(COURSE_BUCKET).download(`${folder}/lesson.html`)
  if (error || !data) throw new Error('This lesson is not open for you yet, or its file is missing.')
  let html = await data.text()
  const n = Number(step.audio_count || 0)
  const signed = await Promise.all(
    Array.from({ length: n }, (_, i) => supabase.storage.from(COURSE_BUCKET).createSignedUrl(`${folder}/audio-${i + 1}.mp3`, 6 * 3600))
  )
  signed.forEach((s, i) => {
    if (s.error || !s.data?.signedUrl) throw new Error('A recording of this lesson could not be loaded. Check your connection and try again.')
    html = html.split(AUDIO_MARK(i + 1)).join(s.data.signedUrl)
  })
  return html
}

/**
 * Everything for the lesson screen. If the saved work cannot be read this THROWS and the lesson does not open:
 * opening it blank would save the blank page over the student's answers.
 */
export async function openLesson(step, studentId) {
  const [saved, page] = await Promise.all([rpc('pcourse_lesson_open', { p_step: step.step_id }), loadLessonPage(step)])
  if (!saved || typeof saved.rev !== 'number') throw new Error('Your saved work could not be loaded. Please try again.')
  let state = saved.state || {}
  // Work that never reached the server (lost connection, closed tab) and is newer than the server copy.
  try {
    const b = JSON.parse(localStorage.getItem(backupKey(studentId, step.step_id)) || 'null')
    if (b && b.rev === saved.rev && b.state) state = b.state
  } catch {
    /* ignore */
  }
  if ((saved.parts || []).includes('speaking')) state = { ...state, [`${statePrefix(step.step_no)}sp_fin`]: '1' }
  applyState(step.step_no, state)
  return { html: dressLesson(fillLesson(page, saved.unlocked)), rev: saved.rev }
}

/** Saves the page's state, one request at a time, and never over newer work from another device. */
export function createSaver({ stepId, studentId, rev, onStatus }) {
  let cur = rev
  let next = null
  let busy = false
  let timer = null
  let dead = false
  const key = backupKey(studentId, stepId)
  const run = async () => {
    clearTimeout(timer)
    timer = null
    if (busy || !next || dead) return
    busy = true
    const m = next
    next = null
    try {
      const r = await rpc('pcourse_save_state', { p_step: stepId, p_state: m.state, p_parts: m.parts, p_rev: cur })
      if (r?.stale) {
        dead = true
        localStorage.removeItem(key)
        onStatus({ stale: true })
      } else {
        cur = r.rev
        if (!next) localStorage.removeItem(key)
        else localStorage.setItem(key, JSON.stringify({ rev: cur, state: next.state }))
        onStatus({ saved: true, finished: Boolean(r.finished) })
      }
    } catch (e) {
      next = next || m
      onStatus({ error: e.message })
      timer = setTimeout(run, 8000)
    } finally {
      busy = false
      if (next && !timer && !dead) timer = setTimeout(run, 300)
    }
  }
  return {
    push(m) {
      if (dead) return
      next = m
      try {
        localStorage.setItem(key, JSON.stringify({ rev: cur, state: m.state }))
      } catch {
        /* storage full: the server copy still works */
      }
      clearTimeout(timer)
      timer = setTimeout(run, 400)
    },
    flush: run,
  }
}

/* ---------------- handing in ---------------- */

export async function submitPart(stepId, part, payload) {
  const info = { ...(payload.info || {}), device: deviceId() }
  if (part === 'writing') {
    const r = await rpc('pcourse_submit_writing', { p_step: stepId, p_t1: payload.t1, p_t2: payload.t2, p_info: info })
    // The AI marks both tasks in the background; the result shows on the course page.
    ;(r.ids || []).forEach((id) => markResult(id, 'writing'))
    return r
  }
  return rpc('pcourse_submit_test', { p_step: stepId, p_part: part, p_answers: payload.answers, p_info: info })
}

/** Ask the AI to mark one handed-in Writing task or Speaking topic. Resolves to the feedback (never throws). */
export async function markResult(id, kind) {
  try {
    const { data, error } = await supabase.functions.invoke('ai-grading', { body: { action: `pcourse_${kind}`, resultId: id } })
    if (data?.ai) return data.ai
    let msg = data?.error || error?.message || 'Marking failed.'
    try {
      msg = (await error?.context?.json?.())?.error || msg
    } catch {
      /* ignore */
    }
    return { status: 'error', error: msg }
  } catch (e) {
    return { status: 'error', error: e?.message || 'Marking failed.' }
  }
}

/* One speaking topic of a lesson, in the form the site's speaking screen understands. */
export function courseSpeaking(step, n, row) {
  return {
    key: `${step.step_id}-${n}`,
    title: `${step.title} · Speaking${step.speaking_count > 1 ? ` · Topic ${n} of ${step.speaking_count}` : ''}`,
    row: row || null,
    load: async () => {
      const content = await rpc('pcourse_speaking_set', { p_step: step.step_id, p_n: n })
      if (!content) throw new Error('The speaking questions of this lesson are not uploaded yet.')
      return { id: null, number: step.step_no, title: content.part2?.cue || step.title, topics: content.part2?.cue || '', content }
    },
    voice: async (texts) => {
      try {
        const { data } = await supabase.functions.invoke('ai-grading', { body: { action: 'pcourse_voice', stepId: step.step_id, n, texts } })
        return data?.urls || {}
      } catch {
        return {}
      }
    },
    submit: (results) => supabase.rpc('pcourse_submit_speaking', { p_step: step.step_id, p_n: n, p_results: results }),
  }
}

export const RESULT_COLS = 'id, student_id, step_id, part, attempt_no, score, max_score, band, submitted_at'

/** The latest (or first) row of each part: { reading: row, ... } */
export function byPart(rows, pick = 'first') {
  const out = {}
  ;[...(rows || [])]
    .sort((a, b) => (pick === 'first' ? b.attempt_no - a.attempt_no : a.attempt_no - b.attempt_no))
    .forEach((r) => {
      out[r.part] = r
    })
  return out
}

export const PART_LABEL = {
  reading: 'Reading',
  listening: 'Listening',
  lb_reading: 'Reading Language Box',
  lb_listening: 'Listening Language Box',
  writing: 'Writing',
  speaking: 'Speaking',
}
export const RESULT_LABEL = {
  reading: 'Reading',
  listening: 'Listening',
  writing1: 'Writing Task 1',
  writing2: 'Writing Task 2',
  speaking1: 'Speaking',
  speaking2: 'Speaking topic 2',
}
export const RESULT_ORDER = Object.keys(RESULT_LABEL)
export const isAiPart = (part) => /^(writing|speaking)/.test(part)
export function resultText(r) {
  if (!r) return ''
  const band = r.band != null ? `band ${Number(r.band).toFixed(1)}` : ''
  if (r.score != null) return `${r.score}/${r.max_score}${band ? ` · ${band}` : ''}`
  return band || 'handed in'
}

/* ---------------- importing a lesson file (teacher) ---------------- */

function b64ToBytes(b64) {
  const bin = atob(b64)
  const out = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i += 1) out[i] = bin.charCodeAt(i)
  return out
}

export async function splitLessonFile(file) {
  let split
  try {
    split = splitLesson(await file.text())
  } catch (e) {
    throw new Error(`${file.name}: ${e.message} Nothing was uploaded.`)
  }
  if (split.problems.length) throw new Error(`${file.name}: ${split.problems.join(', ')}. Nothing was uploaded.`)
  return split
}

export async function uploadLesson(stepRow, split, onStep) {
  const folder = stepFolder(stepRow.position)
  const bucket = supabase.storage.from(COURSE_BUCKET)
  for (let i = 0; i < split.audios.length; i += 1) {
    onStep?.(`audio ${i + 1} of ${split.audios.length}`)
    const blob = new Blob([b64ToBytes(split.audios[i])], { type: 'audio/mpeg' })
    const { error } = await bucket.upload(`${folder}/audio-${i + 1}.mp3`, blob, { upsert: true, contentType: 'audio/mpeg' })
    if (error) throw new Error(`Audio ${i + 1}: ${error.message}`)
  }
  onStep?.('answers')
  const a = await supabase.from('pcourse_answers').upsert({ step_id: stepRow.id, content: split.answers, updated_at: new Date().toISOString() }, { onConflict: 'step_id' })
  if (a.error) throw new Error(`Answers: ${a.error.message}`)
  onStep?.('page')
  const page = new Blob([split.html], { type: 'text/html' })
  const { error } = await bucket.upload(`${folder}/lesson.html`, page, { upsert: true, contentType: 'text/html' })
  if (error) throw new Error(`Page: ${error.message}`)
  const { error: e2 } = await supabase
    .from('pcourse_steps')
    .update({ has_file: true, audio_count: split.audios.length, speaking_count: split.answers.S.sets.length })
    .eq('id', stepRow.id)
  if (e2) throw new Error(e2.message)
}

/* ---------------- dates ---------------- */
export const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
export function niceDate(iso) {
  if (!iso) return ''
  const [y, m, d] = String(iso).slice(0, 10).split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })
}
export const tashkentDay = (iso) => new Date(iso).toLocaleDateString('en-CA', { timeZone: 'Asia/Tashkent' })

/** Working days from a student's first day to today, today included (the same count as the database uses). */
export function expectedStep(enrolledAt, startsOn, daysOff) {
  const first = [tashkentDay(enrolledAt), startsOn || ''].sort().pop()
  const today = tashkentDay(new Date())
  let n = 0
  for (let d = new Date(`${first}T12:00:00Z`), i = 0; i < 400; i += 1, d.setUTCDate(d.getUTCDate() + 1)) {
    const key = d.toISOString().slice(0, 10)
    if (key > today) break
    if (d.getUTCDay() !== 0 && !daysOff.has(key)) n += 1
  }
  return n
}
