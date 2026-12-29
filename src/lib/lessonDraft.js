/*
 * Homework lessons (Grammar, Vocabulary) in progress are also kept in homework_drafts (2026-12-29), so the work goes on
 * from another phone. The copy on this device (nativePages.js) is always written first; this one is best effort.
 */
import { supabase } from './supabaseClient'
import { loadNativeDraft, nativeDraftTime, saveNativeDraft } from './nativePages'

let waiting = null // { taskId, ans, timer }

export async function loadLessonDraft(who, url, taskId) {
  const here = loadNativeDraft(who, url)
  const asked = supabase.from('homework_drafts').select('data').eq('task_id', taskId).maybeSingle()
  const { data } = await Promise.race([
    Promise.resolve(asked).catch(() => ({ data: null })),
    new Promise((res) => setTimeout(() => res({ data: null }), 3000)),
  ])
  try {
    const d = JSON.parse(data?.data || 'null')
    if (d?.v === 'lesson' && d.ans && d.at > nativeDraftTime(who, url)) {
      saveNativeDraft(who, url, d.ans)
      return d.ans
    }
  } catch {
    /* not readable (a draft of the old page): use this device's copy */
  }
  return here
}

export function flushLessonDraft() {
  if (!waiting) return
  const { taskId, ans, timer } = waiting
  window.clearTimeout(timer)
  waiting = null
  const data = JSON.stringify({ v: 'lesson', at: Date.now(), ans })
  if (data.length > 400000) return
  supabase
    .from('homework_drafts')
    .upsert({ task_id: taskId, data, updated_at: new Date().toISOString() }, { onConflict: 'student_id,task_id' })
    .then(() => {}, () => {})
}

/** Sends the work a few seconds after the last answer. */
export function sendLessonDraft(taskId, ans) {
  if (waiting && waiting.taskId !== taskId) flushLessonDraft()
  const timer = waiting?.timer || window.setTimeout(flushLessonDraft, 5000)
  waiting = { taskId, ans, timer }
}

/** Handed in, or started again: the next try starts clean. */
export function dropLessonDraft(taskId) {
  if (waiting) window.clearTimeout(waiting.timer)
  waiting = null
  if (taskId) supabase.from('homework_drafts').delete().eq('task_id', taskId).then(() => {}, () => {})
}
