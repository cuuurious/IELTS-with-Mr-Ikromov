import { useCallback, useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { supabase } from '../../lib/supabaseClient'
import { niceDate } from '../../lib/pcourse'
import { EXTRA_COLS, extraLate, extraResult, extraTask, isOverdue, skillLabel } from '../../lib/pcourseExtras'
import HtmlTask from '../homework/HtmlTask'

/*
 * The student's Extras inside Intensive IELTS (2026-12-19, migration_149): extra tasks the teacher gave this
 * student by hand. They never open or lock a lesson. Nothing is shown when there are none.
 */
export default function CourseExtras({ studentId }) {
  const [rows, setRows] = useState([])
  const [playing, setPlaying] = useState(null)

  const load = useCallback(() => {
    supabase
      .from('pcourse_extras')
      .select(EXTRA_COLS)
      .eq('student_id', studentId)
      .order('created_at', { ascending: false })
      .then(({ data, error }) => !error && setRows(data || []), () => {})
  }, [studentId])
  useEffect(() => {
    load()
    window.addEventListener('focus', load)
    return () => window.removeEventListener('focus', load)
  }, [load])

  if (!rows.length) return null
  // Open ones first (the nearest due date on top), then the finished ones.
  const list = [...rows].sort((a, b) => Boolean(a.submitted_at) - Boolean(b.submitted_at) || (a.submitted_at ? 0 : (a.due_on || '9999').localeCompare(b.due_on || '9999')))
  const open = rows.filter((r) => !r.submitted_at).length

  return (
    <section className="rounded-[20px] border border-line bg-panel p-4 sm:p-5">
      <h3 className="text-[18px] font-extrabold text-paper">Extras</h3>
      <p className="text-sm font-semibold text-paper-dim">
        {open ? `${open} extra ${open === 1 ? 'task' : 'tasks'} from your teacher.` : 'All your extra tasks are done.'} Extras do not change when your next lesson opens.
      </p>
      <ul className="mt-3 divide-y divide-line overflow-hidden rounded-[16px] border border-line">
        {list.map((r) => (
          <li key={r.id} className="flex flex-wrap items-center gap-3 px-3 py-3">
            <div className="min-w-[180px] flex-1">
              <p className="text-[15px] font-extrabold text-paper">{r.title}</p>
              <p className="text-xs font-bold text-paper-dim">
                {skillLabel(r.skill)}
                {r.due_on ? ` · due ${niceDate(r.due_on)}` : ''}
                {r.submitted_at ? ` · ${extraResult(r)}${extraLate(r) ? ' (late)' : ''}` : ''}
                {isOverdue(r) && <span className="text-coral"> · the due date has passed</span>}
              </p>
              {r.note && <p className="mt-1 whitespace-pre-wrap text-sm font-semibold text-paper">{r.note}</p>}
            </div>
            <button
              type="button"
              onClick={() => setPlaying(r)}
              className={`focus-ring h-10 shrink-0 rounded-[12px] px-4 text-sm font-extrabold hover:brightness-105 ${r.submitted_at ? 'bg-panel-2 text-paper ring-1 ring-inset ring-line' : 'bg-brass text-onbrass'}`}
            >
              {r.submitted_at ? 'Open again' : 'Start'}
            </button>
          </li>
        ))}
      </ul>
      {playing &&
        createPortal(
          <HtmlTask
            task={extraTask(playing)}
            studentId={studentId}
            onChanged={load}
            onClose={() => {
              setPlaying(null)
              load()
            }}
          />,
          document.body
        )}
    </section>
  )
}
