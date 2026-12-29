import { useEffect, useMemo, useRef, useState } from 'react'
import { supabase } from '../lib/supabaseClient'
import { MIN_WORDS, countWords, formatClock } from '../lib/writingMock'
import { readSession, writeSession } from '../lib/sessionState'
import { fetchServerClockOffsetStrict } from './MockExams'
import Icon from './Icon'

const AUTOSAVE_MS = 5000

/*
 * ================================================================
 * WRITING MOCK EXAM
 * ================================================================
 * Shipped 2026-09-24 (migration_34). Self-service, sitting right next
 * to MockExams.jsx inside MockTestCenter's "Take a Test" tab — same
 * pattern: pick an exam, sit it, done. No teacher, no group, no
 * homework row involved anywhere.
 *
 * This is a BRAND NEW system — writing_mock_exams / writing_mock_
 * attempts — deliberately separate from the older homeworks.
 * homework_type='writing_mock' + submissions.mock_essay flow
 * (WritingMockTest.jsx), per Jasur's own words: "everything teacher
 * posts is homework be it full or not full writing they are separate"
 * and "only when students take the full mock which will be in a
 * different dashboard not in a homework". Anything a teacher assigns
 * stays AI-graded homework; this is the wholly separate self-service
 * mock that a writing examiner marks by hand, read from a completely
 * different pair of tables the writing examiner queue reads from.
 *
 * Grading is human, not instant — after submit, a writing examiner
 * marks it from WritingExaminerDashboard.jsx, and the band/feedback
 * shows up on the Overview tab of this same Mock Test Center.
 * ================================================================
 */

export function tasksFor(exam) {
  return exam.task1_prompt ? ['task1', 'task2'] : ['task2']
}

export default function WritingMockExam({ selfId }) {
  const [exams, setExams] = useState([])
  const [pastAttempts, setPastAttempts] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [activeAttempt, setActiveAttempt] = useState(null) // { exam, attempt }

  const loadAll = async () => {
    setLoading(true)
    setError('')

    const [
      { data: examRows, error: examsError },
      { data: attemptRows, error: attemptsError },
    ] = await Promise.all([
      supabase
        .from('writing_mock_exams')
        .select('*')
        .eq('is_active', true)
        .order('sort_order', { ascending: true }),
      supabase
        .from('writing_mock_attempts')
        .select('*')
        .eq('student_id', selfId)
        .order('started_at', { ascending: false }),
    ])

    if (examsError) setError(examsError.message || 'Could not load writing mocks.')
    if (attemptsError) console.error('Failed to load writing mock attempts:', attemptsError)

    setExams(examRows || [])
    setPastAttempts(attemptRows || [])
    setLoading(false)
  }

  useEffect(() => {
    if (!selfId) return
    loadAll()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selfId])

  // An unsubmitted attempt (student minimized or closed the tab
  // mid-test) resumes straight back into the timed window — same
  // convention as WritingMockTest.jsx's "Resume Mock Test".
  const inProgress = pastAttempts.find((a) => !a.submitted_at)

  // Look for an unsubmitted attempt at this exam, retrying a failed read
  // with backoff (2026-10-06 review). Returns { existing } or { error }.
  const findInProgress = async (examId) => {
    let lastError = null
    for (let i = 0; i < 4; i += 1) {
      if (i > 0) await new Promise((resolve) => setTimeout(resolve, 1000 * 2 ** (i - 1)))
      const { data, error: lookupError } = await supabase
        .from('writing_mock_attempts')
        .select('*')
        .eq('exam_id', examId)
        .eq('student_id', selfId)
        .is('submitted_at', null)
        .order('started_at', { ascending: false })
        .limit(1)
        .maybeSingle()
      if (!lookupError) return { existing: data || null }
      lastError = lookupError
      console.error('Could not check for an in-progress writing attempt:', lookupError)
    }
    return { error: lastError }
  }

  // 2026-10-06 review: if loading past attempts had failed, `inProgress`
  // was empty and Start inserted a second attempt (fresh clock, empty
  // essay). Now Start checks again first and resumes anything unsubmitted;
  // if that check keeps failing it shows an error instead of inserting.
  // Only one unsubmitted attempt per student+exam is allowed in the
  // database now, so a lost race (23505) resumes the winner.
  const startExam = async (exam) => {
    setError('')

    const found = await findInProgress(exam.id)
    if (found.error) {
      setError("Couldn't check for a writing test already in progress. Please check your connection and try again.")
      return
    }
    if (found.existing) {
      setActiveAttempt({ exam, attempt: found.existing })
      return
    }

    const { data, error: startError } = await supabase
      .from('writing_mock_attempts')
      .insert({ exam_id: exam.id, student_id: selfId })
      .select('*')
      .single()

    if (startError) {
      if (startError.code === '23505') {
        const again = await findInProgress(exam.id)
        if (again.existing) {
          setActiveAttempt({ exam, attempt: again.existing })
          return
        }
      }
      setError(startError.message || 'Could not start this writing mock.')
      return
    }

    setActiveAttempt({ exam, attempt: data })
  }

  const resumeExam = (attempt) => {
    const exam = exams.find((e) => e.id === attempt.exam_id)
    if (!exam) return
    setActiveAttempt({ exam, attempt })
  }

  if (activeAttempt) {
    return (
      <WritingTaker
        exam={activeAttempt.exam}
        attempt={activeAttempt.attempt}
        onDone={() => {
          setActiveAttempt(null)
          loadAll()
        }}
        onMinimize={() => {
          setActiveAttempt(null)
          loadAll()
        }}
      />
    )
  }

  return (
    <div className="ticket rounded-2xl p-5 sm:p-6 flex flex-col gap-5">
      <div>
        <div className="text-[10px] uppercase tracking-[0.18em] text-brass font-mono">
          Full writing mocks
        </div>

        <h2 className="font-display text-2xl sm:text-3xl mt-1">Writing Mock Test</h2>

        <p className="text-sm text-mist mt-1.5 max-w-md">
          Sit a full, timed writing test under real IELTS conditions. A writing examiner marks it
          by hand afterwards — check the Overview tab for your band and feedback once it's ready.
        </p>
      </div>

      <div className="border-t border-line pt-4">
        {loading && <p className="text-sm text-mist">Loading writing mocks…</p>}

        {!loading && error && <p className="text-sm text-coral">{error}</p>}

        {!loading && !error && inProgress && (
          <button
            type="button"
            onClick={() => resumeExam(inProgress)}
            className="focus-ring mb-4 w-full flex items-center justify-between rounded-xl border border-brass/40 bg-brass/10 px-4 py-3 text-left transition hover:bg-brass/15"
          >
            <span className="text-sm font-medium text-paper">
              Resume your writing mock in progress
            </span>
            <span className="text-sm font-semibold text-brass">Resume →</span>
          </button>
        )}

        {!loading && !error && exams.length === 0 && (
          <p className="text-sm text-mist">
            No writing mocks published yet — check back soon.
          </p>
        )}

        {!loading && !error && exams.length > 0 && (
          <div className="grid gap-3 sm:grid-cols-2">
            {exams.map((exam) => (
              <button
                key={exam.id}
                type="button"
                disabled={Boolean(inProgress)}
                onClick={() => startExam(exam)}
                className="focus-ring group flex flex-col justify-between rounded-xl border border-line bg-panel-2 p-4 text-left transition hover:border-brass/40 hover:bg-panel disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <div>
                  <span className="inline-flex items-center rounded-full bg-brass/15 px-2.5 py-1 text-[11px] font-semibold text-brass">
                    Writing
                  </span>
                  <p className="mt-2.5 font-display text-sm text-paper">{exam.title}</p>
                  <p className="mt-1 text-xs text-mist">
                    {exam.time_limit_minutes} minutes ·{' '}
                    {exam.task1_prompt ? 'Task 1 + Task 2' : 'Task 2 only'}
                  </p>
                </div>
                <span className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-brass group-hover:text-brass-dim">
                  Start test <span aria-hidden>→</span>
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

export function WritingTaker({ exam, attempt, onDone, onMinimize }) {
  const tasks = useMemo(() => tasksFor(exam), [exam])
  const [activeTask, setActiveTask] = useState(() => {
    const saved = readSession(`ielts:writingPart:${attempt.id}`, null)
    return saved && tasks.includes(saved) ? saved : tasks[0]
  })
  const [imageLightboxOpen, setImageLightboxOpen] = useState(false)

  const [texts, setTexts] = useState({
    task1: attempt.task1_text || '',
    task2: attempt.task2_text || '',
  })

  // Server deadline + teacher pause (migration_62, 2026-09-29) — same model
  // as MockExams.jsx's ExamTaker: deadline_at is set by the database when
  // the attempt is created and only a teacher can move it (pause/resume,
  // extra time). Falls back to started_at + the exam's limit for a row
  // created before migration_62, and to 60 minutes if the exam object
  // passed in has no time_limit_minutes at all.
  const [deadlineMs, setDeadlineMs] = useState(() =>
    attempt.deadline_at
      ? new Date(attempt.deadline_at).getTime()
      : new Date(attempt.started_at).getTime() + (exam.time_limit_minutes || 60) * 60_000
  )
  const [pausedAt, setPausedAt] = useState(() =>
    attempt.paused_at ? new Date(attempt.paused_at).getTime() : null
  )
  const [endedExternally, setEndedExternally] = useState(null) // 'submitted' | 'deleted' | null

  // Server clock (2026-10-06): serverNow - Date.now(), measured once on
  // mount via server_now() (0 if that fails), so a wrong clock on the
  // student's computer can't change their time left or auto-submit early.
  const clockOffsetRef = useRef(0)
  const [clockReady, setClockReady] = useState(false)
  const serverNow = () => Date.now() + clockOffsetRef.current
  // Measured again every 2 minutes, and retried until it works (2026-11-17):
  // one failed measurement used to leave the whole test on the student's own
  // clock, so a fast or slow device clock cut the time short or stretched it.
  useEffect(() => {
    let cancelled = false
    let timer = null
    const measure = async (tries) => {
      const offset = await fetchServerClockOffsetStrict()
      if (cancelled) return
      if (offset !== null) {
        clockOffsetRef.current = offset
        setClockReady(true)
        timer = setTimeout(() => measure(0), 120_000)
      } else {
        timer = setTimeout(() => measure(tries + 1), tries < 3 ? 2000 : 10_000)
      }
    }
    measure(0)
    return () => {
      cancelled = true
      if (timer) clearTimeout(timer)
    }
  }, [])

  // At least 1 second until the server clock is known, so a wrong device
  // clock can't flash "time is up" and lock the essay box on start.
  const [remaining, setRemaining] = useState(() =>
    Math.max(1, Math.round((deadlineMs - (pausedAt ?? Date.now())) / 1000))
  )

  const [submitting, setSubmitting] = useState(false)
  const [lastSavedAt, setLastSavedAt] = useState(null)
  const [error, setError] = useState('')

  const textsRef = useRef(texts)
  textsRef.current = texts

  const tabSwitchCountRef = useRef(attempt.tab_switch_count || 0)
  const submittedRef = useRef(false)
  const submittingRef = useRef(false)

  const finishTest = async ({ auto = false } = {}) => {
    if (submittedRef.current || submittingRef.current) return

    submittingRef.current = true
    setSubmitting(true)
    setError('')

    try {
      // 29 Dec 2026: a tab left open with empty boxes (the student wrote on another device, or
      // never started) must not wipe the essay already saved, so empty boxes are not sent.
      const t1 = textsRef.current.task1, t2 = textsRef.current.task2
      const { error: updateError } = await supabase
        .from('writing_mock_attempts')
        .update({
          ...(t1 && t1.trim() ? { task1_text: t1 } : {}),
          ...(t2 && t2.trim() ? { task2_text: t2 } : {}),
          tab_switch_count: tabSwitchCountRef.current,
          submitted_at: new Date(serverNow()).toISOString(), // server re-stamps it (2026-10-06)
          auto_submitted: auto,
        })
        .eq('id', attempt.id)

      if (updateError) throw updateError

      submittedRef.current = true
      onDone()
    } catch (err) {
      console.error('Writing mock submit failed:', err)
      setError(err?.message || 'Could not submit — please try again.')
    } finally {
      submittingRef.current = false
      setSubmitting(false)
    }
  }

  useEffect(() => {
    if (endedExternally) return

    if (pausedAt) {
      setRemaining(Math.max(0, Math.round((deadlineMs - pausedAt) / 1000)))
      return
    }

    const tick = () => {
      const left = Math.max(0, Math.round((deadlineMs - serverNow()) / 1000))
      setRemaining(clockReady ? left : Math.max(1, left))

      // Don't auto-submit off the local clock before the server offset is
      // known (2026-10-06) — a fast laptop clock could end the test early.
      if (left <= 0 && clockReady && !submittedRef.current && !submittingRef.current) {
        finishTest({ auto: true })
      }
    }

    tick()
    const id = setInterval(tick, 1000)
    return () => clearInterval(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deadlineMs, pausedAt, endedExternally, clockReady])

  // Poll this attempt's own row for teacher actions — pause/resume, extra
  // time, "end section now", or the sitting being cancelled.
  const lastBeatRef = useRef(0)
  useEffect(() => {
    if (endedExternally) return
    let cancelled = false

    const id = setInterval(async () => {
      if (submittedRef.current) return
      const { data: row, error: pollError } = await supabase
        .from('writing_mock_attempts')
        // Only the status columns (2026-10-06) — select('*') re-downloaded
        // both essays every 5 s.
        .select('id, submitted_at, deadline_at, paused_at')
        .eq('id', attempt.id)
        .maybeSingle()

      if (cancelled || pollError) return

      // Presence heartbeat (2026-10-14, same as Listening/Reading): the
      // autosave only writes when the essay changed, so a student thinking
      // or planning looked "offline" in Live Mocks. A tiny write at most
      // every 30 s lets the server trigger move last_seen_at.
      if (row && !row.submitted_at && Date.now() - lastBeatRef.current >= 30_000) {
        lastBeatRef.current = Date.now()
        supabase
          .from('writing_mock_attempts')
          .update({ tab_switch_count: tabSwitchCountRef.current })
          .eq('id', attempt.id)
          .then(({ error: beatError }) => {
            if (beatError) console.error('Presence heartbeat failed:', beatError)
          })
      }

      if (!row) {
        submittedRef.current = true
        setEndedExternally('deleted')
        return
      }
      if (row.submitted_at && !submittingRef.current) {
        submittedRef.current = true
        setEndedExternally('submitted')
        return
      }
      if (row.deadline_at) {
        const serverDeadline = new Date(row.deadline_at).getTime()
        setDeadlineMs((prev) => (prev === serverDeadline ? prev : serverDeadline))
      }
      const nextPaused = row.paused_at ? new Date(row.paused_at).getTime() : null
      setPausedAt((prev) => (prev === nextPaused ? prev : nextPaused))
    }, 5000)

    return () => {
      cancelled = true
      clearInterval(id)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [endedExternally])

  // Only save when something actually changed (2026-09-30 speed-up) —
  // this used to write every 5 s even with nobody typing, and every
  // write is also pushed live to teachers/examiners over Realtime.
  // Starts as what's already saved, so an untouched essay isn't re-sent.
  const lastAutosavedRef = useRef(
    JSON.stringify({
      task1_text: attempt.task1_text || '',
      task2_text: attempt.task2_text || '',
      tab_switch_count: attempt.tab_switch_count || 0,
    })
  )

  useEffect(() => {
    const id = setInterval(() => {
      if (submittedRef.current) return

      const payload = {
        task1_text: textsRef.current.task1,
        task2_text: textsRef.current.task2,
        tab_switch_count: tabSwitchCountRef.current,
      }
      const key = JSON.stringify(payload)
      if (key === lastAutosavedRef.current) return

      supabase
        .from('writing_mock_attempts')
        .update(payload)
        .eq('id', attempt.id)
        .then(({ error: autosaveError }) => {
          if (autosaveError) {
            console.error('Autosave failed:', autosaveError)
            return
          }
          lastAutosavedRef.current = key
          setLastSavedAt(new Date())
        })
    }, AUTOSAVE_MS)

    return () => clearInterval(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    const handler = (e) => {
      if (submittedRef.current) return
      e.preventDefault()
      e.returnValue = ''
    }

    window.addEventListener('beforeunload', handler)
    return () => window.removeEventListener('beforeunload', handler)
  }, [])

  // Quiet integrity log — same convention as WritingMockTest.jsx.
  useEffect(() => {
    let away = false

    const markAway = () => {
      if (!away && !submittedRef.current) {
        away = true
        tabSwitchCountRef.current += 1
      }
    }

    const markBack = () => {
      away = false
    }

    const onVisibility = () => {
      if (document.hidden) markAway()
      else markBack()
    }

    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('blur', markAway)
    window.addEventListener('focus', markBack)

    return () => {
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('blur', markAway)
      window.removeEventListener('focus', markBack)
    }
  }, [])

  // No "Submit Now" and no "Minimize" any more (2026-09-29) — same rule
  // Jasur set for Listening/Reading ("submit button shouldnt be
  // available") and his "students can freely press back to dashboard and
  // interrupt the mock": Writing ends only when its time runs out, or when
  // the teacher ends it from Live Mocks. `onMinimize` is still accepted as
  // a prop so existing callers don't break, but nothing calls it.
  void onMinimize

  const blockPaste = (e) => e.preventDefault()

  const timeUp = remaining <= 0

  if (endedExternally) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-slate-900 shadow-sm">
        <p className="text-lg font-bold">
          {endedExternally === 'deleted'
            ? 'This sitting was cancelled by your teacher.'
            : 'Your teacher has ended the Writing test.'}
        </p>
        <p className="mt-2 text-sm text-slate-500">
          {endedExternally === 'deleted'
            ? 'Please wait — you will be taken back in a moment.'
            : 'Your writing up to the last save has been recorded. Please wait a moment.'}
        </p>
      </div>
    )
  }

  // REAL-EXAM LAYOUT (2026-09-29) — Jasur: "in task 1, the graph has to
  // be on the left side of the screen, like in the screenshot i sent you.
  // task 2 has to be like in the screenshot as well." His screenshots of
  // the real computer-delivered test: pink bar on top; a "Part 1" box
  // with "You should spend about 20 minutes on this task. Write at least
  // 150 words."; below it a split screen — the task (and Task 1's chart)
  // on the LEFT, the answer box on the RIGHT with "Word count: N" under
  // it; ← / → arrows bottom-right; and a footer with "Part 1  0 of 1" /
  // "Part 2  [2]". The whole screen never scrolls — only the task pane
  // (e.g. a tall chart) scrolls on its own, and the answer box.
  const partNo = (t) => (t === 'task1' ? 1 : 2)
  const partGuide = (t) =>
    t === 'task1'
      ? `You should spend about 20 minutes on this task. Write at least ${MIN_WORDS.task1 || 150} words.`
      : `You should spend about 40 minutes on this task. Write at least ${MIN_WORDS.task2 || 250} words.`
  const activeIdx = Math.max(0, tasks.indexOf(activeTask))
  const goTask = (t) => {
    setActiveTask(t)
    writeSession(`ielts:writingPart:${attempt.id}`, t)
  }

  return (
    // Same look as the official computer test (2026-10-14) — see .cd-exam.
    <div className="cd-exam fixed inset-0 z-[9999] flex flex-col overflow-hidden">
      <div className="relative z-20 flex min-h-14 shrink-0 items-center justify-between gap-3 bg-panel pl-4 pr-4">
        <div className="flex min-w-0 items-center gap-6">
          <span className="shrink-0 select-none text-[20px] font-bold leading-none tracking-tight">Mr Ikromov</span>
          <div className="min-w-0 leading-tight">
            <p className="truncate font-semibold">{exam.title}</p>
            <p
              className={`flex items-center gap-1.5 text-[15px] tabular-nums ${remaining <= 60 ? 'animate-pulse' : ''}`}
              style={{ color: remaining <= 300 ? '#b3261e' : undefined }}
              title={formatClock(remaining)}
            >
              <Icon name="timer" className="h-4 w-4" />
              {remaining >= 60
                ? `${Math.ceil(remaining / 60)} minute${Math.ceil(remaining / 60) === 1 ? '' : 's'} left`
                : `${Math.max(0, Math.ceil(remaining))} seconds left`}
            </p>
          </div>
        </div>
        {lastSavedAt && (
          <span className="hidden shrink-0 text-sm text-mist sm:inline">Saved {lastSavedAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
        )}
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-4 pt-4">
        <div className="mx-4 shrink-0 rounded-[4px] border border-line bg-[#f1f2ec] px-4 py-3">
          <p className="font-bold">Part {partNo(activeTask)}</p>
          <p>{partGuide(activeTask)}</p>
        </div>

        <div className="relative min-h-0 flex-1">
          {tasks.map((t) => {
            if (t !== activeTask) return null

            const prompt = t === 'task1' ? exam.task1_prompt : exam.task2_prompt
            const image = t === 'task1' ? exam.task1_image_url : null
            const words = countWords(texts[t])

            return (
              <div
                key={t}
                className="grid h-full grid-cols-1 gap-5 overflow-y-auto overscroll-contain px-4 pb-20 lg:grid-cols-2 lg:gap-0 lg:overflow-hidden lg:pb-0"
              >
                {/* LEFT — the task itself (and Task 1's chart/graph/table). */}
                <div className="pt-2 lg:h-full lg:overflow-y-auto lg:overscroll-contain lg:border-r-2 lg:border-black/50 lg:pr-6">
                  {prompt && (
                    <p className="whitespace-pre-wrap leading-6 text-paper">
                      {prompt}
                    </p>
                  )}
                  {image && (
                    <button
                      type="button"
                      onClick={() => setImageLightboxOpen(true)}
                      className="focus-ring mt-4 block w-full cursor-zoom-in"
                      title="Click to enlarge"
                    >
                      <img
                        src={image}
                        alt="Task 1 chart"
                        className="w-full rounded-sm border border-line bg-white object-contain"
                      />
                    </button>
                  )}
                </div>

                {/* RIGHT — the answer box, "Word count: N" underneath. */}
                <div className="flex min-h-[320px] flex-col pt-2 lg:h-full lg:pl-6 lg:pb-20">
                  <textarea
                    value={texts[t]}
                    onChange={(e) => setTexts((prev) => ({ ...prev, [t]: e.target.value }))}
                    onPaste={blockPaste}
                    onDrop={blockPaste}
                    onContextMenu={(e) => e.preventDefault()}
                    disabled={submitting || timeUp || Boolean(pausedAt)}
                    className="focus-ring min-h-0 w-full flex-1 resize-none rounded-[3px] border border-[#535353] bg-white px-3 py-2 leading-6 text-black"
                    spellCheck={false}
                    autoCorrect="off"
                    autoCapitalize="off"
                    aria-label={`Part ${partNo(t)} answer`}
                  />
                  <p className="mt-2 shrink-0 text-paper">Words: {words}</p>
                  {error && <p className="mt-1 text-sm text-coral">{error}</p>}
                  {timeUp && (
                    <p className="mt-1 text-sm text-mist">
                      Time's up — {submitting ? 'submitting your answer…' : 'your answer is being submitted.'}
                    </p>
                  )}
                </div>

                {image && imageLightboxOpen && (
                  <div
                    className="fixed inset-0 z-[999999] flex items-center justify-center bg-black/80 p-6"
                    onClick={() => setImageLightboxOpen(false)}
                  >
                    <img
                      src={image}
                      alt="Task 1 chart, enlarged"
                      className="max-h-full max-w-full rounded-lg border border-line bg-white object-contain"
                    />
                    <button
                      type="button"
                      onClick={() => setImageLightboxOpen(false)}
                      className="focus-ring absolute top-5 right-5 flex h-10 w-10 items-center justify-center rounded-full border border-line bg-panel text-paper transition hover:border-brass hover:text-brass"
                      title="Close"
                    >
                      ✕
                    </button>
                  </div>
                )}
              </div>
            )
          })}

          {tasks.length > 1 && (
            <div className="pointer-events-none absolute bottom-2 right-4 z-10 flex gap-[3px]">
              <button
                type="button"
                onClick={() => activeIdx > 0 && goTask(tasks[activeIdx - 1])}
                disabled={activeIdx <= 0}
                title="Previous part"
                aria-label="Previous part"
                className={`pointer-events-auto focus-ring flex h-14 w-[55px] items-center justify-center rounded-[3px] text-white ${
                  activeIdx > 0 ? 'bg-[#535353] hover:bg-[#333]' : 'cursor-default bg-[#dddddd]'
                }`}
              >
                <Icon name="arrow-left" className="h-[26px] w-[26px]" strokeWidth={3} />
              </button>
              <button
                type="button"
                onClick={() => activeIdx < tasks.length - 1 && goTask(tasks[activeIdx + 1])}
                disabled={activeIdx >= tasks.length - 1}
                title="Next part"
                aria-label="Next part"
                className={`pointer-events-auto focus-ring flex h-14 w-[55px] items-center justify-center rounded-[3px] text-white ${
                  activeIdx < tasks.length - 1 ? 'bg-black hover:bg-[#222]' : 'cursor-default bg-[#dddddd]'
                }`}
              >
                <Icon name="arrow-right" className="h-[26px] w-[26px]" strokeWidth={3} />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Footer part navigator — "Part 1  0 of 1" for the part you're not
          on (1 of 1 once anything is written), "Part 2  [2]" for the one
          you're on. */}
      <div className="flex shrink-0 items-stretch bg-panel text-[#535353]">
        {tasks.map((t) =>
          t === activeTask ? (
            <div key={t} className="flex flex-1 items-center">
              <span className="px-5 py-4 font-semibold text-black">Part {partNo(t)}</span>
              <span className="relative flex h-[26px] min-w-[22px] items-center justify-center rounded-[3px] border-[1.6px] border-[#418ec8] px-1 font-bold text-black">
                <span
                  className="absolute -top-[9px] left-0 right-0 h-[3px]"
                  style={{ backgroundColor: texts[t].trim() ? '#358e14' : '#d7d7d7' }}
                  aria-hidden
                />
                {partNo(t)}
              </span>
            </div>
          ) : (
            <button
              key={t}
              type="button"
              onClick={() => goTask(t)}
              className="focus-ring flex shrink-0 items-center gap-4 px-5 py-4 hover:bg-black/5"
            >
              <span className="font-semibold text-black">Part {partNo(t)}</span>
              <span className="text-[#757575]">{texts[t].trim() ? 1 : 0} of 1</span>
            </button>
          )
        )}
      </div>

      {pausedAt && (
        <div className="fixed inset-0 z-[10001] flex items-center justify-center bg-black/70 p-6">
          <div className="max-w-md rounded-xl bg-white px-8 py-7 text-center text-slate-900 shadow-2xl">
            <p className="text-xl font-bold">Your test has been paused</p>
            <p className="mt-2 text-sm text-slate-600">
              Your teacher has paused this test. The timer is stopped and your writing is saved.
              It will continue from exactly where you are when your teacher resumes it.
            </p>
          </div>
        </div>
      )}
    </div>
  )
}
