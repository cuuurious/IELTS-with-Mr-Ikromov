import { useEffect, useState } from 'react'
import { supabase } from './supabaseClient'

/*
 * FOUNDATION COURSE (2026-12-20, migrations 152 and 153).
 * 36 lessons, a class page and a Workbook page each. Everything the student does is saved and marked on the
 * server; the page in the frame only shows. This file is the one place the student and teacher screens share.
 */
export const FC_BUCKET = 'fcourse'
export const REC_BUCKET = 'fcourse-rec'
export const KINDS = ['class', 'workbook']
const pad = (n) => String(n).padStart(2, '0')
export const lessonFolder = (n) => `lesson-${pad(n)}`

export const CLASS_PARTS = ['listen', 'read', 'lb_listen', 'lb_read', 'art', 'write', 'speak']
/** Class page: Script writing and Translation are OPTIONAL extra practice (extra points). They never count for finishing a lesson (migration 168). */
export const CLASS_OPTIONAL_PARTS = ['translation', 'script']
export const WORKBOOK_PARTS = ['listen', 'read', 'lb_listen', 'lb_read', 'translation', 'script', 'lab', 'write', 'speak']
export const PARTS_OF = { class: CLASS_PARTS, workbook: WORKBOOK_PARTS }
export const PART_LABEL = {
  listen: 'Listening test',
  read: 'Reading test',
  lb_listen: 'Listening language box',
  lb_read: 'Reading language box',
  translation: 'Translation',
  script: 'Script writing',
  art: 'Ideas article talk',
  lab: 'Vocabulary lab',
  speak: 'Speaking',
  t1: 'Task 1 report',
  t1intro: 'Task 1 introduction',
  t1ov: 'Task 1 overview',
}
export const isOptionalPart = (kind, part) => kind === 'class' && CLASS_OPTIONAL_PARTS.includes(part)
export const partLabel = (kind, part) => (part === 'write' ? (kind === 'class' ? 'Writing challenge' : 'Essay (Task 2)') : PART_LABEL[part] || part)
/** Parts marked in bands (the rest are percentages). */
export const isBandPart = (kind, part) => part === 'speak' || part === 'art' || (kind === 'workbook' && (part === 'write' || part === 't1'))
/** Extra parts (Task 1, migration_157): shown in the teacher table, never counted for finishing a lesson. */
export const TABLE_PARTS = { class: [...CLASS_PARTS, ...CLASS_OPTIONAL_PARTS, 't1intro', 't1ov'], workbook: [...WORKBOOK_PARTS, 't1'] }
export const reqParts = (l, k) => (l[`${k}_parts`] || []).filter((p) => PARTS_OF[k].includes(p)).length

const OFFLINE = 'No connection to the site. Check your internet and try again.'
const said = (e) => (!e?.message || /failed to fetch|networkerror|load failed|timeout/i.test(e.message) ? OFFLINE : e.message)
export async function rpc(name, args) {
  const { data, error } = await supabase.rpc(name, args).then((r) => r, (error) => ({ error }))
  if (error) throw new Error(said(error))
  return data
}

/** true = enrolled, false = not, null = still asking. */
export function useFoundationEnrolled(studentId) {
  const [on, setOn] = useState(null)
  useEffect(() => {
    if (!studentId) return undefined
    let cancelled = false
    supabase
      .from('foundation_enrolment')
      .select('group_id')
      .eq('student_id', studentId)
      .limit(1)
      .then(({ data, error }) => !cancelled && setOn(!error && (data || []).length > 0))
    return () => {
      cancelled = true
    }
  }, [studentId])
  return on
}

export const loadPath = async () => (await rpc('fcourse_my_path')) || []
export const loadProgress = () => rpc('fcourse_my_progress')
export const loadBoard = async () => (await rpc('fcourse_group_board')) || []
// migration 173: the student's buddy (Luna the bunny / Rex the wolf) and the last lesson the map showed
export const myPref = async () => { const r = await rpc('foundation_my_pref'); return (Array.isArray(r) ? r[0] : r) || {} }
export const setBuddy = (buddy, student = null) => rpc('foundation_set_buddy', { p_buddy: buddy, p_student: student })
export const nameBuddy = (name, student = null) => rpc('foundation_name_buddy', { p_name: name, p_student: student })
export const setLastSeen = (lesson) => rpc('foundation_set_last_seen', { p_lesson: lesson })
export const buddyGet = () => rpc('foundation_buddy_get')
export const buddyAct = (kind, item) => rpc('foundation_buddy_act', { p_kind: kind, p_item: item })
export const loadAttempts =async (lesson) => (await rpc('fcourse_my_attempts', { p_lesson: lesson })) || []
export const telegramToken = () => rpc('fcourse_telegram_token')
export const loadCertificate = (month) => rpc('fcourse_certificate', { p_month: month })

/* ---------------- dates ---------------- */
const TZ = 'Asia/Tashkent'
export const fmtWhen = (iso) =>
  iso
    ? new Date(iso).toLocaleString('en-GB', { timeZone: TZ, weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
    : ''
export const fmtDay = (iso) => (iso ? new Date(iso).toLocaleDateString('en-GB', { timeZone: TZ, weekday: 'short', day: 'numeric', month: 'short' }) : '')

/* ---------------- lesson state helpers ---------------- */
export function lessonChip(l) {
  if (l.finished) return l.late ? { text: 'Late', tone: 'fail' } : { text: 'Finished', tone: 'pass' }
  if (l.late) return { text: 'Late', tone: 'fail' }
  if (l.state === 'locked') return { text: 'Locked', tone: 'none' }
  if (l.state === 'catchup') return { text: 'Catch-up', tone: 'none' }
  const done = reqParts(l, 'class') + reqParts(l, 'workbook')
  return done > 0 ? { text: 'In progress', tone: 'prog' } : { text: 'Open', tone: 'open' }
}
export const partsDone = (l) => reqParts(l, 'class') + reqParts(l, 'workbook')
export const TOTAL_PARTS = 16 // 7 class + 9 workbook required parts

/* ---------------- opening a lesson ---------------- */
export const stateKey = (lesson, kind) => `mri_${kind === 'class' ? 'l' : 'w'}${lesson}_v1`
const backupKey = (studentId, lesson, kind) => `ielts-fcourse:${studentId}:${lesson}:${kind}`

/** Put the student's saved page object into this browser before the page starts (replaces whatever another student left). */
export function applyState(lesson, kind, state) {
  try {
    const key = stateKey(lesson, kind)
    if (state && Object.keys(state).length) localStorage.setItem(key, JSON.stringify(state))
    else localStorage.removeItem(key)
  } catch {
    /* private mode: the page then works from memory only */
  }
}

export async function loadPageHtml(lesson, kind) {
  const { data, error } = await supabase.storage.from(FC_BUCKET).download(`${lessonFolder(lesson)}/${kind}.html`)
  if (error || !data) throw new Error('This lesson is not open for you yet, or its file is missing.')
  return data.text()
}

/**
 * Everything the player needs. If the saved work cannot be read this THROWS and the lesson does not open:
 * opening it blank would save the blank page over the student's answers.
 */
export async function openLesson(lesson, kind, studentId) {
  const [saved, html] = await Promise.all([rpc('fcourse_load_state', { p_lesson: lesson, p_kind: kind }), loadPageHtml(lesson, kind)])
  if (!saved || typeof saved.rev !== 'number') throw new Error('Your saved work could not be loaded. Please try again.')
  let state = saved.state || {}
  try {
    const b = JSON.parse(localStorage.getItem(backupKey(studentId, lesson, kind)) || 'null')
    if (b && b.rev === saved.rev && b.state) state = b.state // work that never reached the server and is newer
  } catch {
    /* ignore */
  }
  applyState(lesson, kind, state)
  return { html, rev: saved.rev, parts: saved.parts || [] }
}

/** Saves the page's object, one request at a time, never over newer work from another device. */
export function createSaver({ lesson, kind, studentId, rev, onStatus }) {
  let cur = rev
  let next = null
  let busy = false
  let timer = null
  let dead = false
  const key = backupKey(studentId, lesson, kind)
  const run = async () => {
    clearTimeout(timer)
    timer = null
    if (busy || !next || dead) return
    busy = true
    const m = next
    next = null
    try {
      const r = await rpc('fcourse_save_state', { p_lesson: lesson, p_kind: kind, p_state: m.state, p_rev: cur })
      if (r?.stale) {
        dead = true
        localStorage.removeItem(key)
        onStatus({ stale: true })
      } else {
        cur = r.rev
        if (!next) localStorage.removeItem(key)
        else localStorage.setItem(key, JSON.stringify({ rev: cur, state: next.state }))
        onStatus({ saved: true })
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
    push(state) {
      if (dead) return
      next = { state }
      try {
        localStorage.setItem(key, JSON.stringify({ rev: cur, state }))
      } catch {
        /* storage full: the server copy still works */
      }
      clearTimeout(timer)
      timer = setTimeout(run, 400)
    },
    flush: run,
  }
}

/* ---------------- audio: only enrolled students, short-lived signed links ---------------- */
const signCache = new Map()
export async function signedUrl(lesson, rel) {
  const path = `${lessonFolder(lesson)}/${String(rel).replace(/^\/+/, '')}`
  const hit = signCache.get(path)
  if (hit && hit.exp > Date.now() + 60000) return hit.url
  const { data, error } = await supabase.storage.from(FC_BUCKET).createSignedUrl(path, 3600)
  if (error || !data?.signedUrl) throw new Error('A recording of this lesson could not be loaded.')
  signCache.set(path, { url: data.signedUrl, exp: Date.now() + 3500000 })
  return data.signedUrl
}

/* ---------------- recordings and AI-marked parts ---------------- */
export async function uploadRecording(studentId, lesson, kind, part, clip, blob) {
  const ext = /mp4|aac|m4a/.test(blob.type) ? 'm4a' : 'webm'
  const path = `${studentId}/L${lesson}${kind === 'class' ? 'c' : 'w'}/${part}_${clip}_${Date.now()}.${ext}`
  const up = await supabase.storage.from(REC_BUCKET).upload(path, blob, { contentType: blob.type || 'audio/webm', upsert: false })
  if (up.error) throw new Error(`Recording could not be uploaded: ${said(up.error)}`)
  await rpc('fcourse_add_recording', { p_lesson: lesson, p_kind: kind, p_part: part, p_clip: clip, p_path: path })
  return path
}

export const essayStart = (lesson) => rpc('fcourse_essay_start', { p_lesson: lesson })
export const revealKey = (lesson, kind, part) => rpc('fcourse_reveal', { p_lesson: lesson, p_kind: kind, p_part: part })

/* Opens one locked part of a lesson page (AES-GCM). The key only comes from the site after the student has passed the part. */
export async function openVault(hex, c) {
  const bytes = (b64) => Uint8Array.from(atob(b64), (ch) => ch.charCodeAt(0))
  const raw = Uint8Array.from(hex.match(/../g).map((h) => parseInt(h, 16)))
  const key = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['decrypt'])
  const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes(c.iv) }, key, bytes(c.ct))
  return JSON.parse(new TextDecoder().decode(pt))
}

export const scorePart = (lesson, kind, part, answers) => rpc('fcourse_score_part', { p_lesson: lesson, p_kind: kind, p_part: part, p_answers: answers })

/** Hand in an AI-marked part, then ask the server to mark it. Resolves with the marked result (never throws on AI trouble). */
export async function submitForMarking(lesson, kind, part, payload, run = null) {
  const sub = await rpc('fcourse_submit_ai', { p_lesson: lesson, p_kind: kind, p_part: part, p_payload: payload, p_run: run })
  if (!sub?.attempt) return { status: sub?.practice ? 'practice' : 'none' }
  return markAttempt(sub.attempt)
}
export async function markAttempt(attemptId) {
  // the same work is being marked already (two clicks, or the page was reloaded): wait for that result, about 3 minutes at most
  for (let i = 0; i < 14; i++) {
    const r = await markOnce(attemptId)
    if (r?.status !== 'processing') return r
    await new Promise((done) => setTimeout(done, 15000))
  }
  return { status: 'error', error: 'Marking is taking longer than usual.' }
}
async function markOnce(attemptId) {
  try {
    const { data, error } = await supabase.functions.invoke('ai-grading', { body: { action: 'fcourse_mark', attemptId } })
    if (data?.result) return data.result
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

/* ---------------- labels (the four rules of Jasur) ---------------- */
export const LABELS = {
  on_track: { text: 'On track', tone: 'pass', hint: 'Every opened lesson passed and an average of 80% or more.' },
  good: { text: 'Good', tone: 'pass', hint: 'Every opened lesson passed.' },
  needs_attention: { text: 'Needs attention', tone: 'prog', hint: 'One or two lessons not passed, or a Late lesson.' },
  behind: { text: 'Behind', tone: 'fail', hint: 'Three or more lessons not passed or not done.' },
  started: { text: 'In progress', tone: 'open', hint: 'The lessons of this month are still before their deadline.' },
}

/* ---------------- teacher ---------------- */
export const teacherDay = async (group, lesson) => (await rpc('fcourse_teacher_day', { p_group: group, p_lesson: lesson })) || []
export const teacherCourse = async (group) => (await rpc('fcourse_teacher_course', { p_group: group })) || []
// migration 172: one row per group for the teacher's group boxes
export const groupsOverview = async () => (await rpc('foundation_groups_overview', {})) || []
export const teacherAttempts = async (student, lesson, kind, part) => (await rpc('fcourse_teacher_attempts', { p_student: student, p_lesson: lesson, p_kind: kind, p_part: part })) || []
export const unlockRetake = (student, lesson, kind, part) => rpc('fcourse_unlock_retake', { p_student: student, p_lesson: lesson, p_kind: kind, p_part: part })
// migration 220: a new timer for a Workbook writing ('write' = Task 2, 't1' = Task 1); the student's text stays
export const reopenWriting = (student, lesson, part) => rpc('foundation_reopen_writing', { p_student: student, p_lesson: lesson, p_part: part })
export const teach = (group) => rpc('foundation_teach', { p_group: group })
// migration 167: open one lesson by hand for ONE student (the group button above opens today's lesson for everyone)
export const openForStudent = (student, group, lesson) => rpc('foundation_open_for_student', { p_student: student, p_group: group, p_lesson: lesson })
// migration 163: take a student out of a group's course (marks are kept) and put them back
export const removeStudent = (student, group) => rpc('foundation_remove_student', { p_student: student, p_group: group })
export const readdStudent = (student, group) => rpc('foundation_readd_student', { p_student: student, p_group: group })
export const removedList = async () => (await rpc('foundation_removed_list')) || []
export const courseState = (group) => rpc('foundation_course_state', { p_group: group })
export const startCourse = (group, start, first) => rpc('foundation_start_course', { p_group: group, p_start: start || null, p_first: first || null })
export const stopCourse = (group) => rpc('foundation_stop_course', { p_group: group })
export const setupGroup = (group, slots, start, first, end) => rpc('foundation_setup_group', { p_group: group, p_slots: slots, p_start: start, p_first: first, p_end: end || null })
export const suggestEnd = (slots, start, first) => rpc('foundation_suggest_end_for', { p_slots: slots, p_start: start, p_first: first })
export const announceDayOff = (group, from, to, reason) => rpc('foundation_announce_day_off', { p_group: group, p_from: from, p_to: to, p_reason: reason || null, p_by: null })
export const calendar = async (group, from = null, days = 60) => (await rpc('foundation_calendar', { p_group: group, ...(from ? { p_from: from } : {}), p_days: days })) || []
