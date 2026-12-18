import { supabase } from './supabaseClient'
import { BANK_SKILLS } from './pageBank'
import { tashkentDay } from './pcourse'

/*
 * INTENSIVE IELTS — Extras (2026-12-19, migration_149).
 * Extra tasks the teacher gives to chosen students by hand. They use the pages of the practice bank and the
 * same page player as homework (HtmlTask), but they are kept in pcourse_extras: homework belongs to a whole
 * group, so an extra for three students would count as missed homework for everybody else.
 */

export const EXTRA_COLS = 'id, batch_id, student_id, page_url, title, skill, note, due_on, created_at, submitted_at, tries, score, max_score, band'

export const isWritingExtra = (r) => /\/writing\//.test(r.page_url || '')
export const skillLabel = (skill) => BANK_SKILLS.find((s) => s.value === skill)?.label || 'Practice'

// The extra as the page player wants it. `extra` tells HtmlTask where to hand it in.
export const extraTask = (r) => ({ id: r.id, kind: 'html', html_url: r.page_url, title: r.title, extra: true })

// "30/40", "Band 6.5", "Handed in"
export function extraResult(r) {
  if (!r.submitted_at) return 'Not done'
  if (r.band != null) return `Band ${Number(r.band).toFixed(1)}`
  if (r.score != null && r.max_score) return `${r.score}/${r.max_score}`
  return 'Handed in'
}
export const extraLate = (r) => Boolean(r.due_on && r.submitted_at && tashkentDay(r.submitted_at) > r.due_on)
export const isOverdue = (r) => Boolean(r.due_on && !r.submitted_at && tashkentDay(new Date().toISOString()) > r.due_on)

// Speaking tests need their own recorder and are already in every lesson, and so are the lesson files, so they cannot be given as an extra.
export const canBeExtra = (page) => Boolean(page?.url) && !/^(speaking|pcourse):/.test(page.url)

// Give pages to students: one row per student and page.
export async function giveExtras({ studentIds, pages, note, dueOn }) {
  const batch = crypto.randomUUID()
  const rows = studentIds.flatMap((sid) =>
    pages.map((p) => ({ batch_id: batch, student_id: sid, page_url: p.url, title: p.title, skill: p.skill || null, note: note || null, due_on: dueOn || null }))
  )
  for (let i = 0; i < rows.length; i += 200) {
    const { error } = await supabase.from('pcourse_extras').insert(rows.slice(i, i + 200))
    if (error) throw error
  }
  return rows.length
}

// How many extras are still waiting. 0 before migration_149 is run.
export async function waitingExtras(studentId) {
  const { data, error } = await supabase.from('pcourse_extras').select('id, submitted_at').eq('student_id', studentId)
  return error ? 0 : (data || []).filter((r) => !r.submitted_at).length
}
