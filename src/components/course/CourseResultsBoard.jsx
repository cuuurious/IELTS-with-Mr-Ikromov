import { useCallback, useEffect, useMemo, useState } from 'react'
import { supabase } from '../../lib/supabaseClient'
import CourseResult from './CourseResult'
import { downloadCsv } from '../../lib/pcourseGame'
import { RESULT_COLS, RESULT_LABEL, tashkentDay } from '../../lib/pcourse'
import { BOARD_COLS, bandTone, buildBoard, cellNeed, colBand, fmtBand, lessonText, shiftDay, sortStudents, summarise } from '../../lib/resultsBoard'

/*
 * RESULTS BOARD — Intensive IELTS teacher "Results" tab (redesign 2026-12-19).
 *   Top: the day as the headline, one sentence of what matters, and the one main button (saffron): mark what is waiting.
 *   The band ruler: the IELTS scale 4–9 with every student placed on it by today's overall band,
 *     so the spread of the class is visible at a glance. Hover a student to find their row; press to open it.
 *   The register: one row per student, band boxes for R, L, W1, W2, S like a Test Report Form, overall as a filled box.
 *     Colours: green 7+, amber 5.5–6.5, red under 5.5. Raw score small under the box.
 *     A box with a folded saffron corner is the AI's band, still waiting for the teacher's.
 *   Press a box to open the answers / essay / recordings under the row and give your own band.
 */

const TINT = {
  good: 'bg-group2-tint text-group2',
  mid: 'bg-vocab-tint text-vocab',
  low: 'bg-urgent-tint text-urgent',
  none: 'bg-panel-2 text-mist',
}
// overall: an outlined box, like the overall box printed on the report form
const OUTLINE = {
  good: 'bg-panel text-group2 ring-2 ring-inset ring-group2',
  mid: 'bg-panel text-vocab ring-2 ring-inset ring-vocab',
  low: 'bg-panel text-urgent ring-2 ring-inset ring-urgent',
  none: 'bg-panel text-mist ring-2 ring-inset ring-line',
}
const SKILL_TEXT = { reading: 'text-reading', listening: 'text-listening', writing: 'text-writing', speaking: 'text-speaking' }
const SKILL_LINE = { all: 'bg-paper', reading: 'bg-reading', listening: 'bg-listening', writing: 'bg-writing', speaking: 'bg-speaking' }
const SHOW = [
  ['all', 'Everything'],
  ['reading', 'Reading'],
  ['listening', 'Listening'],
  ['writing', 'Writing'],
  ['speaking', 'Speaking'],
]
const asStep = (s) => ({ step_id: s.id, step_no: s.position, title: s.title, speaking_count: s.speaking_count })
const iconBtn = 'focus-ring grid h-9 w-9 shrink-0 place-items-center rounded-[12px] text-paper-dim hover:bg-panel-2 hover:text-paper disabled:opacity-30 disabled:hover:bg-transparent'
// solid mixes (not see-through) so the pinned name cell is exactly the colour of the rest of the row
const ROW_LIT = 'bg-[color-mix(in_srgb,var(--color-panel-2)_55%,var(--color-panel))]'

function Icon({ d, className = 'h-4 w-4' }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d={d} />
    </svg>
  )
}
const I = {
  left: 'M15 18l-6-6 6-6',
  right: 'M9 18l6-6-6-6',
  search: 'M11 19a8 8 0 1 1 0-16 8 8 0 0 1 0 16zM21 21l-4.3-4.3',
  download: 'M12 3v12M7 10l5 5 5-5M5 21h14',
  up: 'M6 15l6-6 6 6',
  down: 'M6 9l6 6 6-6',
  close: 'M18 6L6 18M6 6l12 12',
  pen: 'M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z',
}

const initials = (name) => {
  const w = String(name || '?').trim().split(/\s+/)
  return (w[0][0] + (w[1]?.[0] || '')).toUpperCase()
}

/** Band box, like a box on the Test Report Form. */
export function BandBox({ band, filled, unmarked, big }) {
  const tone = bandTone(band)
  return (
    <span
      className={`relative inline-grid place-items-center overflow-hidden rounded-[10px] font-brand font-semibold tabular-nums ${big ? 'h-11 w-16 text-[18px]' : 'h-9 w-14 text-[15px]'} ${filled ? OUTLINE[tone] : TINT[tone]}`}
    >
      {band != null ? fmtBand(band) : '–'}
      {unmarked && <span className="absolute top-0 right-0 h-3.5 w-3.5 bg-saffron [clip-path:polygon(0_0,100%_0,100%_100%)]" aria-hidden="true" />}
    </span>
  )
}

export default function CourseResultsBoard({ course, steps }) {
  const today = tashkentDay(new Date())
  const [day, setDay] = useState(today)
  const [rows, setRows] = useState(null)
  const [enrolled, setEnrolled] = useState([])
  const [q, setQ] = useState('')
  const [show, setShow] = useState('all')
  const [onlyNeed, setOnlyNeed] = useState(false)
  const [sort, setSort] = useState({ key: 'attention', dir: 1 })
  const [open, setOpen] = useState(null) // { student, part }
  const [hover, setHover] = useState(null)

  const courseId = course?.id
  const load = useCallback(async () => {
    const from = new Date(`${day}T00:00:00+05:00`)
    const [res, enr] = await Promise.all([
      supabase
        .from('pcourse_results')
        .select(`${RESULT_COLS}, ai:results->ai->>status, tband:results->teacher->>band, profiles:student_id(full_name)`)
        .gte('submitted_at', from.toISOString())
        .lt('submitted_at', new Date(from.getTime() + 864e5).toISOString())
        .order('submitted_at', { ascending: false })
        .limit(2000),
      courseId ? supabase.from('pcourse_enrolments').select('student_id, enrolled_at, profiles:student_id(full_name)').eq('course_id', courseId) : Promise.resolve({ data: [] }),
    ])
    setRows(res.error ? [] : res.data || [])
    // only students who were already in the course by the end of that day can be "not handed in yet"
    const dayEnd = new Date(from.getTime() + 864e5).toISOString()
    setEnrolled((enr.data || []).filter((e) => !e.enrolled_at || e.enrolled_at < dayEnd))
  }, [day, courseId])
  useEffect(() => {
    setRows(null)
    setOpen(null)
    load()
  }, [load])

  const stepOf = useMemo(() => Object.fromEntries(steps.map((s) => [s.id, s])), [steps])
  const dayOff = new Date(`${day}T12:00:00Z`).getUTCDay() === 0
  const board = useMemo(() => buildBoard(rows || [], dayOff ? [] : enrolled, stepOf), [rows, enrolled, stepOf, dayOff])
  const sum = useMemo(() => summarise(board.students, board.missing), [board])
  const cols = BOARD_COLS.filter((c) => show === 'all' || c.skill === show)
  const needle = q.trim().toLowerCase()
  const shown = sortStudents(
    board.students.filter((s) => (!needle || s.name.toLowerCase().includes(needle)) && (!onlyNeed || s.needYou > 0) && (show === 'all' || cols.some((c) => c.parts.some((p) => s.parts[p])))),
    sort,
  )
  const missingShown = board.missing.filter((s) => !needle || s.name.toLowerCase().includes(needle))
  const sortBy = (key) => setSort((s) => (s.key === key ? { key, dir: -s.dir } : { key, dir: 1 }))

  const openStudent = (s) => {
    const all = BOARD_COLS.flatMap((c) => c.parts)
    const part = all.find((p) => cellNeed(s.parts[p]) === 'you') || all.find((p) => s.parts[p])
    setOnlyNeed(false)
    setQ('')
    setShow('all')
    setOpen({ student: s.id, part })
    requestAnimationFrame(() => document.getElementById(`board-row-${s.id}`)?.scrollIntoView({ block: 'center', behavior: 'smooth' }))
  }

  const csv = () => {
    const head = ['Student', 'Lesson', ...BOARD_COLS.flatMap((c) => (c.skill === 'reading' || c.skill === 'listening' ? [`${c.label} score`, `${c.label} band`] : [`${c.label} band`])), 'Overall', 'Needs your band']
    const body = sortStudents(board.students, { key: 'name', dir: 1 }).map((s) => [
      s.name,
      lessonText(s.lessons),
      ...BOARD_COLS.flatMap((c) => {
        const r = s.parts[c.parts[0]]
        const band = fmtBand(colBand(s, c))
        return c.skill === 'reading' || c.skill === 'listening' ? [r?.score != null ? `${r.score}/${r.max_score}` : '', band] : [band]
      }),
      fmtBand(s.overall),
      s.needYou ? 'yes' : '',
    ])
    const miss = board.missing.map((m) => [m.name, 'nothing handed in'])
    downloadCsv(`course-results-${day}.csv`, [head, ...body, ...miss])
  }

  const fullCols = cols.length + 3
  const [y, m, d] = day.split('-').map(Number)
  const date = new Date(Date.UTC(y, m - 1, d))
  const weekday = date.toLocaleDateString('en-GB', { weekday: 'long', timeZone: 'UTC' })
  const dayMonth = date.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' })

  let sentence = ''
  if (rows !== null) {
    if (dayOff && !board.students.length) sentence = 'Sunday is a day off, so nobody had to hand anything in.'
    else if (!board.students.length) sentence = 'Nothing has been handed in on this day yet.'
    else {
      sentence = sum.total > sum.handedIn ? `${sum.handedIn} of ${sum.total} students handed in` : `All ${sum.handedIn} students handed in`
      sentence += sum.average != null ? ` and the class averaged ${fmtBand(sum.average)}.` : '.'
      if (sum.needYou) sentence += ` ${sum.needYou} Writing and Speaking ${sum.needYou === 1 ? 'piece still needs' : 'pieces still need'} your band.`
      else sentence += ' Everything is marked.'
    }
  }

  return (
    <section className="overflow-hidden rounded-[20px] border border-line bg-panel">
      {/* ---------- the day ---------- */}
      <header className="flex flex-wrap items-start justify-between gap-x-6 gap-y-4 px-5 pt-6 sm:px-8">
        <div className="max-w-[62ch] min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <h2 className="font-brand text-[24px] leading-tight font-semibold text-paper sm:text-[30px]">
              <span className="text-mist">{day === today ? 'Today' : weekday},</span> {dayMonth}
            </h2>
            <div className="flex items-center">
              <button type="button" className={iconBtn} onClick={() => setDay(shiftDay(day, -1))} aria-label="Day before" title="Day before">
                <Icon d={I.left} />
              </button>
              <button type="button" className={iconBtn} onClick={() => setDay(shiftDay(day, 1))} disabled={day >= today} aria-label="Next day" title="Next day">
                <Icon d={I.right} />
              </button>
              <label className="relative ml-1 cursor-pointer text-[13px] font-bold text-brass hover:underline">
                Pick a day
                <input type="date" value={day} max={today} onChange={(e) => e.target.value && setDay(e.target.value)} aria-label="Pick a day" className="absolute inset-0 cursor-pointer opacity-0" />
              </label>
              {day !== today && (
                <button type="button" onClick={() => setDay(today)} className="focus-ring ml-3 text-[13px] font-bold text-brass hover:underline">Back to today</button>
              )}
            </div>
          </div>
          <p className="mt-2 text-[15px] leading-relaxed font-semibold text-paper-dim">{sentence}</p>
        </div>
        {(sum.needYou > 0 || onlyNeed) && (
          <button
            type="button"
            onClick={() => {
              setOnlyNeed((v) => !v)
              setSort({ key: 'attention', dir: 1 })
            }}
            aria-pressed={onlyNeed}
            className="focus-ring inline-flex h-11 shrink-0 items-center gap-2 rounded-[14px] bg-saffron px-5 text-[15px] font-extrabold text-onsaffron hover:brightness-105"
          >
            <Icon d={I.pen} />
            {onlyNeed ? 'Show everyone' : `Mark ${sum.needYou} ${sum.needYou === 1 ? 'piece' : 'pieces'}`}
          </button>
        )}
      </header>

      {rows === null && <p className="px-8 py-10 text-sm font-semibold text-mist">Loading…</p>}

      {rows !== null && board.students.length > 0 && <BandRuler students={board.students} average={sum.average} hover={hover} setHover={setHover} onPick={openStudent} />}

      {rows !== null && (board.students.length > 0 || board.missing.length > 0) && (
        <>
          {/* ---------- filters ---------- */}
          <div className="flex flex-wrap items-end gap-x-4 gap-y-2 border-b border-line px-5 sm:px-8">
            <div className="-mb-px flex max-w-full gap-5 overflow-x-auto" role="group" aria-label="Show parts">
              {SHOW.map(([k, l]) => (
                <button
                  key={k}
                  type="button"
                  aria-pressed={show === k}
                  onClick={() => setShow(k)}
                  className={`focus-ring relative shrink-0 pt-1 pb-3 text-[14px] font-bold transition-colors ${show === k ? 'text-paper' : 'text-mist hover:text-paper'}`}
                >
                  {l}
                  {show === k && <span className={`absolute inset-x-0 bottom-0 h-[3px] rounded-t-full ${SKILL_LINE[k]}`} />}
                </button>
              ))}
            </div>
            <div className="mb-2 flex w-full items-center gap-1 sm:ml-auto sm:w-auto">
              <label className="relative flex-1 sm:flex-none">
                <span className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-mist">
                  <Icon d={I.search} />
                </span>
                <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find a student" aria-label="Find a student" className="focus-ring h-9 w-full rounded-[12px] border border-line bg-transparent pr-2.5 pl-8 text-sm font-semibold text-paper placeholder:text-mist sm:w-48 sm:border-transparent sm:hover:border-line sm:focus:border-line" />
              </label>
              <button type="button" className={iconBtn} onClick={csv} aria-label="Download for Excel" title="Download for Excel">
                <Icon d={I.download} />
              </button>
            </div>
          </div>

          {/* ---------- the register ---------- */}
          {board.students.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[660px] border-collapse text-sm">
                <thead>
                  <tr className="text-[13px] font-bold whitespace-nowrap text-mist">
                    <th className="sticky left-0 z-10 bg-panel pt-4 pr-2 pb-2 pl-5 text-left sm:pl-8">
                      <SortHead label="Student" k="name" sort={sort} onSort={sortBy} align="left" />
                    </th>
                    {cols.map((c) => (
                      <th key={c.key} className="px-1 pt-4 pb-2 text-center">
                        <SortHead label={c.label} k={c.key} sort={sort} onSort={sortBy} className={SKILL_TEXT[c.skill]} />
                      </th>
                    ))}
                    <th className="px-2 pt-4 pb-2 text-center" title="Average of the skills handed in today, rounded to the nearest half band. Writing Task 2 counts double.">
                      <SortHead label="Overall" k="overall" sort={sort} onSort={sortBy} className="text-paper" />
                    </th>
                    <th className="w-0 pr-5 sm:pr-8" />
                  </tr>
                </thead>
                <tbody>
                  {shown.map((s) => {
                    const isOpen = open?.student === s.id
                    return (
                      <StudentRow
                        key={s.id}
                        s={s}
                        cols={cols}
                        lit={isOpen || hover === s.id}
                        isOpen={isOpen}
                        openPart={isOpen ? open.part : null}
                        onOpen={(part) => setOpen(isOpen && open.part === part ? null : { student: s.id, part })}
                        onHover={setHover}
                        fullCols={fullCols}
                        stepOf={stepOf}
                        onClose={() => setOpen(null)}
                        onChanged={load}
                        setPart={(part) => setOpen({ student: s.id, part })}
                      />
                    )
                  })}
                  {!shown.length && (
                    <tr>
                      <td colSpan={fullCols} className="px-8 py-8 text-center text-sm font-semibold text-paper-dim">
                        No student matches.{' '}
                        <button type="button" className="font-extrabold text-brass hover:underline" onClick={() => { setQ(''); setOnlyNeed(false); setShow('all') }}>Show everyone</button>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}

          {/* ---------- footnote ---------- */}
          <div className="flex flex-col gap-2 border-t border-line px-5 py-4 text-[13px] leading-relaxed font-semibold text-paper-dim sm:px-8">
            {missingShown.length > 0 && !onlyNeed && (
              <p>
                <span className="font-extrabold text-paper">Not handed in yet:</span> {missingShown.map((x) => x.name).join(', ')}.
              </p>
            )}
            {board.students.length > 0 && (
              <p className="text-mist">
                <span className="relative mr-1.5 inline-block h-3.5 w-5 overflow-hidden rounded-[4px] bg-panel-2 align-[-2px]">
                  <span className="absolute top-0 right-0 h-2 w-2 bg-saffron [clip-path:polygon(0_0,100%_0,100%_100%)]" />
                </span>
                A folded corner means the band is the AI&apos;s and is waiting for yours.
                {sum.aiPending > 0 && ` The AI is still checking ${sum.aiPending}.`}
              </p>
            )}
          </div>
        </>
      )}
    </section>
  )
}

/* ---------------- the band ruler ---------------- */

const DISC = 30 // px, disc + gap
const PER_STACK = 5

function BandRuler({ students, average, hover, setHover, onPick }) {
  const placed = students.filter((s) => s.overall != null)
  // the scale covers today's spread (at least 5 to 8), so the class is not squeezed into one corner
  const bands = placed.map((s) => s.overall)
  const R_MIN = Math.max(3, Math.min(5, Math.floor(Math.min(...bands, 9))))
  const R_MAX = Math.min(9, Math.max(8, Math.ceil(Math.max(...bands, 0))))
  const groups = new Map()
  for (const s of [...placed].sort((a, b) => a.name.localeCompare(b.name))) {
    const b = Math.min(R_MAX, Math.max(R_MIN, s.overall))
    if (!groups.has(b)) groups.set(b, [])
    groups.get(b).push(s)
  }
  const tallest = Math.max(1, ...[...groups.values()].map((g) => Math.min(g.length, PER_STACK)))
  const height = tallest * DISC + 30
  const pos = (b) => ((Math.min(R_MAX, Math.max(R_MIN, b)) - R_MIN) / (R_MAX - R_MIN)) * 100
  const ticks = []
  for (let b = R_MIN; b <= R_MAX; b += 0.5) ticks.push(b)

  return (
    <div className="px-5 pt-5 pb-7 sm:px-8" role="group" aria-label="Where every student sits on the band scale today">
      <div className="relative mx-3" style={{ height }}>
        {average != null && (
          <div className="absolute top-0 bottom-0 w-0 border-l-2 border-dashed border-paper/25" style={{ left: `${pos(average)}%` }}>
            <span className="absolute -top-0.5 left-1.5 text-[12px] font-bold whitespace-nowrap text-paper-dim">class {fmtBand(average)}</span>
          </div>
        )}
        {[...groups.entries()].map(([b, group]) =>
          group.map((s, i) => {
            const stack = Math.floor(i / PER_STACK)
            const stacks = Math.ceil(group.length / PER_STACK)
            const dx = (stack - (stacks - 1) / 2) * DISC
            const on = hover === s.id
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => onPick(s)}
                onMouseEnter={() => setHover(s.id)}
                onMouseLeave={() => setHover(null)}
                onFocus={() => setHover(s.id)}
                onBlur={() => setHover(null)}
                aria-label={`${s.name}, overall ${fmtBand(s.overall)}`}
                className={`focus-ring absolute grid h-[26px] w-[26px] place-items-center rounded-full text-[10px] font-extrabold ring-2 ring-panel transition-transform duration-150 motion-reduce:transition-none ${TINT[bandTone(s.overall)]} ${on ? 'z-20' : 'z-10'}`}
                style={{ left: `calc(${pos(b)}% + ${dx}px)`, bottom: (i % PER_STACK) * DISC + 4, transform: `translateX(-50%)${on ? ' scale(1.25)' : ''}` }}
              >
                {initials(s.name)}
                {s.needYou > 0 && <span className="absolute -top-0.5 -right-0.5 h-2 w-2 rounded-full bg-saffron ring-2 ring-panel" />}
                {on && (
                  <span className="pointer-events-none absolute bottom-full left-1/2 mb-1.5 -translate-x-1/2 rounded-[8px] bg-paper px-2 py-1 text-[10px] font-bold whitespace-nowrap text-panel">
                    {s.name}, {fmtBand(s.overall)}
                  </span>
                )}
              </button>
            )
          }),
        )}
      </div>
      {/* the scale */}
      <div className="relative mx-3 mt-1 h-2">
        <div className="absolute inset-y-0 left-0 rounded-l-full bg-urgent/70" style={{ width: `${pos(5.25)}%` }} />
        <div className="absolute inset-y-0 bg-vocab/70" style={{ left: `${pos(5.25)}%`, width: `${pos(6.75) - pos(5.25)}%` }} />
        <div className="absolute inset-y-0 right-0 rounded-r-full bg-group2/70" style={{ left: `${pos(6.75)}%` }} />
      </div>
      <div className="relative mx-3 mt-2 h-4">
        {ticks.map((b) => (
          <span key={b} className={`absolute -translate-x-1/2 tabular-nums ${Number.isInteger(b) ? 'text-[12px] font-extrabold text-paper-dim' : 'top-0.5 text-[10px] font-bold text-mist/70'}`} style={{ left: `${pos(b)}%` }}>
            {Number.isInteger(b) ? b : '·'}
          </span>
        ))}
      </div>
    </div>
  )
}

/* ---------------- the register ---------------- */

function SortHead({ label, k, sort, onSort, align = 'center', className = '' }) {
  const on = sort.key === k
  return (
    <button
      type="button"
      onClick={() => onSort(k)}
      className={`focus-ring inline-flex items-center gap-1 rounded-[8px] px-1 py-0.5 hover:underline ${align === 'left' ? '' : 'justify-center'} ${className}`}
      aria-label={`Sort by ${label}`}
    >
      {label}
      <span className={on ? 'opacity-100' : 'opacity-0'}>
        <Icon d={sort.dir === 1 ? I.up : I.down} className="h-3 w-3" />
      </span>
    </button>
  )
}

function StudentRow({ s, cols, lit, isOpen, openPart, onOpen, onHover, onClose, onChanged, setPart, fullCols, stepOf }) {
  const openRow = openPart ? s.parts[openPart] : null
  const handedParts = BOARD_COLS.flatMap((c) => c.parts).filter((p) => s.parts[p])
  return (
    <>
      <tr id={`board-row-${s.id}`} className={`border-t border-line/70 transition-colors ${lit ? ROW_LIT : ''}`} onMouseEnter={() => onHover(s.id)} onMouseLeave={() => onHover(null)}>
        <td className={`sticky left-0 z-10 py-2.5 pr-3 pl-5 transition-colors sm:pl-8 ${lit ? ROW_LIT : 'bg-panel'}`}>
          <div className="max-w-[120px] truncate text-[15px] font-bold text-paper sm:max-w-[240px]">{s.name}</div>
          <div className="text-[12px] font-semibold whitespace-nowrap text-mist">{lessonText(s.lessons)}</div>
        </td>
        {cols.map((c) => (
          <Cell key={c.key} s={s} col={c} openPart={openPart} onOpen={onOpen} />
        ))}
        <td className="px-2 py-2 text-center">{s.overall != null ? <BandBox band={s.overall} filled big /> : <span className="text-mist">–</span>}</td>
        <td className="pr-5 sm:pr-8" />
      </tr>
      {isOpen && openRow && stepOf[openRow.step_id] && (
        <tr className={ROW_LIT}>
          <td colSpan={fullCols} className="px-3 pt-1 pb-4 sm:px-8">
            <div className="rounded-[16px] border border-line bg-panel">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-line px-4 py-2.5">
                <span className="font-extrabold text-paper">{s.name}</span>
                <span className="text-[13px] font-semibold text-mist">Lesson {stepOf[openRow.step_id].position}</span>
                <div className="flex flex-wrap gap-4">
                  {handedParts.map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setPart(p)}
                      aria-pressed={p === openPart}
                      className={`focus-ring relative py-1 text-[13px] font-bold ${p === openPart ? 'text-paper' : 'text-mist hover:text-paper'}`}
                    >
                      {RESULT_LABEL[p]}
                      {cellNeed(s.parts[p]) === 'you' && <span className="ml-1 inline-block h-1.5 w-1.5 rounded-full bg-saffron align-middle" />}
                      {p === openPart && <span className="absolute inset-x-0 -bottom-[11px] h-[3px] rounded-t-full bg-paper" />}
                    </button>
                  ))}
                </div>
                <button type="button" onClick={onClose} className={`${iconBtn} ml-auto h-8 w-8`} aria-label="Close">
                  <Icon d={I.close} />
                </button>
              </div>
              <div className="p-4">
                <CourseResult key={openRow.id} id={openRow.id} step={asStep(stepOf[openRow.step_id])} teacher onChanged={onChanged} />
              </div>
            </div>
          </td>
        </tr>
      )}
    </>
  )
}

function Cell({ s, col, openPart, onOpen }) {
  const rowsHere = col.parts.map((p) => s.parts[p]).filter(Boolean)
  if (!rowsHere.length) {
    return (
      <td className="px-1 py-2 text-center">
        <span className="inline-block h-9 w-14 rounded-[10px] border border-dashed border-line align-middle" title={`${col.label}: not handed in`} />
      </td>
    )
  }
  const first = rowsHere[0]
  const band = colBand(s, col)
  const needs = rowsHere.map(cellNeed)
  const need = needs.includes('you') ? 'you' : needs.includes('failed') ? 'failed' : needs.includes('ai') ? 'ai' : ''
  const active = col.parts.includes(openPart)
  const target = rowsHere.find((r) => cellNeed(r) === 'you')?.part || first.part
  let sub = ''
  if (need === 'failed') sub = <span className="font-extrabold text-coral">AI failed</span>
  else if (need === 'ai') sub = 'AI checking'
  else if (first.score != null && first.max_score) sub = `${first.score}/${first.max_score}`
  else if (rowsHere.length > 1) sub = `${rowsHere.length} topics`
  const tries = Math.max(...rowsHere.map((r) => r.attempt_no))
  return (
    <td className="px-1 py-1.5 text-center">
      <button
        type="button"
        onClick={() => onOpen(target)}
        aria-expanded={active}
        aria-label={`${col.label}: ${band != null ? `band ${fmtBand(band)}` : 'no band yet'}${need === 'you' ? ', waiting for your band' : ''}. Open`}
        className={`focus-ring inline-flex flex-col items-center gap-1 rounded-[12px] p-1 transition ${active ? 'ring-2 ring-paper' : 'hover:ring-1 hover:ring-line'}`}
      >
        <BandBox band={band} unmarked={need === 'you' || need === 'ai'} />
        {(sub || tries > 1) && (
          <span className="text-[11px] leading-none font-semibold whitespace-nowrap text-mist tabular-nums">
            {sub}
            {tries > 1 && `${sub ? ', ' : ''}try ${tries}`}
          </span>
        )}
      </button>
    </td>
  )
}
