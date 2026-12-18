import { useEffect, useState } from 'react'
import { loadPath, niceDate } from '../../lib/pcourse'

/** What the course says about today, in one place (used by the page and the Home card). */
export function courseToday(path) {
  const list = path || []
  const finished = list.filter((s) => s.state === 'finished').length
  const open = list.find((s) => s.state === 'open')
  const next = list.find((s) => s.state === 'locked')
  const working = list[0]?.today_is_working_day !== false
  if (!list.length) return { kind: 'none', finished }
  if (open) return { kind: 'open', step: open, finished }
  if (!next) return { kind: 'done', finished }
  return { kind: working ? 'wait' : 'dayoff', step: next, opens: next.opens_on, finished }
}

/** Card for the student Home screen: today's lesson, or when the next one opens. Nothing for students not in the course. */
export function CourseTodayCard({ studentId, onOpen }) {
  const [path, setPath] = useState(null)
  useEffect(() => {
    if (!studentId) return
    let cancelled = false
    loadPath().then(
      (p) => !cancelled && setPath(p),
      () => !cancelled && setPath([])
    )
    return () => {
      cancelled = true
    }
  }, [studentId])
  if (!path || !path.length) return null
  const t = courseToday(path)
  return (
    <section aria-label="Intensive IELTS" className="rounded-[20px] border border-line bg-panel p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-extrabold uppercase tracking-wide text-paper-dim">Intensive IELTS · today’s step</p>
          <p className="mt-1 text-[18px] font-extrabold text-paper">
            {t.kind === 'open' && t.step.title}
            {t.kind === 'wait' && (t.finished ? 'Today’s lesson is done' : 'The course starts soon')}
            {t.kind === 'dayoff' && 'Day off'}
            {t.kind === 'done' && 'Course finished'}
          </p>
          <p className="text-sm font-semibold text-paper-dim">
            {t.kind === 'open' && `${t.finished} of ${path.length} lessons finished`}
            {t.kind === 'wait' && (t.opens ? `${t.step.title} opens on ${niceDate(t.opens)}` : `${t.step.title} opens after you finish this one`)}
            {t.kind === 'dayoff' && (t.opens ? `Your next lesson opens on ${niceDate(t.opens)}` : 'No new lesson today')}
            {t.kind === 'done' && 'You can open any lesson again to review it.'}
          </p>
        </div>
        <button
          type="button"
          onClick={onOpen}
          className="focus-ring h-11 shrink-0 rounded-[14px] bg-saffron px-5 text-sm font-extrabold text-[#17213a] hover:brightness-105"
        >
          {t.kind === 'open' ? (t.step.started_at ? 'Continue' : 'Start') : 'Open the course'}
        </button>
      </div>
    </section>
  )
}
