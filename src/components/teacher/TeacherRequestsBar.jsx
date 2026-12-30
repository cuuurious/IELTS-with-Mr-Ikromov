import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabaseClient'

/*
 * TEACHER REQUESTS BAR (30 Dec 2026, Jasur): like the students' exam-date bar, it sits on top of every
 * teacher page while something is waiting for the teacher, and goes away only when it is handled.
 *   - new students to approve       -> Approvals
 *   - mock test access requests     -> Mock Center, Requests
 *   - speaking mock requests        -> the speaking mock requests screen (the old Review page)
 * It checks again every minute and when the tab comes back into view.
 */
export default function TeacherRequestsBar({ pendingCount = 0, onNavigate, onOpenMockCenter }) {
  const [mock, setMock] = useState(0)
  const [speak, setSpeak] = useState(0)

  useEffect(() => {
    let on = true
    const load = () => {
      supabase.from('mock_access_requests').select('id', { count: 'exact', head: true }).eq('status', 'pending')
        .then(({ count, error }) => on && !error && setMock(count || 0))
      supabase.from('speaking_mocks').select('id', { count: 'exact', head: true }).eq('status', 'requested')
        .then(({ count, error }) => on && !error && setSpeak(count || 0))
    }
    load()
    const id = setInterval(load, 60000)
    const seen = () => document.visibilityState === 'visible' && load()
    document.addEventListener('visibilitychange', seen)
    return () => {
      on = false
      clearInterval(id)
      document.removeEventListener('visibilitychange', seen)
    }
  }, [])

  const items = [
    pendingCount > 0 && { key: 'approve', n: pendingCount, label: pendingCount === 1 ? 'new student to approve' : 'new students to approve', go: () => onNavigate('approvals') },
    mock > 0 && { key: 'mock', n: mock, label: mock === 1 ? 'mock test request' : 'mock test requests', go: () => onOpenMockCenter('access') },
    speak > 0 && { key: 'speak', n: speak, label: speak === 1 ? 'speaking mock request' : 'speaking mock requests', go: () => onNavigate('review') },
  ].filter(Boolean)
  if (!items.length) return null

  return (
    <section aria-label="Requests waiting for you" className="relative mb-4 overflow-hidden rounded-[20px] border border-line bg-panel" style={{ boxShadow: 'inset 4px 0 0 var(--color-saffron)' }}>
      <div className="flex flex-col gap-3 py-3 pl-5 pr-3 sm:flex-row sm:items-center sm:gap-5 sm:pr-4">
        <div className="min-w-0 flex-1">
          <p className="text-[14px] font-extrabold leading-snug text-amber">Waiting for you</p>
          <p className="text-[13px] font-semibold leading-snug text-paper-dim">Students are waiting for an answer. This stays here until you deal with it.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {items.map((i) => (
            <button key={i.key} type="button" onClick={i.go} className="focus-ring inline-flex h-10 items-center gap-2 rounded-[14px] border border-saffron px-3.5 text-[13px] font-extrabold text-paper hover:bg-[color-mix(in_srgb,var(--color-saffron)_14%,transparent)]">
              <b className="font-brand text-[17px] text-amber">{i.n}</b> {i.label} →
            </button>
          ))}
        </div>
      </div>
    </section>
  )
}
