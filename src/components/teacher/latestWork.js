import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabaseClient'

/*
 * Latest hand-ins (30 Dec 2026, Jasur): besides homework, the teacher home lists the newest work from
 * the Foundation course (first tries only), the Intensive course and the Practice Bank (pages marked by
 * the server and AI checks). Each source is read on its own; one that fails is left out.
 * Rows: { id, at, person: { id, full_name, avatar_url }, what, where, tone, mark }
 */
const PART = {
  listen: 'Listening', read: 'Reading', write: 'Writing', speak: 'Speaking', t1: 'Task 1', t1intro: 'Task 1 introduction', t1ov: 'Task 1 overview',
  lb_listen: 'Listening lab', lb_read: 'Reading lab', lab: 'Writing lab', art: 'Article', script: 'Script', translation: 'Translation',
  listening: 'Listening', reading: 'Reading', writing1: 'Writing Task 1', writing2: 'Writing Task 2', speaking1: 'Speaking', speaking2: 'Speaking', speaking3: 'Speaking',
}
const partName = (p) => PART[p] || String(p || 'work').replace(/[_-]+/g, ' ').replace(/^\w/, (c) => c.toUpperCase())
const pct = (s, m) => (m ? `${Math.round((100 * s) / m)}%` : null)
const bandText = (b) => (b == null ? null : `Band ${Number(b).toFixed(1)}`)

export function useLatestWork(limit = 25) {
  const [rows, setRows] = useState([])
  useEffect(() => {
    let off = false
    const take = (q) => q.then((r) => (r.error ? [] : r.data || []), () => [])
    Promise.all([
      take(supabase.from('fcourse_attempts').select('id, student_id, lesson, kind, part, pct, band, created_at').eq('is_first', true).eq('practice', false).order('created_at', { ascending: false }).limit(limit * 4)),
      take(supabase.from('pcourse_results').select('id, student_id, step_id, part, band, score, max_score, submitted_at').order('submitted_at', { ascending: false }).limit(limit)),
      take(supabase.from('book_practice').select('id, user_id, material_id, score, max_score, created_at').eq('verified', true).order('created_at', { ascending: false }).limit(limit)),
      take(supabase.from('practice_ai_checks').select('id, student_id, kind, part, band, done_at').eq('status', 'done').order('done_at', { ascending: false }).limit(limit)),
    ]).then(async ([fc, pc, bp, ai]) => {
      if (off) return
      const ids = [...new Set([...fc, ...pc, ...ai].map((r) => r.student_id).concat(bp.map((r) => r.user_id)))].filter(Boolean)
      const steps = [...new Set(pc.map((r) => r.step_id))]
      const mats = [...new Set(bp.map((r) => r.material_id))]
      const fids = [...new Set(fc.map((r) => r.student_id))]
      const [people, stepRows, matRows, members] = await Promise.all([
        ids.length ? take(supabase.from('profiles').select('id, full_name, avatar_url').in('id', ids)) : [],
        steps.length ? take(supabase.from('pcourse_steps').select('id, position, title').in('id', steps)) : [],
        mats.length ? take(supabase.from('materials').select('id, title').in('id', mats)) : [],
        fids.length ? take(supabase.from('group_members').select('group_id, student_id, groups(id, name)').in('student_id', fids)) : [],
      ])
      if (off) return
      // A Foundation student's group (the first one found; students sit in one Foundation group).
      const groupOf = {}
      members.forEach((m) => { if (!groupOf[m.student_id] && m.groups) groupOf[m.student_id] = m.groups })
      const who = Object.fromEntries(people.map((p) => [p.id, p]))
      const step = Object.fromEntries(stepRows.map((s) => [s.id, s]))
      const mat = Object.fromEntries(matRows.map((m) => [m.id, m]))
      const out = [
        ...fc.map((r) => ({ id: `f${r.id}`, src: 'foundation', group: groupOf[r.student_id] || null, at: r.created_at, sid: r.student_id, what: `${partName(r.part)}${r.kind === 'workbook' ? ' (workbook)' : ''}`, where: `Foundation, lesson ${r.lesson}`, tone: 'brass', mark: bandText(r.band) || (r.pct == null ? null : `${Math.round(r.pct)}%`) })),
        ...pc.map((r) => ({ id: `p${r.id}`, src: 'intensive', at: r.submitted_at, sid: r.student_id, what: partName(r.part), where: step[r.step_id]?.position ? `Intensive IELTS, lesson ${step[r.step_id].position}` : 'Intensive IELTS', tone: 'speaking', mark: bandText(r.band) || pct(r.score, r.max_score) })),
        ...bp.map((r) => ({ id: `b${r.id}`, src: 'bank', at: r.created_at, sid: r.user_id, what: String(mat[r.material_id]?.title || 'A practice page').replace(/\s*\(.*?\)\s*$/, ''), where: 'Practice Bank', tone: 'reading', mark: pct(r.score, r.max_score) })),
        ...ai.map((r) => ({ id: `a${r.id}`, src: 'bank', at: r.done_at, sid: r.student_id, what: r.kind === 'speaking' ? `Speaking Part ${r.part || 1}` : r.kind === 'task1' ? 'Writing Task 1' : 'Writing Task 2', where: 'Practice Bank, AI check', tone: 'reading', mark: bandText(r.band) })),
      ]
        .filter((r) => r.at)
        .map((r) => ({ ...r, person: who[r.sid] || null }))
        .sort((a, b) => String(b.at).localeCompare(String(a.at)))
      setRows(out)
    })
    return () => { off = true }
  }, [limit])
  return rows
}
