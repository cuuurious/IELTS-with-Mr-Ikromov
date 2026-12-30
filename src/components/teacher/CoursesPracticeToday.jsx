import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabaseClient'
import { groupBadge, groupColour } from '../../lib/groupLook'

/*
 * Teacher home (30 Dec 2026, Jasur): the school now runs on the two courses and the Practice Bank,
 * so the home page opens with them. Homework tracking stays below it.
 *   - Foundation: the 36 lessons as a ruler, each running group at its lesson (foundation_groups_overview).
 *   - Intensive IELTS: share of enrolled students who worked this week (pcourse_enrolments / pcourse_progress).
 *   - Practice Bank: this week's leaders (gym_teacher_board).
 *   - Homework due in the next 7 days.
 * Each piece hides itself if its data cannot be read.
 */
const WEEK = 7 * 86400000
const LESSONS = 36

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
        list: [...rows]
          .sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)))
          .map((g, i) => ({ ...g, colour: groupColour(i) }))
          .filter((g) => g.started),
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
        top: rows.slice(0, 4),
      })
    })
    return () => { off = true }
  }, [])

  if (!found && !intensive && !gym && !hw) return null

  return (
    <section aria-labelledby="th-courses" className="lg:col-span-12 flex min-w-0 flex-col gap-4">
      <h2 id="th-courses" className="font-brand text-[22px] font-semibold text-brass">Your school today</h2>
      {found && <FoundationTrack found={found} onOpen={() => onNavigate('fcourse')} />}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.15fr_1.35fr_0.9fr]">
        {intensive && <IntensiveGauge data={intensive} onOpen={() => onNavigate('pcourse')} />}
        {gym && <PracticeBoard data={gym} onOpen={() => onNavigate('bank')} />}
        {hw && <HomeworkNote data={hw} onOpen={() => onNavigate('groups')} />}
      </div>
    </section>
  )
}

// Foundation: the 36 lessons as a ruler, every running group standing at the lesson it is on today.
function FoundationTrack({ found, onOpen }) {
  const spots = {}
  const groups = found.list.map((g) => {
    const lesson = Math.min(LESSONS, Math.max(1, Number(g.lesson_now) || 1))
    const row = spots[lesson] || 0
    spots[lesson] = row + 1
    return { ...g, lesson, row }
  })
  const rows = Math.max(1, ...Object.values(spots))
  const furthest = groups.length ? Math.max(...groups.map((g) => g.lesson)) : 1
  const at = (n) => `${(100 * (n - 1)) / (LESSONS - 1)}%`
  return (
    <div className="registan-band overflow-hidden rounded-[28px] p-5 text-white sm:p-7">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div>
          <p className="font-brand text-[26px] font-semibold leading-tight">Foundation course</p>
          <p className="text-[15px] font-semibold text-white/85">
            {found.running
              ? `${found.running} ${found.running === 1 ? 'group is' : 'groups are'} on the way with ${found.students} students. ${found.behind ? `${found.behind} have fallen behind.` : 'Nobody is behind.'}`
              : `${found.groups} groups set up, none started yet.`}
          </p>
        </div>
        <button type="button" onClick={onOpen} className="focus-ring h-11 rounded-[14px] bg-saffron px-5 text-[15px] font-extrabold text-onsaffron hover:brightness-105">See who is behind</button>
      </div>
      {groups.length > 0 && (
        <div className="mt-6 overflow-x-auto pb-1">
          <div className="min-w-[640px] px-5">
            <div className="relative" style={{ height: `${rows * 62}px` }}>
              {groups.map((g) => (
                <div key={g.group_id} className="absolute flex -translate-x-1/2 flex-col items-center" style={{ left: at(g.lesson), bottom: `${g.row * 62}px` }} title={`${g.name}: lesson ${g.lesson}${g.behind ? `, ${g.behind} behind` : ''}`}>
                  <span className="grid h-10 min-w-10 place-items-center rounded-[12px] bg-white px-2 font-brand text-[17px] font-bold" style={{ color: g.colour.hex, boxShadow: `inset 0 -4px 0 ${g.colour.hex}` }}>{groupBadge(g.name)}</span>
                  <span className="h-3 text-[11px] font-extrabold leading-3 text-[#ffd9a0]">{g.behind > 0 ? `${g.behind} behind` : ''}</span>
                  <span className="h-2 w-[2px] bg-white/70" />
                </div>
              ))}
            </div>
            <div className="relative h-[4px] rounded-full bg-white/30">
              <i className="absolute inset-y-0 left-0 rounded-full bg-saffron" style={{ width: at(furthest) }} />
            </div>
            <div className="relative h-6 text-[11px] font-bold text-white/75">
              {Array.from({ length: LESSONS }, (_, i) => i + 1).map((n) => {
                const major = n === 1 || n % 6 === 0
                return (
                  <span key={n} className="absolute -translate-x-1/2 text-center" style={{ left: at(n) }}>
                    <i className={`mx-auto block w-px bg-white/55 ${major ? 'h-2' : 'h-1'}`} />
                    {major ? n : ''}
                  </span>
                )
              })}
            </div>
            <p className="text-right text-[12px] font-semibold text-white/70">Lessons 1 to 36. Lesson 36 ends the course.</p>
          </div>
        </div>
      )}
    </div>
  )
}

// Intensive IELTS: how much of the class worked this week, drawn as a filled gauge.
function IntensiveGauge({ data, onOpen }) {
  const share = data.enrolled ? Math.min(100, Math.round((100 * data.active) / data.enrolled)) : 0
  const arc = Math.PI * 52
  return (
    <div className="flex flex-col rounded-[20px] border border-line bg-panel p-5">
      <p className="font-brand text-[19px] font-semibold text-paper">Intensive IELTS</p>
      <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2">
        <svg viewBox="0 0 124 70" className="w-[170px] shrink-0" role="img" aria-label={`${data.active} of ${data.enrolled} students worked this week`}>
          <path d="M10 64a52 52 0 0 1 104 0" fill="none" stroke="var(--color-panel-2)" strokeWidth="12" strokeLinecap="round" />
          {share > 0 && <path d="M10 64a52 52 0 0 1 104 0" fill="none" stroke="var(--color-speaking)" strokeWidth="12" strokeLinecap="round" strokeDasharray={`${(arc * share) / 100} ${arc}`} />}
          <text x="62" y="60" textAnchor="middle" className="fill-paper font-brand" style={{ fontSize: 24, fontWeight: 700 }}>{share}%</text>
        </svg>
        <p className="min-w-[150px] flex-1 text-[15px] font-semibold leading-snug text-paper">
          <b className="text-speaking">{data.active}</b> of {data.enrolled} students worked this week and finished <b className="text-speaking">{data.parts}</b> lesson parts.
        </p>
      </div>
      <button type="button" onClick={onOpen} className="focus-ring mt-auto self-start rounded-[10px] px-1 pt-3 text-[15px] font-extrabold text-speaking underline-offset-4 hover:underline">Open the course</button>
    </div>
  )
}

const MEDALS = ['bg-saffron text-onsaffron', 'bg-[#dfe4ec] text-[#3b4658]', 'bg-[#f1d5b8] text-[#7a4a1d]']

// Practice Bank: this week's leaders, with bars measured against the leader.
function PracticeBoard({ data, onOpen }) {
  const max = Math.max(1, ...data.top.map((r) => r.points))
  return (
    <div className="flex flex-col rounded-[20px] border border-line bg-panel p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <p className="font-brand text-[19px] font-semibold text-paper">Practice Bank this week</p>
        <p className="text-[13px] font-semibold text-mist">{data.pages} pages and {data.checks} AI checks</p>
      </div>
      {data.top.length ? (
        <ol className="mt-3 flex flex-col gap-2">
          {data.top.map((r, i) => (
            <li key={r.student_id} className="grid grid-cols-[1.75rem_minmax(0,9rem)_1fr_3rem] items-center gap-2.5 text-[14px]">
              <span className={`grid h-7 w-7 place-items-center rounded-[9px] text-[13px] font-black ${MEDALS[i] || 'bg-panel-2 text-mist'}`}>{i + 1}</span>
              <span className="truncate font-bold text-paper">{r.name}</span>
              <span className="h-2.5 rounded-full bg-panel-2"><i className="block h-full rounded-full bg-brass" style={{ width: `${Math.max(6, (100 * r.points) / max)}%` }} /></span>
              <b className="text-right font-brand text-[15px] text-brass tabular-nums">{r.points}</b>
            </li>
          ))}
        </ol>
      ) : (
        <p className="mt-3 text-[14px] font-semibold text-mist">Nobody has practised this week yet.</p>
      )}
      <button type="button" onClick={onOpen} className="focus-ring mt-auto self-start rounded-[10px] px-1 pt-3 text-[15px] font-extrabold text-brass underline-offset-4 hover:underline">Open the bank</button>
    </div>
  )
}

// Homework: the week's deadlines as the figure.
function HomeworkNote({ data, onOpen }) {
  return (
    <div className="flex flex-col rounded-[20px] bg-panel-2 p-5">
      <p className="font-brand text-[19px] font-semibold text-paper">Homework</p>
      <p className="mt-2 font-brand text-[44px] font-semibold leading-none text-writing tabular-nums">{data.due}</p>
      <p className="mt-1 text-[15px] font-semibold text-paper">{data.due === 0 ? 'Nothing is due in the next 7 days.' : `${data.due === 1 ? 'task is' : 'tasks are'} due in the next 7 days.`}</p>
      <p className="mt-1 text-[13px] font-semibold text-mist">Across your {data.groups} groups.</p>
      <button type="button" onClick={onOpen} className="focus-ring mt-auto self-start rounded-[10px] px-1 pt-3 text-[15px] font-extrabold text-writing underline-offset-4 hover:underline">{data.due === 0 ? 'Set homework' : 'Open groups'}</button>
    </div>
  )
}
