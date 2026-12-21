import { useCallback, useEffect, useMemo, useState } from 'react'
import FoundationPlayer from '../../components/foundation/FoundationPlayer'
import FoundationProgress from './FoundationProgress'
import { PARTS_OF, TOTAL_PARTS, fmtWhen, lessonChip, loadPath, partsDone } from '../../lib/fcourse'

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

export default function FoundationCoursePage({ user, profile }) {
  const studentId = user?.id
  const [path, setPath] = useState(null)
  const [error, setError] = useState('')
  const [play, setPlay] = useState(null) // { lesson, kind, title }
  const [tab, setTab] = useState('lessons')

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
  }, [reload])

  const today = useMemo(() => (path || []).find((l) => !l.finished && l.state !== 'locked') || null, [path])
  const months = useMemo(() => [1, 2, 3].map((m) => ({ m, items: (path || []).filter((l) => l.month === m) })), [path])
  const name = profile?.full_name || profile?.username || 'Student'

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
      <section className="registan-band rounded-[28px] px-5 py-6 sm:px-8 sm:py-7">
        <h1 className="font-brand text-[24px] font-semibold leading-tight text-onband sm:text-[30px]">Foundation course</h1>
        <p className="mt-1 text-sm font-semibold text-onband-dim">36 lessons · class page and Workbook for each</p>
        <div className="mt-4 flex gap-2" role="tablist">
          {[['lessons', 'Lessons'], ['progress', 'My progress']].map(([k, t]) => (
            <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={`focus-ring h-10 rounded-[14px] px-4 text-sm font-extrabold ${tab === k ? 'bg-white text-[#17213a]' : 'bg-white/15 text-onband'}`}>
              {t}
            </button>
          ))}
        </div>
      </section>

      {tab === 'progress' ? (
        <FoundationProgress />
      ) : (
        <div>
          {error && <p className="mb-4 rounded-[14px] bg-urgent-tint p-3 text-sm font-semibold">{error}</p>}
          {!path && !error && <p className="text-sm font-semibold text-mist">Loading…</p>}
          {path && path.length === 0 && <p className="rounded-[20px] border border-line p-5 text-sm font-semibold">Your Foundation course has not started yet. Your teacher will open it when your group begins.</p>}

          {today && (
            <div className="mb-8 rounded-[20px] border border-line bg-panel p-5">
              <p className="text-[12px] font-extrabold uppercase tracking-wide text-mist">{today.catchup ? 'Catch-up lesson' : 'Today'}</p>
              <p className="mt-1 font-brand text-[20px] font-semibold">Lesson {today.lesson} · {today.title}</p>
              <p className="mt-1 text-sm font-semibold text-mist">{partsDone(today)} of {TOTAL_PARTS} parts finished{today.due_at && !today.catchup ? ` · due ${fmtWhen(today.due_at)}` : ''}</p>
              <button type="button" onClick={() => setPlay({ lesson: today.lesson, kind: (today.class_parts?.length || 0) >= PARTS_OF.class.length ? 'workbook' : 'class' })} className="focus-ring mt-4 h-12 rounded-[14px] bg-saffron px-6 text-[15px] font-extrabold text-onsaffron">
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
                            <p className="truncate text-[15px] font-extrabold">{l.lesson}. {l.title}</p>
                            <p className="text-[12px] font-semibold text-mist">
                              {locked ? `Opens ${fmtWhen(l.open_at)}` : l.finished ? `${l.points || 0} points${l.pct != null ? ` · ${Math.round(l.pct)}%` : ''}` : l.catchup ? 'No deadline' : l.due_at ? `Due ${fmtWhen(l.due_at)}` : ''}
                            </p>
                          </div>
                          <Chip chip={chip} />
                        </div>
                        {!locked && (
                          <div className="mt-3 grid grid-cols-2 gap-2">
                            {['class', 'workbook'].map((k) => (
                              <button key={k} type="button" onClick={() => setPlay({ lesson: l.lesson, kind: k })} className="focus-ring h-11 rounded-[14px] border border-line text-sm font-extrabold">
                                {k === 'class' ? 'Class' : 'Workbook'} · {(l[`${k}_parts`] || []).length}/9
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
