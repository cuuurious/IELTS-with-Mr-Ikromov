import { useCallback, useEffect, useMemo, useState } from 'react'
import FoundationPlayer from '../../components/foundation/FoundationPlayer'
import FoundationProgress from './FoundationProgress'
import { PARTS_OF, TOTAL_PARTS, fmtWhen, lessonChip, loadPath, myPref, partsDone, reqParts, setBuddy, setLastSeen } from '../../lib/fcourse'
import LessonMap, { mapState, todayOf } from '../../components/foundation/LessonMap'
import ChooseBuddy from '../../components/foundation/ChooseBuddy'
import LessonScores from '../../components/foundation/LessonScores'
import { BUDDY } from '../../components/foundation/Buddies'

/*
 * FOUNDATION COURSE: student lesson list (2026-12-20). Design: board "Lesson list" in the Foundation design artifact.
 * 36 lessons in 3 month sections. Locked lessons show the number, the title, a padlock and the opening time only
 * (their files cannot be downloaded: storage rule in migration_153). Each open lesson has two buttons, Class and Workbook.
 */
const TONE = {
  pass: 'bg-reading-tint text-reading',
  fail: 'bg-urgent-tint text-coral',
  prog: 'bg-writing-tint text-writing',
  open: 'bg-panel-2 text-brass',
  none: 'bg-panel-2 text-mist',
}
const lessonName = (l) => (!l.title || l.title === `Lesson ${l.lesson}` ? `Lesson ${l.lesson}` : `Lesson ${l.lesson} · ${l.title}`)
const Chip = ({ chip }) => <span className={`inline-flex h-7 items-center rounded-xl px-2.5 text-[12px] font-extrabold ${TONE[chip.tone]}`}>{chip.text}</span>

function Padlock({ className = 'h-5 w-5' }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="5" y="11" width="14" height="9" rx="2.5" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </svg>
  )
}

function Ring({ done, total = TOTAL_PARTS }) {
  const r = 15
  const c = 2 * Math.PI * r
  return (
    <svg viewBox="0 0 40 40" className="h-10 w-10 shrink-0" aria-label={`${done} of ${total} parts finished`}>
      <circle cx="20" cy="20" r={r} fill="none" stroke="currentColor" strokeOpacity=".15" strokeWidth="4" />
      <circle cx="20" cy="20" r={r} fill="none" stroke="var(--color-brass,#2456b0)" strokeWidth="4" strokeLinecap="round" strokeDasharray={`${(c * done) / total} ${c}`} transform="rotate(-90 20 20)" />
      <text x="20" y="24" textAnchor="middle" fontSize="11" fontWeight="800" fill="currentColor">{done}</text>
    </svg>
  )
}

/* ---------- The card above the map: the lesson the student tapped (29 Dec 2026, Command 8) ---------- */
function LessonCard({ l, state, onPlay, onScores }) {
  const locked = state === 'lock'
  const TAG = { today: ['Today', 'bg-writing-tint text-writing'], fin: ['Finished', 'bg-reading-tint text-reading'], late: ['Finished late', 'bg-writing-tint text-writing'], catch: ['Catch up', 'bg-urgent-tint text-coral'], bonus: ['Bonus', 'bg-panel-2 text-mist'], lock: ['Locked', 'bg-panel-2 text-mist'] }[state]
  const sub = locked ? (l.open_at ? `Opens ${fmtWhen(l.open_at)}` : 'Opens after your next class')
    : state === 'fin' || state === 'late' ? `${l.points || 0} stars earned${state === 'late' ? ' (0 for a late lesson)' : ''}${l.pct != null ? ` · ${Math.round(l.pct)}%` : ''}`
      : state === 'bonus' ? `${partsDone(l)} of ${TOTAL_PARTS} parts finished · no deadline, extra stars`
        : state === 'catch' ? `${partsDone(l)} of ${TOTAL_PARTS} parts finished · no deadline`
          : `${partsDone(l)} of ${TOTAL_PARTS} parts finished${l.due_at ? ` · due ${fmtWhen(l.due_at)}` : ' · due after the next class'}`
  const review = state === 'fin' || state === 'late'
  return (
    <div className="rounded-[20px] border border-line bg-panel p-5 shadow-sm">
      <div className="flex flex-wrap items-center gap-4">
        <div className="min-w-0 flex-1">
          <span className={`inline-flex h-7 items-center rounded-xl px-2.5 text-[12px] font-extrabold ${TAG[1]}`}>{TAG[0]}</span>
          <p className="mt-2 font-brand text-[22px] font-semibold">{lessonName(l)}</p>
          <p className="mt-0.5 text-sm font-semibold text-mist">{sub}</p>
        </div>
        {!locked && (
          <div className="grid w-full grid-cols-2 gap-2 sm:w-auto">
            {['class', 'workbook'].map((k, i) => (
              <button key={k} type="button" onClick={() => onPlay(l.lesson, k)}
                className={`focus-ring h-12 rounded-[14px] px-6 text-[15px] font-extrabold ${i === 0 && !review ? 'bg-saffron text-onsaffron' : 'border-2 border-brass text-brass'}`}>
                {review ? `Review ${k === 'class' ? 'class' : 'workbook'}` : state === 'today' ? (k === 'class' ? 'Class' : 'Workbook') : `Open ${k === 'class' ? 'Class' : 'Workbook'}`}
              </button>
            ))}
          </div>
        )}
      </div>
      {!locked && (
        <button type="button" onClick={() => onScores(l.lesson)} className="mt-4 flex w-full items-center justify-between rounded-[14px] bg-panel-2 px-4 py-3 text-left text-sm font-extrabold hover:brightness-95">
          <span>Lesson scores <span className="font-semibold text-mist">· Class {reqParts(l, 'class')}/{PARTS_OF.class.length} · Workbook {reqParts(l, 'workbook')}/{PARTS_OF.workbook.length}</span></span>
          <span aria-hidden="true">›</span>
        </button>
      )}
    </div>
  )
}

export default function FoundationCoursePage({ user, profile }) {
  const studentId = user?.id
  const [path, setPath] = useState(null)
  const [error, setError] = useState('')
  const [play, setPlay] = useState(null) // { lesson, kind, title }
  const [tab, setTab] = useState('map')
  const [pref, setPref] = useState(null) // null = loading, false = not available (migration 173 not run yet)
  const [sel, setSel] = useState(null)
  const [scores, setScores] = useState(null) // lesson number for the score page

  const reload = useCallback(async () => {
    try {
      setPath(await loadPath())
      setError('')
    } catch (e) {
      setError(e.message)
    }
  }, [])
  useEffect(() => {
    reload()
    myPref().then(setPref, () => { setPref(false); setTab('lessons') })
  }, [reload])

  const today = useMemo(() => (path || []).find((l) => !l.finished && l.state !== 'locked') || null, [path])
  const months = useMemo(() => [1, 2, 3].map((m) => ({ m, items: (path || []).filter((l) => l.month === m) })), [path])
  const name = profile?.full_name || profile?.username || 'Student'
  const first = String(name).trim().split(/\s+/)[0]
  const mapToday = useMemo(() => todayOf(path), [path])
  const join = useMemo(() => (path || []).find((l) => l.state !== 'catchup')?.lesson || 1, [path])
  const stars = useMemo(() => (path || []).reduce((s, l) => s + (l.points || 0), 0), [path])
  const finishedInCourse = useMemo(() => (path || []).filter((l) => l.lesson >= join && l.finished).length, [path, join])
  const chooseBuddy = async (b) => { await setBuddy(b); setPref((p) => ({ ...(p || {}), buddy: b })) }
  const B = BUDDY[pref?.buddy] || null

  if (pref && !pref.buddy && path && path.length > 0) return <ChooseBuddy onChoose={chooseBuddy} />
  if (scores) return <LessonScores lesson={scores} row={(path || []).find((l) => l.lesson === scores)} buddy={pref?.buddy} name={first} onBack={() => setScores(null)} onPlay={(k) => { setPlay({ lesson: scores, kind: k }); setScores(null) }} />

  if (play) {
    return (
      <FoundationPlayer
        lesson={play.lesson}
        kind={play.kind}
        studentId={studentId}
        studentName={name}
        title={`Lesson ${play.lesson} · ${play.kind === 'class' ? 'Class' : 'Workbook'}`}
        onClose={() => {
          setPlay(null)
          reload()
        }}
      />
    )
  }

  return (
    <div className="flex flex-col gap-5 pb-16">
      {pref && B && path && path.length > 0 && (
        <section className="registan-band flex flex-col gap-4 rounded-[28px] px-5 py-5 text-white sm:flex-row sm:items-center sm:px-7">
          <div className="min-w-0 flex-1">
            <p className="text-[15px] font-extrabold">Hi, {first}! Your {B.animal}, {B.name}, is waiting on Lesson {mapToday}.</p>
            <p className="mt-0.5 text-[13px] font-semibold text-white/85">Finish it and {B.her} {B.animal === 'bunny' ? 'hops' : 'runs'} to the next one.</p>
          </div>
          <div className="flex gap-2">
            <div className="rounded-[14px] bg-white/15 px-4 py-2"><b className="block font-brand text-[20px] font-semibold leading-tight">{finishedInCourse} / {37 - join}</b><span className="text-[12px] font-bold text-white/85">lessons finished</span></div>
            <button type="button" onClick={() => setTab('progress')} className="rounded-[14px] bg-white/15 px-4 py-2 text-left hover:bg-white/25"><b className="block font-brand text-[20px] font-semibold leading-tight">{stars.toLocaleString('en-US')}</b><span className="text-[12px] font-bold text-white/85">stars ›</span></button>
          </div>
        </section>
      )}
      <div className="flex gap-2" role="tablist">
        {[...(pref ? [['map', 'Map']] : []), ['lessons', pref ? 'List' : 'Lessons'], ['progress', 'My progress']].map(([k, t]) => (
          <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={`focus-ring h-10 rounded-[14px] px-4 text-sm font-extrabold ${tab === k ? 'bg-saffron text-onsaffron' : 'border border-line'}`}>
            {t}
          </button>
        ))}
      </div>

      {tab === 'progress' ? (
        <FoundationProgress />
      ) : tab === 'map' && pref ? (
        <div className="flex flex-col gap-4">
          {error && <p className="rounded-[14px] bg-urgent-tint p-3 text-sm font-semibold">{error}</p>}
          {!path && !error && <p className="text-sm font-semibold text-mist">Loading…</p>}
          {path && path.length === 0 && <p className="rounded-[20px] border border-line p-5 text-sm font-semibold">Your Foundation course has not started yet. Your teacher will open it when your group begins.</p>}
          {path && path.length > 0 && (() => {
            const cur = path.find((l) => l.lesson === (sel || mapToday)) || path[0]
            return <LessonCard l={cur} state={mapState(cur, mapToday)} onPlay={(lesson, kind) => setPlay({ lesson, kind })} onScores={setScores} />
          })()}
          {path && path.length > 0 && join > 1 && <p className="rounded-[14px] bg-listening-tint px-4 py-3 text-sm font-extrabold text-listening">You joined at Lesson {join}. Lessons 1 to {join - 1} are bonus lessons: do them any time for extra stars. Nothing is late.</p>}
          {path && path.length > 0 && <LessonMap path={path} buddy={pref.buddy} selected={sel || mapToday} onSelect={setSel} lastSeen={pref.last_seen_lesson} onSeen={(n) => setLastSeen(n).catch(() => {})} />}
        </div>
      ) : (
        <div>
          {error && <p className="mb-4 rounded-[14px] bg-urgent-tint p-3 text-sm font-semibold">{error}</p>}
          {!path && !error && <p className="text-sm font-semibold text-mist">Loading…</p>}
          {path && path.length === 0 && <p className="rounded-[20px] border border-line p-5 text-sm font-semibold">Your Foundation course has not started yet. Your teacher will open it when your group begins.</p>}

          {today && (
            <div className="mb-8 rounded-[20px] border border-line bg-panel p-5">
              <p className="text-[12px] font-extrabold uppercase tracking-wide text-mist">{today.catchup ? 'Catch-up lesson' : 'Today'}</p>
              <p className="mt-1 font-brand text-[20px] font-semibold">{lessonName(today)}</p>
              <p className="mt-1 text-sm font-semibold text-mist">{partsDone(today)} of {TOTAL_PARTS} parts finished{today.due_at && !today.catchup ? ` · due ${fmtWhen(today.due_at)}` : ''}</p>
              <button type="button" onClick={() => setPlay({ lesson: today.lesson, kind: reqParts(today, 'class') >= PARTS_OF.class.length ? 'workbook' : 'class' })} className="focus-ring mt-4 h-12 rounded-[14px] bg-saffron px-6 text-[15px] font-extrabold text-onsaffron">
                Continue
              </button>
            </div>
          )}

          {months.map(({ m, items }) =>
            items.length === 0 ? null : (
              <section key={m} className="mb-8">
                <h2 className="mb-3 font-brand text-[18px] font-semibold">Month {m}</h2>
                <ul className="grid gap-3 sm:grid-cols-2">
                  {items.map((l) => {
                    const chip = lessonChip(l)
                    const locked = l.state === 'locked'
                    return (
                      <li key={l.lesson} className={`rounded-[20px] border border-line bg-panel p-4 ${locked ? 'opacity-70' : ''}`}>
                        <div className="flex items-center gap-3">
                          {locked ? <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-panel-2 text-mist"><Padlock /></span> : <Ring done={partsDone(l)} />}
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-[15px] font-extrabold">{lessonName(l)}</p>
                            <p className="text-[12px] font-semibold text-mist">
                              {locked ? (l.open_at ? `Opens ${fmtWhen(l.open_at)}` : `Opens after you finish Lesson ${l.lesson - 1}`) : l.finished ? `${l.points || 0} points${l.pct != null ? ` · ${Math.round(l.pct)}%` : ''}` : l.catchup ? 'No deadline' : l.due_at ? `Due ${fmtWhen(l.due_at)}` : ''}
                            </p>
                          </div>
                          <Chip chip={chip} />
                        </div>
                        {!locked && (
                          <div className="mt-3 grid grid-cols-2 gap-2">
                            {['class', 'workbook'].map((k) => (
                              <button key={k} type="button" onClick={() => setPlay({ lesson: l.lesson, kind: k })} className="focus-ring h-11 rounded-[14px] border border-line text-sm font-extrabold">
                                {k === 'class' ? 'Class' : 'Workbook'} · {reqParts(l, k)}/{PARTS_OF[k].length}
                              </button>
                            ))}
                          </div>
                        )}
                      </li>
                    )
                  })}
                </ul>
              </section>
            )
          )}
        </div>
      )}
    </div>
  )
}
