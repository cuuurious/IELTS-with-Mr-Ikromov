import { useCallback, useEffect, useMemo, useState } from 'react'
import { supabase } from '../../lib/supabaseClient'
import { groupDisplayName } from '../../lib/groupLook'
import { RESULT_LABEL, byPart } from '../../lib/pcourse'
import { DEFAULT_RULES, FLAG_REASON, downloadCsv, flagText, loadBoard, readAll } from '../../lib/pcourseGame'
import { Flame, PointsList, Star } from './CourseRewards'
import CourseResult from './CourseResult'

/*
 * Intensive IELTS, teacher side (2026-12-19, migration_149): the tabs Points, Flags and Stars.
 * A flag is advice only: nothing is ever taken from a student automatically.
 */
const card = 'rounded-[20px] border border-line bg-panel'
const btn = 'focus-ring h-10 shrink-0 rounded-[12px] px-4 text-sm font-extrabold transition disabled:opacity-50'
const btnMain = `${btn} bg-brass text-onbrass hover:brightness-105`
const btnSoft = `${btn} bg-panel-2 text-paper ring-1 ring-inset ring-line hover:brightness-95`
const field = 'focus-ring h-10 rounded-[14px] border border-line bg-panel-2 px-3 text-sm font-semibold text-paper'
const asStep = (s) => ({ step_id: s.id, step_no: s.position, title: s.title, speaking_count: s.speaking_count })
const NotInstalled = () => <p className="rounded-[14px] bg-urgent-tint px-4 py-3 text-sm font-bold text-coral">This part is not installed yet. Run migration_149_intensive_ielts.sql in the Supabase SQL editor first.</p>

/** Course students with their groups. */
export function useCoursePeople(courseId) {
  const [d, setD] = useState(null)
  useEffect(() => {
    let cancelled = false
    Promise.all([
      supabase.from('pcourse_enrolments').select('student_id, profiles:student_id(full_name)').eq('course_id', courseId),
      supabase.from('groups').select('id, name, created_at').order('created_at'),
      supabase.from('group_members').select('group_id, student_id'),
    ]).then(([e, g, m]) => {
      if (cancelled) return
      const ids = new Set((e.data || []).map((r) => r.student_id))
      const of = {}
      ;(m.data || []).forEach((r) => ids.has(r.student_id) && (of[r.student_id] ||= []).push(r.group_id))
      const used = new Set(Object.values(of).flat())
      const people = (e.data || []).map((r) => ({ id: r.student_id, name: r.profiles?.full_name || 'Student', groups: of[r.student_id] || [] })).sort((a, b) => a.name.localeCompare(b.name))
      setD({ people, groups: (g.data || []).filter((x) => used.has(x.id)), name: Object.fromEntries(people.map((p) => [p.id, p.name])) })
    })
    return () => {
      cancelled = true
    }
  }, [courseId])
  return d
}
export const groupNames = (p, groups) => groups.filter((g) => p.groups.includes(g.id)).map((g) => groupDisplayName(g.name)).join(', ')

/* ====================== POINTS ====================== */

export function PointsTab({ course }) {
  const info = useCoursePeople(course.id)
  const [board, setBoard] = useState(null)
  const [missing, setMissing] = useState(false)
  const [scope, setScope] = useState('all')
  const [openId, setOpenId] = useState(null)
  const [tick, setTick] = useState(0)
  useEffect(() => {
    let cancelled = false
    const isView = scope === 'all' || scope === 'today' || scope === 'week'
    loadBoard(isView ? scope : 'group', isView ? null : scope).then(
      (b) => !cancelled && setBoard(b.rows || []),
      () => !cancelled && setMissing(true)
    )
    return () => {
      cancelled = true
    }
  }, [scope, tick])
  if (missing) return <NotInstalled />
  return (
    <>
      <section className={`${card} p-4 sm:p-5`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-[18px] font-extrabold text-paper">Ranking</h2>
          <select value={scope} onChange={(e) => setScope(e.target.value)} aria-label="Show" className={field}>
            <option value="all">Whole course</option>
            <option value="today">Today</option>
            <option value="week">This week</option>
            {(info?.groups || []).map((g) => (
              <option key={g.id} value={g.id}>{groupDisplayName(g.name)}</option>
            ))}
          </select>
        </div>
        <p className="mt-1 text-sm font-semibold text-paper-dim">Press a student to see where every point came from, and to add or take points.</p>
        {!board && <p className="mt-3 text-sm font-semibold text-mist">Loading…</p>}
        {board && !board.length && <p className="mt-3 text-sm font-semibold text-paper-dim">Nobody is in this list yet.</p>}
        <ol className="mt-3 flex flex-col gap-1.5">
          {(board || []).map((r) => (
            <li key={r.id} className="rounded-[14px] border border-line">
              <button type="button" aria-expanded={openId === r.id} onClick={() => setOpenId(openId === r.id ? null : r.id)} className="focus-ring flex w-full items-center gap-3 rounded-[14px] px-3 py-2.5 text-left text-sm hover:bg-panel-2">
                <span className="w-6 text-right font-extrabold text-paper-dim">{r.rank}</span>
                <span className="min-w-0 flex-1 truncate font-extrabold text-paper">{r.name}</span>
                {r.streak > 0 && <span className="flex items-center text-xs font-extrabold text-paper-dim" title="Working days in a row"><Flame className="h-4 w-4 text-saffron" />{r.streak}</span>}
                {r.stars > 0 && <span className="flex items-center text-xs font-extrabold text-paper-dim" title="Stars"><Star className="h-4 w-4 text-saffron" />{r.stars}</span>}
                <span className="font-extrabold text-paper">{r.points}</span>
              </button>
              {openId === r.id && (
                <div className="border-t border-line p-3">
                  <GivePoints studentId={r.id} onDone={() => setTick((n) => n + 1)} />
                  <PointsList key={tick} studentId={r.id} />
                </div>
              )}
            </li>
          ))}
        </ol>
      </section>
      <RulesForm course={course} groups={info?.groups || []} onSaved={() => setTick((n) => n + 1)} />
    </>
  )
}

function GivePoints({ studentId, onDone }) {
  const [n, setN] = useState('')
  const [why, setWhy] = useState('')
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const save = async (sign) => {
    setBusy(true)
    const { error } = await supabase.from('pcourse_points').insert({ student_id: studentId, reason: 'manual', points: sign * Math.abs(Number(n)), note: why.trim() })
    setBusy(false)
    if (error) return setMsg(`Could not save: ${error.message}`)
    setMsg('Saved. The student sees it with your reason.')
    setN('')
    setWhy('')
    onDone()
  }
  const ok = Number.isInteger(Number(n)) && Number(n) > 0 && Number(n) <= 1000 && why.trim().length >= 3
  return (
    <div className="flex flex-wrap items-center gap-2">
      <input type="number" min="1" max="1000" value={n} onChange={(e) => setN(e.target.value)} placeholder="Points" aria-label="Points" className={`${field} w-24`} />
      <input value={why} onChange={(e) => setWhy(e.target.value)} maxLength={200} placeholder="Reason (the student sees it)" aria-label="Reason" className={`${field} min-w-[200px] flex-1`} />
      <button type="button" className={btnMain} disabled={!ok || busy} onClick={() => save(1)}>Add</button>
      <button type="button" className={btnSoft} disabled={!ok || busy} onClick={() => save(-1)}>Take away</button>
      {msg && <p className="w-full text-sm font-bold text-paper">{msg}</p>}
    </div>
  )
}

const VALUES = [
  ['finish', 'Lesson finished'],
  ['on_time', 'Finished on the day it opened'],
  ['streak_day', 'Each day in a row'],
  ['streak_max', 'Most for days in a row'],
  ['language_box', 'Language Box'],
  ['band_x', 'Writing and Speaking: band times'],
  ['coins_finish', 'IkroCoins: lesson finished'],
  ['coins_box', 'IkroCoins: Language Box'],
]

function RulesForm({ course, groups, onSaved }) {
  const [r, setR] = useState(null)
  const [msg, setMsg] = useState('')
  const [asking, setAsking] = useState(false)
  useEffect(() => {
    supabase
      .from('pcourse_courses')
      .select('rules')
      .eq('id', course.id)
      .maybeSingle()
      .then(({ data }) => setR({ ...DEFAULT_RULES, ...(data?.rules || {}) }))
  }, [course.id])
  if (!r) return null
  const save = async (next, text) => {
    const clean = { ...next }
    VALUES.forEach(([k]) => {
      clean[k] = Math.max(0, Math.min(1000, Math.round(Number(next[k]) || 0)))
    })
    const { error } = await supabase.from('pcourse_courses').update({ rules: clean }).eq('id', course.id)
    if (!error) setR(clean)
    setMsg(error ? `Could not save: ${error.message}` : text)
    onSaved()
  }
  const flip = (key, id) => {
    const list = r[key].includes(id) ? r[key].filter((x) => x !== id) : [...r[key], id]
    save({ ...r, [key]: list }, 'Saved.')
  }
  return (
    <section className={`${card} p-4 sm:p-5`}>
      <h2 className="text-[18px] font-extrabold text-paper">Settings</h2>
      <label className="mt-3 flex items-center gap-2 text-sm font-extrabold text-paper">
        <input type="checkbox" className="h-4 w-4" checked={r.board_on} onChange={(e) => save({ ...r, board_on: e.target.checked }, 'Saved.')} />
        Students see the leaderboard
      </label>
      {groups.length > 0 && (
        <ul className="mt-3 divide-y divide-line rounded-[16px] border border-line">
          {groups.map((g) => (
            <li key={g.id} className="flex flex-wrap items-center gap-x-5 gap-y-1 px-3 py-2 text-sm font-bold text-paper">
              <span className="min-w-[110px] flex-1 font-extrabold">{groupDisplayName(g.name)}</span>
              <label className="flex items-center gap-2"><input type="checkbox" className="h-4 w-4" checked={r.groups_anon.includes(g.id)} onChange={() => flip('groups_anon', g.id)} /> Hide names from others</label>
              <label className="flex items-center gap-2"><input type="checkbox" className="h-4 w-4" checked={r.groups_off.includes(g.id)} onChange={() => flip('groups_off', g.id)} /> No leaderboard</label>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-4 rounded-[16px] bg-panel-2 p-3">
        <p className="text-sm font-extrabold text-paper">{r.final ? 'The final ranking is published.' : 'The ranking is provisional.'}</p>
        <p className="text-xs font-bold text-paper-dim">In the final ranking, Writing and Speaking points count only where you confirmed the band (Stars tab, or your own band on the work).</p>
        {r.final ? (
          <button type="button" className={`${btnSoft} mt-2`} onClick={() => save({ ...r, final: false }, 'The ranking is provisional again.')}>Make it provisional again</button>
        ) : asking ? (
          <span className="mt-2 flex flex-wrap gap-2">
            <button type="button" className={btnMain} onClick={() => { setAsking(false); save({ ...r, final: true }, 'The final ranking is published.') }}>Yes, publish it</button>
            <button type="button" className={btnSoft} onClick={() => setAsking(false)}>Not yet</button>
          </span>
        ) : (
          <button type="button" className={`${btnSoft} mt-2`} onClick={() => setAsking(true)}>Publish the final ranking</button>
        )}
      </div>
      <h3 className="mt-4 text-sm font-extrabold text-paper">Points and IkroCoins</h3>
      <p className="text-xs font-bold text-paper-dim">Reading and Listening give 1 point for every percent. New values count from now on; points already given stay.</p>
      <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {VALUES.map(([k, l]) => (
          <label key={k} className="flex flex-col gap-1 text-xs font-extrabold text-paper-dim">
            {l}
            <input type="number" min="0" max="1000" value={r[k]} onChange={(e) => setR({ ...r, [k]: e.target.value })} className={field} />
          </label>
        ))}
      </div>
      <button type="button" className={`${btnMain} mt-3`} onClick={() => save(r, 'Saved.')}>Save the values</button>
      {msg && <p className="mt-3 text-sm font-bold text-paper">{msg}</p>}
    </section>
  )
}

/* ====================== FLAGS ====================== */

export function FlagsTab({ course, steps }) {
  const info = useCoursePeople(course.id)
  const [rows, setRows] = useState(null)
  const [missing, setMissing] = useState(false)
  const [show, setShow] = useState('waiting') // the work whose points wait comes first (2027-01-02: it was lost among the older hints)
  const [openId, setOpenId] = useState(null)
  const [msg, setMsg] = useState('')
  const load = useCallback(() => {
    supabase
      .from('pcourse_flags')
      .select('id, student_id, step_id, part, reason, other_student, detail, status, holds, created_at')
      .order('created_at', { ascending: false })
      .limit(1000)
      .then(({ data, error }) => {
        setMissing(Boolean(error))
        setRows(data || [])
      })
  }, [])
  useEffect(() => {
    load()
  }, [load])
  if (missing) return <NotInstalled />
  if (!rows || !info) return <p className="text-sm font-semibold text-mist">Loading…</p>
  const name = (id) => info.name[id] || 'a student who left the course'
  const stepOf = Object.fromEntries(steps.map((s) => [s.id, s]))
  const set = async (f, status) => {
    const { error } = await supabase.from('pcourse_flags').update({ status, decided_at: new Date().toISOString() }).eq('id', f.id)
    setMsg(error ? `Could not save: ${error.message}` : '')
    load()
  }
  const inTab = (k) => rows.filter((f) => (k === 'all' ? true : k === 'waiting' ? f.holds && f.status === 'new' : f.status === k))
  const list = inTab(show)
  return (
    <section className={`${card} p-4 sm:p-5`}>
      <h2 className="text-[18px] font-extrabold text-paper">Things to check</h2>
      <p className="mt-1 text-sm font-semibold text-paper-dim">These are hints, not proof. Clear a flag when all is fine, or confirm it when it was cheating.</p>
      <p className="mt-1 text-sm font-semibold text-paper-dim">Since 1 January a Writing or Speaking hint also holds that part’s points until you decide: <b className="text-paper">Clear</b> gives the points, <b className="text-paper">Confirm</b> keeps them away. Older hints hold nothing.</p>
      <div className="mt-3 flex gap-1.5 overflow-x-auto">
        {[['waiting', 'Points wait'], ['new', 'All new'], ['confirmed', 'Confirmed'], ['cleared', 'Cleared'], ['all', 'All']].map(([k, l]) => (
          <button key={k} type="button" aria-pressed={show === k} onClick={() => setShow(k)} className={show === k ? btnMain : btnSoft}>{l} ({inTab(k).length})</button>
        ))}
      </div>
      {msg && <p className="mt-2 text-sm font-bold text-coral">{msg}</p>}
      {!list.length && <p className="mt-3 text-sm font-semibold text-paper-dim">Nothing here.</p>}
      <ul className="mt-3 flex flex-col gap-2">
        {list.map((f) => (
          <li key={f.id} className="rounded-[16px] border border-line p-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="min-w-[220px] flex-1">
                <p className="text-[15px] font-extrabold text-paper">{name(f.student_id)} <span className="rounded-[10px] bg-vocab-tint px-2 py-0.5 text-xs font-extrabold text-vocab">{FLAG_REASON[f.reason] || f.reason}</span>{f.holds && f.status === 'new' && <span className="ml-1.5 rounded-[10px] bg-saffron/25 px-2 py-0.5 text-xs font-extrabold text-paper">Points wait for you</span>}{f.holds && f.status === 'confirmed' && <span className="ml-1.5 rounded-[10px] bg-urgent-tint px-2 py-0.5 text-xs font-extrabold text-coral">No points</span>}</p>
                <p className="text-sm font-semibold text-paper-dim">{stepOf[f.step_id]?.title} · {RESULT_LABEL[f.part] || f.part}. {flagText(f, name(f.other_student))}</p>
              </div>
              <button type="button" className={btnSoft} aria-expanded={openId === f.id} onClick={() => setOpenId(openId === f.id ? null : f.id)}>{openId === f.id ? 'Hide' : 'See the work'}</button>
              {f.status !== 'cleared' && <button type="button" className={btnSoft} onClick={() => set(f, 'cleared')}>Clear</button>}
              {f.status !== 'confirmed' && <button type="button" className={btnSoft} onClick={() => set(f, 'confirmed')}>Confirm</button>}
            </div>
            {openId === f.id && stepOf[f.step_id] && (
              <div className={`mt-3 grid gap-3 ${f.other_student ? 'lg:grid-cols-2' : ''}`}>
                {[f.student_id, f.other_student].filter(Boolean).map((sid) => (
                  <div key={sid} className="min-w-0 rounded-[14px] bg-panel-2 p-3">
                    <p className="mb-2 text-sm font-extrabold text-paper">{name(sid)}</p>
                    <FirstTry studentId={sid} step={stepOf[f.step_id]} part={f.part} />
                  </div>
                ))}
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}

function FirstTry({ studentId, step, part }) {
  const [id, setId] = useState(undefined)
  useEffect(() => {
    supabase.from('pcourse_results').select('id').eq('student_id', studentId).eq('step_id', step.id).eq('part', part).eq('attempt_no', 1).maybeSingle().then(({ data }) => setId(data?.id || null))
  }, [studentId, step.id, part])
  if (id === undefined) return <p className="text-sm font-semibold text-mist">Loading…</p>
  if (!id) return <p className="text-sm font-semibold text-paper-dim">This work was not found.</p>
  return <CourseResult id={id} step={asStep(step)} teacher />
}

/* ====================== STARS AND LETTERS ====================== */

export function StarsTab({ course, steps }) {
  const info = useCoursePeople(course.id)
  const [stars, setStars] = useState(null)
  const [results, setResults] = useState([])
  const [flags, setFlags] = useState([])
  const [missing, setMissing] = useState(false)
  const [group, setGroup] = useState('')
  const [min, setMin] = useState(0)
  const [openId, setOpenId] = useState(null)
  const [work, setWork] = useState(null) // id of the essay or recording that is open
  const [busy, setBusy] = useState('')
  const [msg, setMsg] = useState('')
  const load = useCallback(async () => {
    const s = await supabase.from('pcourse_stars').select('student_id, step_id, overall_band, status, created_at, confirmed_at').order('created_at', { ascending: false }).limit(1000)
    if (s.error) return setMissing(true)
    const ids = [...new Set((s.data || []).map((x) => x.student_id))]
    if (ids.length) {
      const [r, f] = await Promise.all([
        readAll(() => supabase.from('pcourse_results').select('id, student_id, step_id, part, attempt_no, band, score, max_score, own:results->teacher->>band').in('student_id', ids).eq('attempt_no', 1).order('id')),
        supabase.from('pcourse_flags').select('student_id, step_id, status').in('student_id', ids).neq('status', 'cleared'),
      ])
      setResults(r.data || [])
      setFlags(f.data || [])
    }
    setStars(s.data || [])
  }, [])
  useEffect(() => {
    load()
  }, [load])

  const list = useMemo(() => {
    if (!info || !stars) return []
    return info.people
      .map((p) => {
        const mine = stars.filter((s) => s.student_id === p.id)
        return { ...p, stars: mine, confirmed: mine.filter((s) => s.status === 'confirmed').length, last: mine[0]?.created_at }
      })
      .filter((p) => p.stars.length && (!group || p.groups.includes(group)) && p.confirmed >= min)
      .sort((a, b) => b.confirmed - a.confirmed || b.stars.length - a.stars.length || a.name.localeCompare(b.name))
  }, [info, stars, group, min])

  if (missing) return <NotInstalled />
  if (!stars || !info) return <p className="text-sm font-semibold text-mist">Loading…</p>
  const stepOf = Object.fromEntries(steps.map((s) => [s.id, s]))

  // Takes the band the student has now as the teacher's own band, for every piece that has none yet.
  const confirmBands = async (studentId, stepId, waiting) => {
    setBusy(`${studentId}${stepId}`)
    setMsg('')
    for (const r of waiting) {
      const { data } = await supabase.from('pcourse_results').select('results, band').eq('id', r.id).maybeSingle()
      if (!data || data.band == null) continue
      const next = { ...data.results, teacher: { ...(data.results?.teacher || {}), band: Number(data.band), comment: data.results?.teacher?.comment || '', at: new Date().toISOString() } }
      const { error } = await supabase.from('pcourse_results').update({ band: Number(data.band), results: next }).eq('id', r.id)
      if (error) setMsg(`Could not confirm: ${error.message}`)
    }
    setBusy('')
    load()
  }
  const day = (x) => (x ? new Date(x).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Tashkent' }) : '')

  return (
    <>
      <section className={`${card} p-4 sm:p-5`}>
        <h2 className="text-[18px] font-extrabold text-paper">Stars</h2>
        <p className="mt-1 text-sm font-semibold text-paper-dim">
          A lesson gives a star when the average of its four bands is 7.5 or higher on the first try. The star is confirmed when you have confirmed the Writing and Speaking bands and no flag is open. Give gifts for confirmed stars.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <select value={group} onChange={(e) => setGroup(e.target.value)} aria-label="Group" className={field}>
            <option value="">All groups</option>
            {info.groups.map((g) => (
              <option key={g.id} value={g.id}>{groupDisplayName(g.name)}</option>
            ))}
          </select>
          <label className="flex items-center gap-2 text-sm font-extrabold text-paper">
            At least <input type="number" min="0" max="20" value={min} onChange={(e) => setMin(Math.max(0, Number(e.target.value) || 0))} className={`${field} w-20`} /> confirmed
          </label>
          <button type="button" className={btnSoft} disabled={!list.length} onClick={() => downloadCsv('course-stars.csv', [['Student', 'Group', 'Confirmed stars', 'All stars', 'Last star'], ...list.map((p) => [p.name, groupNames(p, info.groups), p.confirmed, p.stars.length, day(p.last)])])}>
            Download for Excel
          </button>
        </div>
        {msg && <p className="mt-2 text-sm font-bold text-coral">{msg}</p>}
        {!list.length && <p className="mt-3 text-sm font-semibold text-paper-dim">No stars here yet.</p>}
        <ul className="mt-3 flex flex-col gap-1.5">
          {list.map((p) => (
            <li key={p.id} className="rounded-[14px] border border-line">
              <button type="button" aria-expanded={openId === p.id} onClick={() => { setOpenId(openId === p.id ? null : p.id); setWork(null) }} className="focus-ring flex w-full flex-wrap items-center gap-3 rounded-[14px] px-3 py-2.5 text-left text-sm hover:bg-panel-2">
                <span className="min-w-[150px] flex-1 font-extrabold text-paper">{p.name} <span className="font-bold text-paper-dim">{groupNames(p, info.groups)}</span></span>
                <span className="flex items-center gap-1 font-extrabold text-paper"><Star className="h-5 w-5 text-saffron" />{p.confirmed} confirmed</span>
                <span className="font-bold text-paper-dim">{p.stars.length} in all · last {day(p.last)}</span>
              </button>
              {openId === p.id && (
                <ul className="flex flex-col gap-2 border-t border-line p-3">
                  {[...p.stars].sort((a, b) => (stepOf[a.step_id]?.position || 0) - (stepOf[b.step_id]?.position || 0)).map((s) => {
                    const bands = byPart(results.filter((r) => r.student_id === p.id && r.step_id === s.step_id))
                    const ai = Object.values(bands).filter((r) => /^(writing|speaking)/.test(r.part))
                    const waiting = ai.filter((r) => r.own == null)
                    const open = flags.filter((f) => f.student_id === p.id && f.step_id === s.step_id).length
                    return (
                      <li key={s.step_id} className="rounded-[12px] bg-panel-2 p-3">
                        <div className="flex flex-wrap items-center gap-2 text-sm">
                          <Star hollow={s.status !== 'confirmed'} className="h-5 w-5 text-saffron" />
                          <span className="min-w-[140px] flex-1 font-extrabold text-paper">{stepOf[s.step_id]?.title} · band {Number(s.overall_band).toFixed(1)}</span>
                          {s.status === 'confirmed' ? (
                            <span className="font-extrabold text-reading">Confirmed</span>
                          ) : waiting.length ? (
                            <button type="button" className={btnMain} disabled={busy === `${p.id}${s.step_id}`} onClick={() => confirmBands(p.id, s.step_id, waiting)}>{busy === `${p.id}${s.step_id}` ? 'Saving…' : 'Confirm these bands'}</button>
                          ) : (
                            <span className="font-extrabold text-coral">{open ? 'Open flag: see the Flags tab' : 'Waiting'}</span>
                          )}
                        </div>
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {ai.map((r) => (
                            <button key={r.id} type="button" aria-pressed={work === r.id} onClick={() => setWork(work === r.id ? null : r.id)} className={`focus-ring h-9 rounded-[12px] px-3 text-xs font-extrabold ${work === r.id ? 'bg-brass text-onbrass' : 'bg-panel text-paper ring-1 ring-inset ring-line'}`}>
                              {RESULT_LABEL[r.part]}: {Number(r.band).toFixed(1)}{r.own != null ? ' ✓' : ''}
                            </button>
                          ))}
                        </div>
                        {ai.some((r) => r.id === work) && <div className="mt-3"><CourseResult key={work} id={work} step={asStep(stepOf[s.step_id])} teacher onChanged={load} /></div>}
                      </li>
                    )
                  })}
                </ul>
              )}
            </li>
          ))}
        </ul>
      </section>
      <Letters />
    </>
  )
}

const LETTERS = [
  ['first_star', 'First star', 'Opens when a student gets their first star.'],
  ['next_star', 'Every next star', 'Opens for each star after the first one.'],
  ['course_finished', 'Course finished', 'Opens when all 20 lessons are finished.'],
]
function Letters() {
  const [rows, setRows] = useState(null)
  const [msg, setMsg] = useState('')
  useEffect(() => {
    supabase.from('pcourse_letters').select('kind, title, body').then(({ data }) => setRows(Object.fromEntries((data || []).map((r) => [r.kind, r]))))
  }, [])
  if (!rows) return null
  const set = (kind, patch) => setRows((r) => ({ ...r, [kind]: { ...r[kind], kind, ...patch } }))
  const save = async (kind) => {
    const r = rows[kind]
    const { error } = await supabase.from('pcourse_letters').update({ title: (r.title || '').trim(), body: (r.body || '').trim(), updated_at: new Date().toISOString() }).eq('kind', kind)
    setMsg(error ? `Could not save: ${error.message}` : 'Saved.')
  }
  return (
    <section className={`${card} p-4 sm:p-5`}>
      <h2 className="text-[18px] font-extrabold text-paper">Your letters</h2>
      <p className="mt-1 text-sm font-semibold text-paper-dim">
        Write them in your own words. The site fills in {'{first_name}'}, {'{band}'} and {'{lesson}'}. A letter with no text is not shown. The band in a letter is the one the student has when they open it.
      </p>
      <div className="mt-3 flex flex-col gap-4">
        {LETTERS.map(([kind, label, when]) => (
          <div key={kind} className="rounded-[16px] bg-panel-2 p-3">
            <p className="text-sm font-extrabold text-paper">{label}</p>
            <p className="text-xs font-bold text-paper-dim">{when}</p>
            <input value={rows[kind]?.title || ''} onChange={(e) => set(kind, { title: e.target.value })} maxLength={120} placeholder="Title" aria-label={`Title: ${label}`} className={`${field} mt-2 w-full bg-panel`} />
            <textarea value={rows[kind]?.body || ''} onChange={(e) => set(kind, { body: e.target.value })} maxLength={4000} rows={5} placeholder="Dear {first_name}, …" aria-label={`Text: ${label}`} className="focus-ring mt-2 w-full rounded-[14px] border border-line bg-panel px-3 py-2 text-sm leading-relaxed text-paper" />
            <button type="button" className={`${btnMain} mt-2`} onClick={() => save(kind)}>Save this letter</button>
          </div>
        ))}
      </div>
      {msg && <p className="mt-3 text-sm font-bold text-paper">{msg}</p>}
    </section>
  )
}
