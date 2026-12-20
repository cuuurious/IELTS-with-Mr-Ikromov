import { useCallback, useEffect, useMemo, useState } from 'react'
import { supabase } from '../../lib/supabaseClient'
import CourseResult from './CourseResult'
import { BandBox } from './CourseResultsBoard'
import { readAll } from '../../lib/pcourseGame'
import { PART_LABEL, RESULT_COLS, RESULT_LABEL, RESULT_ORDER, expectedStep, tashkentDay } from '../../lib/pcourse'
import { BOARD_COLS, colBand, fmtBand, overallBand, roundBand } from '../../lib/resultsBoard'

/*
 * PROGRESS BOARD — Intensive IELTS teacher "Progress" tab (redesign 2026-12-20, same look as the Results board).
 *   Each student is a track of the 20 lessons. The lesson they should be on today has a ring; lessons after it are faint.
 *   Done = solid turquoise, started = half filled (saffron), opened by hand = lock-open outline, missed (before today) = pale red, not started = empty.
 *   Left: name, "7 of 20" and how far behind (2+ behind is red). Default order: most behind first.
 *   Press a lesson to open it under the row: the parts (mark one done by hand), the bands, unlock the lesson.
 *   Also per student: average band over the lessons, last active; a class row with how many finished each lesson.
 *   Press a name for the student's overview: skill averages, band of every lesson, extras, trend.
 */

/** Newest try of each part: { reading: row, ... } */
function latestByPart(rows) {
  const out = {}
  for (const r of rows) if (!out[r.part] || r.attempt_no > out[r.part].attempt_no) out[r.part] = r
  return out
}
const mean = (v) => (v.length ? roundBand(v.reduce((a, c) => a + c, 0) / v.length) : null)
function daysAgo(iso) {
  if (!iso) return null
  const [a, b] = [tashkentDay(new Date()), tashkentDay(iso)].map((d) => Date.parse(`${d}T00:00:00Z`))
  return Math.round((a - b) / 864e5)
}
const agoText = (n) => (n == null ? 'never' : n <= 0 ? 'today' : n === 1 ? 'yesterday' : `${n} days ago`)

const asStep = (s) => ({ step_id: s.id, step_no: s.position, title: s.title, speaking_count: s.speaking_count })
const ROW_LIT = 'bg-[color-mix(in_srgb,var(--color-panel-2)_55%,var(--color-panel))]'
const iconBtn = 'focus-ring grid h-8 w-8 shrink-0 place-items-center rounded-[12px] text-paper-dim hover:bg-panel-2 hover:text-paper'
const SHOW = [
  ['all', 'Everyone'],
  ['behind', 'Behind'],
  ['ok', 'On track'],
]

function Icon({ d, className = 'h-4 w-4' }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d={d} />
    </svg>
  )
}
const I = {
  search: 'M11 19a8 8 0 1 1 0-16 8 8 0 0 1 0 16zM21 21l-4.3-4.3',
  close: 'M18 6L6 18M6 6l12 12',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  open: 'M7 11V7a5 5 0 0 1 9.6-2M5 11h14v10H5z',
}

export default function CourseProgressBoard({ course, steps }) {
  const [rows, setRows] = useState(null)
  const [people, setPeople] = useState([])
  const [unlocks, setUnlocks] = useState([])
  const [results, setResults] = useState([])
  const [extras, setExtras] = useState({}) // student -> { done, all }
  const [sel, setSel] = useState(null) // { student, step }
  const [openId, setOpenId] = useState(null)
  const [note, setNote] = useState('')
  const [q, setQ] = useState('')
  const [show, setShow] = useState('all')

  const load = useCallback(async () => {
    const [e, off] = await Promise.all([
      supabase.from('pcourse_enrolments').select('student_id, enrolled_at, profiles:student_id(full_name)').eq('course_id', course.id),
      supabase.from('pcourse_days_off').select('day'),
    ])
    const daysOff = new Set((off.data || []).map((d) => d.day))
    const ids = (e.data || []).map((r) => r.student_id)
    setPeople((e.data || []).map((r) => ({ id: r.student_id, name: r.profiles?.full_name || 'Student', expected: expectedStep(r.enrolled_at, course.starts_on, daysOff) })))
    if (!ids.length) {
      setRows([])
      setUnlocks([])
      return
    }
    const [p, u, res, x] = await Promise.all([
      readAll(() => supabase.from('pcourse_progress').select('student_id, step_id, parts, started_at, finished_at, updated_at').in('student_id', ids).order('student_id').order('step_id')),
      supabase.from('pcourse_unlocks').select('student_id, step_id').in('student_id', ids),
      readAll(() => supabase.from('pcourse_results').select(RESULT_COLS).in('student_id', ids).order('id')),
      readAll(() => supabase.from('pcourse_extras').select('student_id, submitted_at').in('student_id', ids).order('id')),
    ])
    const count = {}
    ;(x.data || []).forEach((r) => {
      const c = (count[r.student_id] ||= { done: 0, all: 0 })
      c.all += 1
      if (r.submitted_at) c.done += 1
    })
    setExtras(count)
    setResults(res.data || [])
    setRows(p.data || [])
    setUnlocks(u.data || [])
  }, [course.id, course.starts_on])
  useEffect(() => {
    load()
  }, [load])

  const cell = useMemo(() => {
    const m = {}
    ;(rows || []).forEach((r) => {
      m[`${r.student_id}:${r.step_id}`] = r
    })
    return m
  }, [rows])
  const unlocked = useMemo(() => new Set(unlocks.map((u) => `${u.student_id}:${u.step_id}`)), [unlocks])

  const unlock = async (studentId, stepId) => {
    const { error } = await supabase.from('pcourse_unlocks').upsert({ student_id: studentId, step_id: stepId }, { onConflict: 'student_id,step_id' })
    setNote(error ? `Could not unlock: ${error.message}` : 'Unlocked. The student can open it now.')
    load()
  }
  const markPart = async (studentId, stepId, part) => {
    const { error } = await supabase.rpc('pcourse_teacher_mark_part', { p_student: studentId, p_step: stepId, p_part: part })
    setNote(error ? `Could not mark: ${error.message}` : `${PART_LABEL[part] || part} marked as done.`)
    load()
  }

  const total = steps.length
  const list = useMemo(
    () =>
      people.map((p) => {
        const done = steps.filter((s) => cell[`${p.id}:${s.id}`]?.finished_at).length
        const due = Math.min(Math.max(p.expected, 0), total)
        const behind = Math.max(0, Math.min(p.expected - 1, total) - done)
        const mine = results.filter((r) => r.student_id === p.id)
        const lessonParts = {} // step_id -> newest try of each part
        steps.forEach((s) => {
          const rs = mine.filter((r) => r.step_id === s.id)
          if (rs.length) lessonParts[s.id] = latestByPart(rs)
        })
        const lessonBand = Object.fromEntries(Object.entries(lessonParts).map(([k, parts]) => [k, overallBand(parts)]))
        const bands = steps.map((s) => lessonBand[s.id]).filter((b) => b != null)
        const skills = Object.fromEntries(
          ['reading', 'listening', 'writing', 'speaking'].map((sk) => [
            sk,
            mean(Object.values(lessonParts).flatMap((parts) => BOARD_COLS.filter((c) => c.skill === sk).map((c) => colBand({ parts }, c)).filter((b) => b != null))),
          ]),
        )
        const times = [...mine.map((r) => r.submitted_at), ...steps.map((s) => cell[`${p.id}:${s.id}`]?.updated_at)].filter(Boolean).sort()
        const last = times.length ? times[times.length - 1] : null
        return { ...p, done, due, behind, lessonParts, lessonBand, avg: mean(bands), skills, first: bands[0] ?? null, latest: bands[bands.length - 1] ?? null, ago: daysAgo(last) }
      }),
    [people, steps, cell, total, results],
  )

  if (rows === null) return <p className="text-sm font-semibold text-mist">Loading…</p>
  if (!people.length) return <p className="rounded-[20px] border border-line bg-panel p-6 text-sm font-semibold text-paper-dim">Nobody is enrolled yet. Enrol students in the Students tab.</p>

  const day = Math.max(0, ...list.map((p) => p.due))
  const classAvg = mean(list.map((p) => p.avg).filter((b) => b != null))
  const quiet = list.filter((p) => p.ago == null || p.ago >= 3).length
  const behind2 = list.filter((p) => p.behind >= 2).length
  const behind1 = list.filter((p) => p.behind === 1).length
  const onTrack = list.length - behind2 - behind1
  const needle = q.trim().toLowerCase()
  const shown = list
    .filter((p) => (!needle || p.name.toLowerCase().includes(needle)) && (show === 'all' || (show === 'behind' ? p.behind > 0 : p.behind === 0)))
    .sort((a, b) => b.behind - a.behind || a.done - b.done || a.name.localeCompare(b.name))

  let sentence = day ? `Lesson ${day} of ${total} is today's lesson. ` : 'The course has not started yet. '
  sentence += onTrack === list.length ? `All ${list.length} students are on track.` : `${onTrack} of ${list.length} students are on track`
  if (onTrack !== list.length) {
    const parts = []
    if (behind1) parts.push(`${behind1} ${behind1 === 1 ? 'is' : 'are'} one lesson behind`)
    if (behind2) parts.push(`${behind2} ${behind2 === 1 ? 'is' : 'are'} two or more behind`)
    sentence += `, ${parts.join(' and ')}.`
  }

  return (
    <section className="overflow-hidden rounded-[20px] border border-line bg-panel">
      <header className="px-5 pt-6 pb-5 sm:px-8">
        <h2 className="font-brand text-[24px] leading-tight font-semibold text-paper sm:text-[30px]">
          <span className="text-mist">Progress,</span> {day ? `day ${day} of ${total}` : 'not started'}
        </h2>
        <p className="mt-2 max-w-[70ch] text-[15px] leading-relaxed font-semibold text-paper-dim">{sentence}</p>
        {/* the course line: how far the class is through the 20 lessons */}
        <div className="mt-5 flex gap-[3px]" aria-hidden="true">
          {steps.map((s) => (
            <span key={s.id} className={`h-2 flex-1 rounded-full ${s.position < day ? 'bg-turquoise' : s.position === day ? 'bg-saffron' : 'bg-panel-2'}`} />
          ))}
        </div>
      </header>

      <div className="flex flex-wrap items-end gap-x-4 gap-y-2 border-b border-line px-5 sm:px-8">
        <div className="-mb-px flex gap-5" role="group" aria-label="Show students">
          {SHOW.map(([k, l]) => (
            <button key={k} type="button" aria-pressed={show === k} onClick={() => setShow(k)} className={`focus-ring relative shrink-0 pt-1 pb-3 text-[14px] font-bold transition-colors ${show === k ? 'text-paper' : 'text-mist hover:text-paper'}`}>
              {l}
              {k === 'behind' && behind1 + behind2 > 0 && <span className="ml-1 text-coral">{behind1 + behind2}</span>}
              {show === k && <span className="absolute inset-x-0 bottom-0 h-[3px] rounded-t-full bg-paper" />}
            </button>
          ))}
        </div>
        <label className="relative mb-2 w-full sm:ml-auto sm:w-auto">
          <span className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-mist">
            <Icon d={I.search} />
          </span>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find a student" aria-label="Find a student" className="focus-ring h-9 w-full rounded-[12px] border border-line bg-transparent pr-2.5 pl-8 text-sm font-semibold text-paper placeholder:text-mist sm:w-48 sm:border-transparent sm:hover:border-line sm:focus:border-line" />
        </label>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[820px] border-collapse text-sm">
          <thead>
            <tr className="text-[12px] font-bold text-mist">
              <th className="sticky left-0 z-10 bg-panel pt-4 pr-3 pb-2 pl-5 text-left text-[13px] sm:pl-8">Student</th>
              {steps.map((s) => (
                <th key={s.id} title={s.title} className={`w-8 px-0 pt-4 pb-2 text-center tabular-nums ${s.position === day ? 'text-paper' : ''}`}>
                  {s.position}
                </th>
              ))}
              <th className="border-l border-line px-3 pt-4 pb-2 text-center text-[13px]" title="Average overall band over the lessons handed in">Average</th>
              <th className="px-2 pt-4 pb-2 text-left text-[13px] whitespace-nowrap">Last active</th>
              <th className="pr-5 sm:pr-8" />
            </tr>
          </thead>
          <tbody>
            {shown.map((p) => {
              const isOpen = sel?.student === p.id
              return (
                <Row
                  key={p.id}
                  p={p}
                  steps={steps}
                  total={total}
                  cell={cell}
                  unlocked={unlocked}
                  extras={extras[p.id]}
                  isOpen={isOpen}
                  selStep={isOpen ? sel.step : null}
                  onName={() => {
                    setSel(isOpen && !sel.step ? null : { student: p.id, step: null })
                    setOpenId(null)
                    setNote('')
                  }}
                  onPick={(stepId) => {
                    setSel(isOpen && sel.step === stepId ? null : { student: p.id, step: stepId })
                    setOpenId(null)
                    setNote('')
                  }}
                  detail={
                    isOpen &&
                    (!sel.step ? (
                      <Overview p={p} steps={steps} total={total} extras={extras[p.id]} onPick={(stepId) => setSel({ student: p.id, step: stepId })} onClose={() => setSel(null)} />
                    ) : (
                      <Detail
                        p={p}
                        step={steps.find((s) => s.id === sel.step)}
                        row={cell[`${p.id}:${sel.step}`]}
                        isUnlocked={unlocked.has(`${p.id}:${sel.step}`)}
                        results={p.lessonParts[sel.step] || {}}
                        openId={openId}
                        setOpenId={setOpenId}
                        onMark={(part) => markPart(p.id, sel.step, part)}
                        onUnlock={() => unlock(p.id, sel.step)}
                        onClose={() => setSel(null)}
                        onChanged={load}
                        note={note}
                      />
                    ))
                  }
                />
              )
            })}
            {!shown.length && (
              <tr>
                <td colSpan={total + 4} className="px-8 py-8 text-center text-sm font-semibold text-paper-dim">
                  No student matches.{' '}
                  <button type="button" className="font-extrabold text-brass hover:underline" onClick={() => { setQ(''); setShow('all') }}>Show everyone</button>
                </td>
              </tr>
            )}
          </tbody>
          <tfoot>
            <tr className="border-t-2 border-line text-[12px] font-bold text-mist">
              <td className="sticky left-0 z-10 bg-panel py-3 pr-4 pl-5 sm:pl-8">
                <div className="text-[13px] font-extrabold text-paper">Whole class</div>
                <div className="font-semibold">finished each lesson</div>
              </td>
              {steps.map((s) => {
                const n = list.filter((p) => cell[`${p.id}:${s.id}`]?.finished_at).length
                return (
                  <td key={s.id} className={`px-0 py-3 text-center tabular-nums ${s.position > day ? 'opacity-40' : ''}`} title={`${s.title}: ${n} of ${list.length} finished`}>
                    {n || '–'}
                  </td>
                )
              })}
              <td className="border-l border-line px-3 py-3 text-center">{classAvg != null ? <BandBox band={classAvg} /> : '–'}</td>
              <td className="px-2 py-3 font-semibold whitespace-nowrap">{quiet ? <span className="text-coral">{quiet} quiet 3+ days</span> : 'everyone active'}</td>
              <td />
            </tr>
          </tfoot>
        </table>
      </div>

      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-line px-5 py-4 text-[13px] font-semibold text-mist sm:px-8">
        <span className="inline-flex items-center gap-2"><Dot state="done" />Done</span>
        <span className="inline-flex items-center gap-2"><Dot state="started" />Started</span>
        <span className="inline-flex items-center gap-2"><Dot state="open" />Opened by you</span>
        <span className="inline-flex items-center gap-2"><Dot state="late" />Missed</span>
        <span className="inline-flex items-center gap-2"><Dot state="todo" />Not started</span>
        <span className="inline-flex items-center gap-2"><Dot state="todo" today />Today&apos;s lesson</span>
      </div>
    </section>
  )
}

/** One lesson square. */
function Dot({ state, today, future, active }) {
  const base = 'relative inline-grid h-6 w-6 place-items-center overflow-hidden rounded-[7px] transition'
  const look = {
    done: 'bg-turquoise text-white',
    started: 'bg-panel-2 ring-1 ring-inset ring-saffron',
    open: 'bg-panel text-brass ring-1 ring-inset ring-brass',
    todo: 'bg-panel-2',
    late: 'bg-urgent-tint ring-1 ring-inset ring-urgent/30',
  }[state]
  return (
    <span className={`${base} ${look} ${future ? 'opacity-35' : ''} ${today ? 'outline-2 outline-offset-2 outline-saffron' : ''} ${active ? 'scale-110 outline-2 outline-offset-2 outline-paper' : ''}`}>
      {state === 'done' && <Icon d={I.check} className="h-3.5 w-3.5" />}
      {state === 'started' && <span className="absolute inset-0 bg-saffron [clip-path:polygon(0_100%,100%_0,100%_100%)]" />}
      {state === 'open' && <Icon d={I.open} className="h-3 w-3" />}
    </span>
  )
}

function Row({ p, steps, total, cell, unlocked, extras, isOpen, selStep, onPick, onName, detail }) {
  const lit = isOpen
  return (
    <>
      <tr className={`group border-t border-line/70 ${lit ? ROW_LIT : 'hover:bg-[color-mix(in_srgb,var(--color-panel-2)_35%,var(--color-panel))]'}`}>
        <td className={`sticky left-0 z-10 py-2.5 pr-4 pl-5 sm:pl-8 ${lit ? ROW_LIT : 'bg-panel group-hover:bg-[color-mix(in_srgb,var(--color-panel-2)_35%,var(--color-panel))]'}`}>
          <button type="button" onClick={onName} aria-expanded={isOpen && !selStep} title="Open this student's overview" className="focus-ring block max-w-[130px] truncate rounded-[6px] text-left text-[15px] font-bold text-paper hover:underline sm:max-w-[230px]">
            {p.name}
          </button>
          <div className="flex items-center gap-2 text-[12px] font-semibold whitespace-nowrap text-mist">
            <span className="tabular-nums">{p.done} of {total}</span>
            {p.behind > 0 ? <span className={`font-extrabold ${p.behind >= 2 ? 'text-coral' : 'text-paper-dim'}`}>{p.behind} behind</span> : <span>on track</span>}
            {extras && <span>extras {extras.done}/{extras.all}</span>}
          </div>
        </td>
        {steps.map((s) => {
          const k = `${p.id}:${s.id}`
          const r = cell[k]
          const state = r?.finished_at ? 'done' : r ? 'started' : unlocked.has(k) ? 'open' : s.position < p.due ? 'late' : 'todo'
          const label = { done: 'done', started: 'started', open: 'opened by you', late: 'missed', todo: 'not started' }[state]
          return (
            <td key={s.id} className="px-0 py-1 text-center">
              <button type="button" onClick={() => onPick(s.id)} title={`${p.name}, ${s.title}: ${label}${p.lessonBand[s.id] != null ? `, band ${fmtBand(p.lessonBand[s.id])}` : ''}`} aria-label={`${s.title}: ${label}. Open`} aria-expanded={selStep === s.id} className="focus-ring rounded-[8px] p-0.5">
                <Dot state={state} today={s.position === p.due} future={s.position > p.due && state === 'todo'} active={selStep === s.id} />
              </button>
            </td>
          )
        })}
        <td className="border-l border-line px-3 py-1.5 text-center">{p.avg != null ? <BandBox band={p.avg} /> : <span className="text-mist">–</span>}</td>
        <td className={`px-2 py-2 text-[13px] font-semibold whitespace-nowrap ${p.ago == null || p.ago >= 3 ? 'font-extrabold text-coral' : 'text-paper-dim'}`}>{agoText(p.ago)}</td>
        <td className="pr-5 sm:pr-8" />
      </tr>
      {detail && (
        <tr className={ROW_LIT}>
          <td colSpan={total + 4} className="px-3 pt-1 pb-4 sm:px-8">
            {detail}
          </td>
        </tr>
      )}
    </>
  )
}

function Detail({ p, step, row, isUnlocked, results, openId, setOpenId, onMark, onUnlock, onClose, onChanged, note }) {
  if (!step) return null
  const parts = step.required_parts || []
  const doneParts = row?.parts || []
  const got = RESULT_ORDER.filter((part) => results[part])
  return (
    <div className="rounded-[16px] border border-line bg-panel">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-line px-4 py-2.5">
        <span className="font-extrabold text-paper">{p.name}</span>
        <span className="text-[13px] font-semibold text-mist">
          {step.title}
          {row?.finished_at ? ', done' : row ? ', started' : isUnlocked ? ', opened by you' : ', not started'}
        </span>
        <button type="button" onClick={onClose} className={`${iconBtn} ml-auto`} aria-label="Close">
          <Icon d={I.close} />
        </button>
      </div>
      <div className="flex flex-col gap-4 p-4">
        {parts.length > 0 && (
          <ul className="flex flex-wrap gap-x-5 gap-y-2">
            {parts.map((part) => {
              const ok = doneParts.includes(part)
              return (
                <li key={part} className="flex items-center gap-2 text-[14px] font-bold text-paper">
                  <span className={`grid h-5 w-5 place-items-center rounded-[6px] ${ok ? 'bg-turquoise text-white' : 'ring-1 ring-inset ring-line'}`}>{ok && <Icon d={I.check} className="h-3 w-3" />}</span>
                  <span className={ok ? '' : 'text-paper-dim'}>{PART_LABEL[part] || part}</span>
                  {!ok && (
                    <button type="button" className="focus-ring text-[13px] font-bold text-brass hover:underline" onClick={() => onMark(part)}>
                      Mark done
                    </button>
                  )}
                </li>
              )
            })}
          </ul>
        )}
        {got.length > 0 && (
          <div className="flex flex-wrap gap-3">
            {got.map((part) => {
              const r = results[part]
              const on = openId === r.id
              return (
                <button key={part} type="button" aria-pressed={on} onClick={() => setOpenId(on ? null : r.id)} className={`focus-ring flex items-center gap-2.5 rounded-[12px] p-1 pr-3 text-left ${on ? 'ring-2 ring-paper' : 'hover:ring-1 hover:ring-line'}`}>
                  <BandBox band={r.band != null ? Number(r.band) : null} />
                  <span className="leading-tight">
                    <span className="block text-[13px] font-bold text-paper">{RESULT_LABEL[part]}</span>
                    <span className="block text-[12px] font-semibold text-mist">{r.score != null ? `${r.score}/${r.max_score}` : 'band'}{r.attempt_no > 1 ? `, try ${r.attempt_no}` : ''}</span>
                  </span>
                </button>
              )
            })}
          </div>
        )}
        {openId && <CourseResult key={openId} id={openId} step={asStep(step)} teacher onChanged={onChanged} />}
        <div className="flex flex-wrap items-center gap-3">
          {!row && !isUnlocked && (
            <button type="button" onClick={onUnlock} className="focus-ring h-9 rounded-[12px] px-3.5 text-[13px] font-extrabold text-paper ring-1 ring-inset ring-line hover:bg-panel-2">
              Unlock this lesson for {p.name.split(' ')[0]}
            </button>
          )}
          {note && <p className="text-[13px] font-bold text-paper-dim">{note}</p>}
        </div>
      </div>
    </div>
  )
}

function Overview({ p, steps, total, extras, onPick, onClose }) {
  const SK = [
    ['reading', 'Reading', 'text-reading'],
    ['listening', 'Listening', 'text-listening'],
    ['writing', 'Writing', 'text-writing'],
    ['speaking', 'Speaking', 'text-speaking'],
  ]
  const handed = steps.filter((s) => p.lessonBand[s.id] != null)
  const change = p.first != null && p.latest != null && handed.length > 1 ? p.latest - p.first : null
  const weakest = SK.filter(([k]) => p.skills[k] != null).sort((a, b) => p.skills[a[0]] - p.skills[b[0]])[0]
  let facts = `Finished ${p.done} of ${total} lessons${p.behind ? `, ${p.behind} behind` : ', on track'}. Last active ${agoText(p.ago)}.`
  if (p.avg != null) facts += ` Average band ${fmtBand(p.avg)}`
  if (change) facts += `, ${change > 0 ? 'up' : 'down'} ${fmtBand(Math.abs(change))} since the first lesson`
  if (p.avg != null) facts += '.'
  if (weakest && handed.length) facts += ` Weakest skill: ${weakest[1]}.`
  if (extras) facts += ` Extras: ${extras.done} of ${extras.all} handed in.`
  return (
    <div className="rounded-[16px] border border-line bg-panel">
      <div className="flex items-center gap-3 border-b border-line px-4 py-2.5">
        <span className="font-extrabold text-paper">{p.name}</span>
        <span className="text-[13px] font-semibold text-mist">overview</span>
        <button type="button" onClick={onClose} className={`${iconBtn} ml-auto`} aria-label="Close">
          <Icon d={I.close} />
        </button>
      </div>
      <div className="flex flex-col gap-5 p-4">
        <p className="max-w-[75ch] text-[14px] leading-relaxed font-semibold text-paper-dim">{facts}</p>
        <div className="flex flex-wrap gap-x-6 gap-y-3">
          {SK.map(([k, label, color]) => (
            <div key={k} className="flex items-center gap-2.5">
              <BandBox band={p.skills[k]} />
              <span className={`text-[13px] font-bold ${color}`}>{label}</span>
            </div>
          ))}
        </div>
        <div>
          <p className="mb-2 text-[13px] font-bold text-paper">Band in each lesson</p>
          {handed.length ? (
            <div className="flex flex-wrap gap-2">
              {handed.map((s) => (
                <button key={s.id} type="button" onClick={() => onPick(s.id)} title={`${s.title}: band ${fmtBand(p.lessonBand[s.id])}. Open`} className="focus-ring flex flex-col items-center gap-1 rounded-[12px] p-1 hover:ring-1 hover:ring-line">
                  <BandBox band={p.lessonBand[s.id]} />
                  <span className="text-[11px] font-semibold text-mist">Lesson {s.position}</span>
                </button>
              ))}
            </div>
          ) : (
            <p className="text-[13px] font-semibold text-mist">No bands yet.</p>
          )}
        </div>
      </div>
    </div>
  )
}
