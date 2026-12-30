import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabaseClient'

/*
 * Teacher home (30 Dec 2026, Jasur): the school now runs on the two courses and the Practice Bank,
 * so the home page opens with them. Homework tracking stays below it.
 *   - Foundation: groups running, today's lesson, students behind (foundation_groups_overview).
 *   - Intensive IELTS: students enrolled, lesson parts finished this week (pcourse_enrolments / pcourse_progress).
 *   - Practice this week: who practised, pages, AI checks, the top five (gym_teacher_board).
 * Each piece hides itself if its data cannot be read.
 */
const WEEK = 7 * 86400000

export default function CoursesPracticeToday({ onNavigate }) {
  const [found, setFound] = useState(null)
  const [intensive, setIntensive] = useState(null)
  const [gym, setGym] = useState(null)
  const [hw, setHw] = useState(null)

  useEffect(() => {
    let off = false
    const since = new Date(Date.now() - WEEK).toISOString()
    supabase.rpc('foundation_groups_overview').then(({ data, error }) => {
      if (off || error) return
      const rows = data || []
      const running = rows.filter((g) => g.started)
      setFound({
        running: running.length,
        groups: rows.length,
        students: running.reduce((n, g) => n + (g.students || 0), 0),
        behind: running.reduce((n, g) => n + (g.behind || 0), 0),
        list: running.slice(0, 3).map((g) => ({ name: g.name, lesson: g.lesson_now, behind: g.behind || 0 })),
      })
    })
    Promise.all([
      supabase.from('pcourse_enrolments').select('student_id', { count: 'exact', head: true }),
      supabase.from('pcourse_progress').select('student_id').not('finished_at', 'is', null).gte('finished_at', since).limit(5000),
    ]).then(([en, pr]) => {
      if (off || en.error) return
      const rows = pr.data || []
      setIntensive({ enrolled: en.count || 0, parts: rows.length, active: new Set(rows.map((r) => r.student_id)).size })
    })
    const soon = new Date(Date.now() + WEEK).toISOString()
    Promise.all([
      supabase.from('groups').select('id', { count: 'exact', head: true }),
      supabase.from('homeworks').select('id', { count: 'exact', head: true }).gte('due_date', new Date().toISOString()).lte('due_date', soon),
    ]).then(([g, h]) => { if (!off && !g.error) setHw({ groups: g.count || 0, due: h.error ? 0 : h.count || 0 }) })
    supabase.rpc('gym_teacher_board', { p_period: 'week', p_group: null }).then(({ data, error }) => {
      if (off || error) return
      const rows = (data || []).filter((r) => r.points > 0)
      setGym({
        active: rows.length,
        pages: rows.reduce((n, r) => n + (r.pages || 0), 0),
        checks: rows.reduce((n, r) => n + (r.checks || 0), 0),
        top: rows.slice(0, 5),
      })
    })
    return () => { off = true }
  }, [])

  if (!found && !intensive && !gym && !hw) return null

  return (
    <section aria-labelledby="th-courses" className="lg:col-span-12 flex flex-col gap-3.5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="th-courses" className="font-brand text-[22px] font-semibold text-brass">Your school today</h2>
        <span className="text-[13px] text-mist">Practice counts the last 7 days</span>
      </div>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        {found && (
          <Tile title="Foundation" onOpen={() => onNavigate('fcourse')} action="Open results"
            big={found.running} unit={found.running === 1 ? 'group running' : 'groups running'}
            line={found.running ? `${found.students} students · ${found.behind} behind` : `${found.groups} groups set up, none started yet`}>
            {found.list.map((g) => (
              <li key={g.name} className="flex justify-between gap-2"><span className="truncate">{g.name}</span><b className="shrink-0">{g.lesson ? `Lesson ${g.lesson}` : 'Starting'}{g.behind ? ` · ${g.behind} behind` : ''}</b></li>
            ))}
          </Tile>
        )}
        {intensive && (
          <Tile title="Intensive IELTS" onOpen={() => onNavigate('pcourse')} action="Open the course"
            big={intensive.enrolled} unit={intensive.enrolled === 1 ? 'student enrolled' : 'students enrolled'}
            line={`${intensive.active} worked this week · ${intensive.parts} lesson parts finished`} />
        )}
        {gym && (
          <Tile title="Practice Bank" onOpen={() => onNavigate('bank')} action="Open the bank"
            big={gym.active} unit={gym.active === 1 ? 'student practised' : 'students practised'}
            line={`${gym.pages} pages · ${gym.checks} AI checks this week`}>
            {gym.top.map((r, i) => (
              <li key={r.student_id} className="flex justify-between gap-2"><span className="truncate">{i + 1}. {r.name}</span><b className="shrink-0">{r.points} pts</b></li>
            ))}
          </Tile>
        )}
        {hw && (
          <Tile title="Groups and homework" onOpen={() => onNavigate('groups')} action="Open groups"
            big={hw.groups} unit={hw.groups === 1 ? 'group' : 'groups'}
            line={`${hw.due} homework ${hw.due === 1 ? 'task is' : 'tasks are'} due in the next 7 days`} />
        )}
      </div>
    </section>
  )
}

function Tile({ title, big, unit, line, action, onOpen, children }) {
  return (
    <div className="flex flex-col gap-3 rounded-[20px] border border-line bg-panel p-5">
      <p className="text-[12px] font-extrabold uppercase tracking-wide text-mist">{title}</p>
      <div className="flex items-baseline gap-2">
        <b className="font-brand text-[36px] font-semibold leading-none text-brass tabular-nums">{big}</b>
        <span className="text-[14px] font-bold text-paper">{unit}</span>
      </div>
      <p className="text-[14px] font-semibold text-mist">{line}</p>
      {children && <ul className="flex flex-col gap-1 text-[13.5px] text-paper">{children}</ul>}
      <button type="button" onClick={onOpen} className="focus-ring mt-auto h-11 self-start rounded-[14px] border border-line px-4 text-[14px] font-extrabold text-brass hover:bg-panel-2">{action} →</button>
    </div>
  )
}
