import { useCallback, useEffect, useMemo, useState } from 'react'
import { supabase } from '../../lib/supabaseClient'
import { Star } from './CourseRewards'
import { niceDate } from '../../lib/pcourse'
import BackButton from '../BackButton'

/*
 * INTENSIVE IELTS — the new student screens (design of 29 Dec 2026).
 * Everything here only READS: pcourse_home() (migration_184) plus the existing path from pcourse_my_path().
 * Opening, saving, handing in and marking stay exactly as they were in PracticeCoursePage / pcourse.js.
 */

export function useIntensiveHome(studentId) {
  const [home, setHome] = useState(null)
  const reload = useCallback(async () => {
    const { data, error } = await supabase.rpc('pcourse_home')
    // before migration_184 is run (or when not enrolled) the new screens stay hidden and the old list shows
    setHome(error ? false : data || false)
  }, [])
  useEffect(() => {
    reload()
  }, [reload, studentId])
  return { home, reload }
}

/* The six parts, in the order we suggest. The lesson file is one page, so every button opens the lesson. */
export const PARTS = [
  { key: 'lb_reading', name: 'Language Box: Reading', meta: 'Words and grammar from the Reading text', color: '#9a5b12', tint: '#fff4dc', n: 1 },
  { key: 'reading', name: 'Reading', meta: 'One test, then look at every mistake', color: '#13807c', tint: '#e5f4f3', n: 2 },
  { key: 'lb_listening', name: 'Language Box: Listening', meta: 'Words and grammar from the Listening', color: '#9a5b12', tint: '#fff4dc', n: 3 },
  { key: 'listening', name: 'Listening', meta: 'One test, then look at every mistake', color: '#1f4e8c', tint: '#e8eff8', n: 4 },
  { key: 'writing', name: 'Writing', meta: 'Task 1 and Task 2, with an AI check', color: '#9a5b12', tint: '#f8eddc', n: 5 },
  { key: 'speaking', name: 'Speaking', meta: 'Record your answers', color: '#6a3f99', tint: '#efe8f6', n: 6 },
]

const STATE_LABEL = { done: 'Done', review: 'Check your mistakes', todo: 'To do' }
const bandText = (b) => (b == null ? '' : Number(b).toFixed(1))

function Tick({ className = 'h-4 w-4' }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </svg>
  )
}
function Padlock({ className = 'h-5 w-5' }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="5" y="11" width="14" height="9" rx="3" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </svg>
  )
}

export function partsDone(lesson) {
  return PARTS.filter((p) => lesson?.parts?.[p.key] === 'done').length
}

/* ---------------- Today ---------------- */
export function IntensiveHero({ home, today, path, onOpen, onOpenLesson }) {
  const lessons = home.lessons || []
  const step = today.step
  const lesson = step ? lessons.find((l) => l.step_id === step.step_id) : null
  const done = lesson ? partsDone(lesson) : 0
  const total = PARTS.length
  const next = lesson ? PARTS.find((p) => lesson.parts?.[p.key] !== 'done') : null
  const hist = home.band_history || []
  const best = Math.max(7.5, ...hist.map((h) => Number(h.band)))
  const stage = today.kind === 'open' ? 'open' : today.kind
  return (
    <section className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
      <div className="registan-band relative overflow-hidden rounded-[28px] px-5 py-6 sm:px-8 sm:py-7">
        <p className="text-sm font-extrabold uppercase tracking-wide text-onband-dim">Intensive IELTS</p>
        {stage === 'open' && (
          <>
            <h2 className="mt-1 flex items-baseline gap-3 font-brand text-[40px] font-semibold leading-none text-onband sm:text-[56px]">
              Day {step.step_no}
              <span className="font-sans text-base font-bold text-onband-dim">of {path.length || 20}</span>
            </h2>
            <p className="mt-3 max-w-md text-[15px] text-onband-dim">
              {done === 0 ? 'Six parts today. Finish them all to open the next lesson.' : `${done} of ${total} parts done.${next ? ` ${next.name} is next.` : ''}`}
            </p>
          </>
        )}
        {stage === 'wait' && (
          <>
            <h2 className="mt-1 font-brand text-[28px] font-semibold leading-tight text-onband sm:text-[34px]">{today.finished ? 'Today’s lesson is done' : 'The course starts soon'}</h2>
            <p className="mt-3 max-w-md text-[15px] text-onband-dim">{today.opens ? `${today.finished ? 'The next lesson' : step.title} opens on ${niceDate(today.opens)}.` : 'The next lesson opens after you finish this one.'}</p>
          </>
        )}
        {stage === 'dayoff' && (
          <>
            <h2 className="mt-1 font-brand text-[28px] font-semibold leading-tight text-onband sm:text-[34px]">Rest day</h2>
            <p className="mt-3 max-w-md text-[15px] text-onband-dim">{today.opens ? `No new lesson today. The next one opens on ${niceDate(today.opens)}.` : 'No new lesson today.'}</p>
          </>
        )}
        {stage === 'done' && <h2 className="mt-1 font-brand text-[30px] font-semibold leading-tight text-onband">You finished the whole course</h2>}
        {stage === 'none' && <h2 className="mt-1 font-brand text-[28px] font-semibold leading-tight text-onband">Your course is getting ready</h2>}

        {stage === 'open' && (
          <>
            <div className="mt-5 grid grid-cols-6 gap-1.5" aria-hidden="true">
              {PARTS.map((p) => (
                <span key={p.key} className="h-2 rounded-full" style={{ background: lesson?.parts?.[p.key] === 'done' ? '#e6a33a' : lesson?.parts?.[p.key] === 'review' ? 'rgba(255,255,255,.6)' : 'rgba(255,255,255,.22)' }} />
              ))}
            </div>
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onOpenLesson(step)}
                disabled={!step.has_file}
                className="focus-ring inline-flex h-12 items-center rounded-[14px] bg-saffron px-6 text-[15px] font-extrabold text-[#17213a] hover:brightness-105 disabled:opacity-50"
              >
                {step.has_file ? (step.started_at ? 'Continue today’s lesson' : 'Start today’s lesson') : 'Lesson file coming soon'}
              </button>
              <span className="rounded-[12px] bg-white/15 px-3 py-2 text-sm font-extrabold text-onband">{today.finished} of {path.length || 20} lessons finished</span>
            </div>
          </>
        )}
        <div className="mt-5 flex flex-wrap gap-2 text-sm font-extrabold">
          <span className="inline-flex items-center gap-1.5 rounded-[12px] bg-white/15 px-3 py-1.5 text-onband"><Star className="h-4 w-4 text-saffron" />{home.stars} {home.stars === 1 ? 'star' : 'stars'}</span>
          <span className="rounded-[12px] bg-white/15 px-3 py-1.5 text-onband">{home.streak} {home.streak === 1 ? 'day' : 'days'} in a row</span>
          <span className="rounded-[12px] bg-white/15 px-3 py-1.5 text-onband">{Number(home.points || 0).toLocaleString('en')} points</span>
        </div>
      </div>

      <div className="rounded-[28px] border border-line bg-panel p-5 sm:p-6">
        <div className="flex items-baseline justify-between gap-3">
          <p className="text-[15px] font-extrabold text-paper">Your band, lesson by lesson</p>
          <p className="text-xs font-bold text-paper-dim">star at 7.5</p>
        </div>
        {hist.length === 0 ? (
          <p className="mt-6 text-sm font-semibold text-paper-dim">Your first finished lesson draws the first bar.</p>
        ) : (
          <>
            <div className="relative mt-5 flex h-36 items-end gap-1.5 border-b-2 border-line" role="img" aria-label={`Overall bands: ${hist.map((h) => `lesson ${h.no} ${bandText(h.band)}`).join(', ')}`}>
              <span className="absolute inset-x-0 border-t-2 border-dashed border-saffron" style={{ bottom: `${((7.5 - 4.5) / (best + 0.5 - 4.5)) * 100}%` }} />
              {hist.map((h) => (
                <span
                  key={h.no}
                  title={`Lesson ${h.no}: ${bandText(h.band)}`}
                  className="min-w-0 flex-1 rounded-t-[6px]"
                  style={{ height: `${Math.max(6, ((Number(h.band) - 4.5) / (best + 0.5 - 4.5)) * 100)}%`, background: Number(h.band) >= 7.5 ? '#e6a33a' : '#2456b0' }}
                />
              ))}
            </div>
            <div className="mt-1 flex justify-between text-[11px] font-bold text-paper-dim"><span>Lesson {hist[0].no}</span><span>Lesson {hist[hist.length - 1].no}</span></div>
          </>
        )}
        <button type="button" onClick={onOpen} className="focus-ring mt-4 h-10 rounded-[12px] bg-panel-2 px-4 text-sm font-extrabold text-paper ring-1 ring-inset ring-line hover:brightness-105">
          Train a weak spot in the Practice Bank
        </button>
      </div>
    </section>
  )
}

/* ---------------- the 20 days, week by week ---------------- */
const DAY_MS = 86400000
const ymd = (d) => d.toISOString().slice(0, 10)
const fromYmd = (s) => new Date(`${s}T00:00:00Z`)
const SHORT = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' })

export function IntensivePath({ home, path, onPick }) {
  const weeks = useMemo(() => {
    const lessons = home.lessons || []
    const planned = lessons.filter((l) => l.planned_on)
    if (!planned.length) return []
    const first = fromYmd(planned[0].planned_on)
    const last = fromYmd(planned[planned.length - 1].planned_on)
    const monday = new Date(first.getTime() - ((first.getUTCDay() + 6) % 7) * DAY_MS)
    const off = Object.fromEntries((home.days_off || []).map((o) => [o.day, o.reason]))
    const byDay = Object.fromEntries(planned.map((l) => [l.planned_on, l]))
    const out = []
    for (let w = 0; monday.getTime() + w * 7 * DAY_MS <= last.getTime(); w += 1) {
      const cells = []
      for (let i = 0; i < 7; i += 1) {
        const d = new Date(monday.getTime() + (w * 7 + i) * DAY_MS)
        const key = ymd(d)
        const lesson = byDay[key]
        if (lesson) cells.push({ kind: 'lesson', key, d, lesson })
        else if (d.getUTCDay() === 0) cells.push({ kind: 'rest', key, d, why: 'Sunday' })
        else if (off[key] !== undefined) cells.push({ kind: 'rest', key, d, why: off[key] || 'Day off' })
        else cells.push({ kind: 'blank', key, d })
      }
      const nos = cells.filter((c) => c.kind === 'lesson').map((c) => c.lesson.no)
      out.push({ n: w + 1, from: Math.min(...nos), to: Math.max(...nos), cells })
    }
    return out
  }, [home])
  const WEEK_BG = ['linear-gradient(160deg,#1b3b73,#2456b0)', 'linear-gradient(160deg,#13807c,#1e9e9a)', 'linear-gradient(160deg,#7a4608,#a8650f)', 'linear-gradient(160deg,#6a3f99,#2456b0)', 'linear-gradient(160deg,#1b3b73,#1e9e9a)']
  const stepById = (id) => path.find((s) => s.step_id === id)

  return (
    <section>
      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <h3 className="font-brand text-[22px] font-semibold text-accent">Your 20 days</h3>
        <p className="text-sm font-bold text-paper-dim">Sundays and days off never open a lesson.</p>
      </div>
      <div className="mt-4 flex flex-col gap-3">
        {weeks.map((w) => (
          <div key={w.n} className="flex flex-col gap-3 sm:flex-row sm:items-stretch">
            <div className="flex shrink-0 flex-row items-center justify-between gap-2 rounded-[20px] px-4 py-3 text-white sm:w-[120px] sm:flex-col sm:items-start sm:justify-between" style={{ background: WEEK_BG[(w.n - 1) % WEEK_BG.length] }}>
              <p className="font-brand text-[17px] font-semibold">Week {w.n}</p>
              <p className="text-xs font-bold opacity-90">Days {w.from}–{w.to}</p>
            </div>
            <ul className="grid min-w-0 flex-1 grid-cols-4 gap-2 sm:grid-cols-7">
              {w.cells.map((c) => (c.kind === 'lesson' ? <DayCell key={c.key} c={c} step={stepById(c.lesson.step_id)} onPick={onPick} /> : <RestCell key={c.key} c={c} />))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  )
}

function RestCell({ c }) {
  if (c.kind === 'blank') return <li className="hidden min-h-[96px] sm:block" aria-hidden="true" />
  return (
    <li className="min-h-[96px] rounded-[16px] border-2 border-dashed border-line p-2.5 text-mist">
      <p className="text-[11px] font-extrabold">{SHORT.format(c.d)}</p>
      <p className="mt-3 text-xs font-extrabold">Rest day</p>
      <p className="text-[11px] font-bold">{c.why}</p>
    </li>
  )
}

function DayCell({ c, step, onPick }) {
  const l = c.lesson
  const locked = l.state === 'locked'
  const done = l.state === 'finished'
  const open = l.state === 'open'
  const starred = l.star
  return (
    <li>
      <button
        type="button"
        onClick={() => !locked && onPick(step || l)}
        disabled={locked}
        aria-label={`Day ${l.no}, ${locked ? 'locked' : done ? 'finished' : 'open'}`}
        className={`focus-ring relative flex min-h-[96px] w-full flex-col items-start rounded-[16px] border p-2.5 text-left transition ${
          open ? 'border-transparent text-white shadow-[0_10px_24px_rgba(36,86,176,.35)]' : locked ? 'cursor-not-allowed border-line bg-panel-2 text-mist' : 'border-line bg-panel text-paper hover:-translate-y-0.5'
        }`}
        style={open ? { background: 'linear-gradient(135deg,#2456b0,#1e9e9a)' } : undefined}
      >
        <span className="text-[11px] font-extrabold opacity-80">{SHORT.format(c.d)}</span>
        <span className="flex w-full items-center justify-between gap-1 text-[13px] font-extrabold">
          Day {l.no}
          {starred && (
            <span className="text-saffron" title={starred === 'confirmed' ? 'Star confirmed' : 'Star, waiting for your teacher'}>
              <Star hollow={starred !== 'confirmed'} className="h-4 w-4" />
            </span>
          )}
        </span>
        {done && <span className="mt-1 font-brand text-[22px] font-semibold leading-none text-accent">{l.overall != null ? bandText(l.overall) : <Tick className="h-5 w-5" />}</span>}
        {open && <span className="mt-1 font-brand text-[17px] font-semibold leading-none">{partsDone(l) > 0 ? `${partsDone(l)} of 6` : 'Today'}</span>}
        {locked && <Padlock className="mt-2 h-5 w-5" />}
        {done && l.overall != null && <span className="text-[10.5px] font-bold text-paper-dim">overall band</span>}
      </button>
    </li>
  )
}

/* ---------------- one lesson: six parts ---------------- */
const LB_AFTER = { lb_reading: 'reading', lb_listening: 'listening' }

export function IntensiveLesson({ lesson, step, onBack, onOpen, onSpeaking, onResults, hasResults }) {
  const done = partsDone(lesson)
  const finished = lesson.state === 'finished'
  return (
    <div className="flex flex-col gap-5">
      <div>
        <BackButton onClick={onBack}>All 20 days</BackButton>
      </div>
      <section className="registan-band rounded-[28px] px-5 py-6 sm:px-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="text-sm font-extrabold uppercase tracking-wide text-onband-dim">Day {lesson.no} of 20</p>
            <h2 className="mt-1 font-brand text-[30px] font-semibold leading-tight text-onband sm:text-[38px]">{lesson.title}</h2>
            <p className="mt-2 max-w-lg text-[15px] text-onband-dim">
              {finished ? 'Finished. You can open it again any time.' : 'Finish all six parts to open the next lesson. Start anywhere you like; this order works well.'}
            </p>
          </div>
          <div className="flex h-24 w-24 shrink-0 flex-col items-center justify-center rounded-full bg-white/15 text-onband" aria-label={`${done} of 6 parts done`}>
            <span className="font-brand text-[26px] font-semibold leading-none">{done}/6</span>
            <span className="mt-1 text-[11px] font-bold">done</span>
          </div>
        </div>
        {lesson.overall != null && (
          <p className="mt-4 inline-flex items-center gap-2 rounded-[12px] bg-white/15 px-3 py-1.5 text-sm font-extrabold text-onband">
            Overall band {bandText(lesson.overall)}
            {lesson.star && <Star hollow={lesson.star !== 'confirmed'} className="h-4 w-4 text-saffron" />}
            {lesson.star === 'provisional' && <span className="font-bold text-onband-dim">star waits for your teacher</span>}
          </p>
        )}
      </section>

      <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {PARTS.map((p) => {
          const st = lesson.parts?.[p.key] || 'todo'
          const band = lesson.bands?.[p.key]
          // A Language Box opens only after its test is handed in, so it is never "next up" before that.
          const ready = (k) => !LB_AFTER[k] || (lesson.parts?.[LB_AFTER[k]] || 'todo') !== 'todo'
          const waits = !ready(p.key) && st !== 'done'
          const isNext = lesson.state === 'open' && st !== 'done' && PARTS.find((q) => lesson.parts?.[q.key] !== 'done' && ready(q.key))?.key === p.key
          return (
            <li key={p.key} className="relative overflow-hidden rounded-[20px] border bg-panel p-4 pt-5" style={{ borderColor: isNext ? '#e6a33a' : 'var(--color-line)', borderWidth: isNext ? 2 : 1 }}>
              <span className="absolute inset-x-0 top-0 h-1.5" style={{ background: p.color }} />
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[12px] font-brand text-[17px] font-semibold" style={{ background: p.tint, color: p.color }}>
                  {st === 'done' ? <Tick className="h-5 w-5" /> : p.n}
                </span>
                <div className="min-w-0">
                  <p className="text-[16px] font-extrabold text-paper">{p.name}</p>
                  <p className="text-xs font-bold text-paper-dim">{p.meta}</p>
                </div>
              </div>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                <span className={`rounded-[10px] px-2.5 py-1 text-xs font-extrabold ${st === 'done' ? 'bg-sage/15 text-sage' : st === 'review' ? 'bg-saffron/25 text-amber' : isNext ? 'bg-saffron/25 text-amber' : 'bg-panel-2 text-paper-dim'}`}>
                  {st === 'done' && band != null ? `Done · band ${bandText(band)}` : waits ? `After the ${LB_AFTER[p.key] === 'reading' ? 'Reading' : 'Listening'} test` : isNext && st === 'todo' ? 'Next up' : STATE_LABEL[st]}
                </span>
                {p.key === 'speaking' && step?.speaking_count > 0 && st !== 'done' && lesson.state !== 'locked' ? (
                  <button type="button" onClick={onSpeaking} className="focus-ring h-10 rounded-[12px] bg-speaking px-4 text-sm font-extrabold text-white hover:brightness-105">Record</button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onOpen(p.key)}
                    disabled={!step?.has_file}
                    className={`focus-ring h-10 rounded-[12px] px-4 text-sm font-extrabold hover:brightness-105 disabled:opacity-50 ${isNext ? 'bg-saffron text-[#17213a]' : st === 'done' ? 'bg-panel-2 text-accent ring-1 ring-inset ring-line' : 'bg-brass text-onbrass'}`}
                  >
                    {st === 'done' ? 'Review' : st === 'review' ? 'Check mistakes' : 'Open'}
                  </button>
                )}
              </div>
            </li>
          )
        })}
      </ul>

      <section className="grid grid-cols-1 gap-3 md:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <div className="rounded-[20px] border border-line bg-panel p-5">
          <p className="font-brand text-[16px] font-semibold text-accent">Mistake review comes first</p>
          <p className="mt-2 text-sm font-semibold text-paper-dim">A Reading or Listening test counts only after you have looked at every wrong answer and its explanation. There is no minimum score.</p>
          {hasResults && (
            <button type="button" onClick={onResults} className="focus-ring mt-3 h-10 rounded-[12px] bg-panel-2 px-4 text-sm font-extrabold text-paper ring-1 ring-inset ring-line">My results and feedback</button>
          )}
        </div>
        <div className="rounded-[20px] bg-saffron/20 p-5">
          <p className="flex items-center gap-2 font-brand text-[16px] font-semibold text-amber"><Star className="h-5 w-5 text-saffron" />Today’s star</p>
          <p className="mt-2 text-sm font-semibold text-paper-dim">Reading, Listening, Writing and Speaking together average 7.5 or higher: you earn a star. Your teacher confirms it.</p>
        </div>
      </section>
    </div>
  )
}

/* ---------------- finish screen ---------------- */
const seenKey = (studentId, stepId) => `intensive-finish-seen:${studentId}:${stepId}`
export function pendingFinish(home, studentId) {
  const now = Date.now()
  for (const l of [...(home?.lessons || [])].reverse()) {
    if (l.state !== 'finished' || !l.finished_at || now - Date.parse(l.finished_at) > 12 * 3600 * 1000) continue
    try {
      if (!localStorage.getItem(seenKey(studentId, l.step_id))) return l
    } catch {
      /* private mode: show it once per page load */
    }
  }
  return null
}
export function markFinishSeen(studentId, stepId) {
  try {
    localStorage.setItem(seenKey(studentId, stepId), '1')
  } catch {
    /* ignore */
  }
}

export function IntensiveFinish({ lesson, home, onClose }) {
  const starred = !!lesson.star
  const skills = [
    ['Reading', lesson.bands?.reading, '#13807c'],
    ['Listening', lesson.bands?.listening, '#1f4e8c'],
    ['Writing', lesson.bands?.writing, '#9a5b12'],
    ['Speaking', lesson.bands?.speaking, '#6a3f99'],
  ]
  return (
    <div className="fixed inset-0 z-[80] flex items-start justify-center overflow-y-auto bg-[#17213a]/60 p-4 sm:items-center" role="dialog" aria-modal="true" aria-label={`Lesson ${lesson.no} finished`}>
      <div className="w-full max-w-[640px] overflow-hidden rounded-[28px] bg-ink shadow-2xl">
        <div className="registan-band px-6 py-8 text-center">
          <span className="mx-auto flex h-24 w-24 items-center justify-center rounded-[28px] bg-saffron text-white shadow-lg">
            {starred ? <Star className="h-14 w-14" /> : <Tick className="h-12 w-12" />}
          </span>
          <p className="mt-5 text-sm font-extrabold uppercase tracking-wide text-onband-dim">Day {lesson.no} finished</p>
          <h2 className="mt-1 font-brand text-[28px] font-semibold leading-tight text-onband sm:text-[34px]">{starred ? 'You earned a star' : 'Lesson finished'}</h2>
          <p className="mt-2 text-[15px] text-onband-dim">
            {lesson.overall != null ? `Overall band ${bandText(lesson.overall)}.` : 'Your Writing and Speaking are still being marked.'}
            {starred && lesson.star === 'provisional' ? ' Your teacher confirms the star after checking Writing and Speaking.' : ''}
          </p>
        </div>
        <div className="grid grid-cols-2 gap-3 p-4 sm:grid-cols-4">
          {skills.map(([name, b, color]) => (
            <div key={name} className="rounded-[16px] border border-line bg-panel p-3">
              <p className="text-xs font-extrabold" style={{ color }}>{name}</p>
              <p className="mt-1 font-brand text-[26px] font-semibold text-paper">{b != null ? bandText(b) : '·'}</p>
            </div>
          ))}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 pb-5">
          <p className="text-sm font-bold text-paper-dim">{home.stars} {home.stars === 1 ? 'star' : 'stars'} · {home.streak} {home.streak === 1 ? 'day' : 'days'} in a row</p>
          <button type="button" onClick={onClose} className="focus-ring h-12 rounded-[14px] bg-saffron px-6 text-[15px] font-extrabold text-[#17213a] hover:brightness-105">Back to my 20 days</button>
        </div>
      </div>
    </div>
  )
}
