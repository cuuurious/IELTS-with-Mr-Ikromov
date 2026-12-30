import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import BackButton from '../../components/BackButton'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../../lib/supabaseClient'
import PageFrame from '../../components/homework/PageFrame'
import LessonScreen from '../../components/course/LessonScreen'
import SpeakingTask from '../../components/speaking/SpeakingTask'
import CourseResult from '../../components/course/CourseResult'
import CourseExtras from '../../components/course/CourseExtras'
import CourseRewards, { Star } from '../../components/course/CourseRewards'
import { loadRewards } from '../../lib/pcourseGame'
import {
  PART_LABEL,
  RESULT_COLS,
  RESULT_LABEL,
  RESULT_ORDER,
  byPart,
  courseSpeaking,
  createSaver,
  loadPath,
  niceDate,
  openLesson,
  resultText,
  submitPart,
} from '../../lib/pcourse'
import { courseToday } from '../../components/course/CourseTodayCard'
import { IntensiveFinish, IntensiveHero, IntensiveLesson, IntensivePath, markFinishSeen, pendingFinish, useIntensiveHome } from '../../components/course/IntensiveHome'

/*
 * PRACTICE COURSE — student side (2026-12-18).
 * All 20 lessons are always listed. A locked lesson shows only its number, title and a padlock: its file is
 * not even downloadable (storage rule in migration_148). One new lesson opens per day, after the one before
 * was finished on an earlier day (unless the teacher turns catch-up on); Sundays and the teacher's
 * days off never open anything.
 * A finished lesson stays open for good, with everything the student did.
 */

function Padlock({ className = 'h-5 w-5' }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="5" y="11" width="14" height="9" rx="2.5" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </svg>
  )
}
function Tick({ className = 'h-4 w-4' }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </svg>
  )
}

function useCoursePath(studentId) {
  const [path, setPath] = useState(null)
  const [results, setResults] = useState([])
  const [rewards, setRewards] = useState(null)
  const [error, setError] = useState('')
  const reload = useCallback(async () => {
    loadRewards().then((r) => r && setRewards(r))
    try {
      const [p, r] = await Promise.all([loadPath(), supabase.from('pcourse_results').select(RESULT_COLS).eq('student_id', studentId)])
      setPath(p)
      if (!r.error) setResults(r.data || [])
      setError('')
    } catch (e) {
      setError('The course could not be loaded. Check your connection and try again.')
      setPath((p) => p || [])
      console.error(e)
    }
  }, [studentId])
  useEffect(() => {
    reload()
    const onFocus = () => reload()
    window.addEventListener('focus', onFocus)
    return () => window.removeEventListener('focus', onFocus)
  }, [reload])
  return { path, results, rewards, error, reload }
}

function missingParts(step) {
  return (step.required_parts || []).filter((p) => !(step.parts || []).includes(p))
}

export default function PracticeCoursePage({ studentId, onHome, onOpenBank }) {
  const { path, results, rewards, error, reload } = useCoursePath(studentId)
  const [playing, setPlaying] = useState(null)
  const [speak, setSpeak] = useState(null) // { step, n, course }
  const [showing, setShowing] = useState(null) // step_id whose results are open
  const navigate = useNavigate()
  const { home, reload: reloadHome } = useIntensiveHome(studentId)
  const [view, setView] = useState(null) // step_id of the lesson page (the six parts) that is open
  const [finish, setFinish] = useState(null) // lesson shown on the finish screen
  const rowsOf = useMemo(() => {
    const m = {}
    results.forEach((r) => (m[r.step_id] ||= []).push(r))
    return m
  }, [results])
  // Opens the next speaking topic that is not handed in yet (or the one asked for).
  const openSpeaking = useCallback(
    (step, n) => {
      const have = byPart(results.filter((r) => r.step_id === step.step_id))
      const topic = n || (step.speaking_count > 1 && have.speaking1 && !have.speaking2 ? 2 : 1)
      setPlaying(null)
      setSpeak({ step, n: topic, course: courseSpeaking(step, topic) })
    },
    [results]
  )
  // From inside a lesson: close it first and open the speaking screen a moment later. Closing a full-screen page
  // steps back in the browser history, and that step must not close the new screen.
  const playingSpeak = useCallback(() => {
    if (!playing) return
    setPlaying(null)
    setTimeout(() => openSpeaking(playing), 500)
  }, [playing, openSpeaking])
  const today = courseToday(path)
  const afterWork = useCallback(() => {
    reload()
    reloadHome()
  }, [reload, reloadHome])
  const finishCheck = useRef(false)
  useEffect(() => {
    if (!home || !finishCheck.current) return
    finishCheck.current = false
    setFinish(pendingFinish(home, studentId))
  }, [home, studentId])

  if (path === null) return <p className="p-6 text-sm font-semibold text-mist">Loading your course…</p>

  const homeLesson = home && view ? (home.lessons || []).find((l) => l.step_id === view) : null
  const homeStep = view ? path.find((s) => s.step_id === view) : null
  const overlays = (
    <>
      {playing &&
        createPortal(
          <LessonPlayer
            step={playing}
            studentId={studentId}
            onSpeaking={playingSpeak}
            onClose={() => {
              setPlaying(null)
              finishCheck.current = true
              setTimeout(afterWork, 600) // let the last save arrive first
            }}
          />,
          document.body
        )}
      {speak &&
        createPortal(
          <SpeakingTask
            key={speak.course.key}
            task={{ html_url: '' }}
            course={speak.course}
            studentId={studentId}
            onChanged={afterWork}
            onClose={() => {
              setSpeak(null)
              finishCheck.current = true
              afterWork()
            }}
          />,
          document.body
        )}
      {finish &&
        createPortal(
          <IntensiveFinish
            lesson={finish}
            home={home}
            onClose={() => {
              markFinishSeen(studentId, finish.step_id)
              setFinish(null)
            }}
          />,
          document.body
        )}
    </>
  )

  // The new design (migration_184). Before that migration is run, home is false and the old list below shows.
  if (home) {
    return (
      <div className="flex flex-col gap-5">
        {error && <p className="rounded-[14px] bg-urgent-tint px-4 py-3 text-sm font-bold text-coral">{error}</p>}
        {homeLesson && homeStep ? (
          <>
            <IntensiveLesson
              lesson={homeLesson}
              step={homeStep}
              hasResults={(rowsOf[homeStep.step_id] || []).length > 0}
              onBack={() => {
                setView(null)
                setShowing(null)
              }}
              onOpen={(partKey) => setPlaying({ ...homeStep, startAt: partKey })}
              onSpeaking={() => openSpeaking(homeStep)}
              onResults={() => setShowing(homeStep.step_id)}
            />
            {showing === homeStep.step_id && <LessonResults step={homeStep} rows={rowsOf[homeStep.step_id]} onSpeak={(n) => openSpeaking(homeStep, n)} onClose={() => setShowing(null)} />}
          </>
        ) : (
          <>
            {onHome && (
              <div>
                <BackButton onClick={onHome}>Home</BackButton>
              </div>
            )}
            <IntensiveHero home={home} today={today} path={path} onOpen={() => (onOpenBank ? onOpenBank() : navigate('/app'))} onOpenLesson={(st) => setView(st.step_id)} />
            <CourseRewards studentId={studentId} rewards={rewards} />
            <CourseExtras studentId={studentId} />
            <IntensivePath home={home} path={path} onPick={(st) => setView(st.step_id)} />
          </>
        )}
        {overlays}
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-5">
      <section className="registan-band rounded-[28px] px-5 py-6 sm:px-8 sm:py-7">
        <p className="text-sm font-extrabold uppercase tracking-wide text-onband-dim">Intensive IELTS</p>
        <h2 className="mt-1 font-brand text-[24px] font-semibold leading-tight text-onband sm:text-[30px]">
          {today.kind === 'open' && `Today: ${today.step.title}`}
          {today.kind === 'wait' && (today.finished ? 'Today’s lesson is done' : 'The course starts soon')}
          {today.kind === 'dayoff' && 'Day off today'}
          {today.kind === 'done' && 'You finished the whole course'}
          {today.kind === 'none' && 'Your course is getting ready'}
        </h2>
        <p className="mt-2 text-[15px] text-onband-dim">
          {today.kind === 'open' && 'Finish every part of the lesson to open the next one.'}
          {today.kind === 'wait' && (today.opens ? `${today.finished ? 'The next lesson' : today.step.title} opens on ${niceDate(today.opens)}.` : 'The next lesson opens after you finish this one.')}
          {today.kind === 'dayoff' && (today.opens ? `No new lesson today. The next one opens on ${niceDate(today.opens)}.` : 'No new lesson today.')}
          {today.kind === 'done' && 'Well done. You can open any lesson again to review it.'}
          {today.kind === 'none' && 'Mr Ikromov is adding the lessons.'}
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          {today.kind === 'open' && (
            <button
              type="button"
              onClick={() => setPlaying(today.step)}
              disabled={!today.step.has_file}
              className="focus-ring h-11 rounded-[14px] bg-saffron px-5 text-sm font-extrabold text-[#17213a] hover:brightness-105 disabled:opacity-50"
            >
              {today.step.has_file ? (today.step.started_at ? 'Continue the lesson' : 'Start the lesson') : 'Coming soon'}
            </button>
          )}
          <span className="rounded-[12px] bg-white/15 px-3 py-2 text-sm font-extrabold text-onband">
            {today.finished} of {path.length || 20} lessons finished
          </span>
        </div>
      </section>

      {error && <p className="rounded-[14px] bg-urgent-tint px-4 py-3 text-sm font-bold text-coral">{error}</p>}

      <CourseRewards studentId={studentId} rewards={rewards} />
      <CourseExtras studentId={studentId} />

      <ul className="grid grid-cols-1 items-start gap-3 md:grid-cols-2">
        {path.map((s) => {
          const miss = missingParts(s)
          const locked = s.state === 'locked'
          const isOpen = s.state === 'open'
          const done = s.state === 'finished'
          const star = (rewards?.stars || []).find((x) => x.step_id === s.step_id)
          return (
            <li
              key={s.step_id}
              className={`rounded-[20px] border p-4 ${showing === s.step_id ? 'md:col-span-2' : ''} ${locked ? 'border-line bg-panel-2 opacity-80' : isOpen ? 'border-brass bg-panel ring-2 ring-brass/30' : 'border-line bg-panel'}`}
            >
              <div className="flex items-center gap-3">
                <span
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-[12px] font-brand text-lg font-semibold ${done ? 'bg-brass text-onbrass' : isOpen ? 'bg-saffron text-[#17213a]' : 'bg-panel text-mist ring-1 ring-inset ring-line'}`}
                >
                  {done ? <Tick className="h-5 w-5" /> : locked ? <Padlock /> : s.step_no}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[16px] font-extrabold text-paper">{s.title}</p>
                  <p className="text-xs font-bold text-paper-dim">
                    {done && 'Finished'}
                    {isOpen && (s.started_at ? 'In progress' : 'Open')}
                    {locked && (s.opens_on ? `Opens on ${niceDate(s.opens_on)}` : s.step_no > 1 ? `Finish lesson ${s.step_no - 1} first` : 'Locked')}
                  </p>
                </div>
                {star && (
                  <span title={star.status === 'confirmed' ? 'Star confirmed' : 'Star, waiting for the teacher to confirm'} className="shrink-0 text-saffron">
                    <Star hollow={star.status !== 'confirmed'} className="h-6 w-6" />
                    <span className="sr-only">{star.status === 'confirmed' ? 'Star confirmed' : 'Star waiting for the teacher'}</span>
                  </span>
                )}
                {!locked && (
                  <button
                    type="button"
                    onClick={() => setPlaying(s)}
                    disabled={!s.has_file}
                    className={`focus-ring h-10 shrink-0 rounded-[12px] px-4 text-sm font-extrabold disabled:opacity-50 ${isOpen ? 'bg-brass text-onbrass' : 'bg-panel-2 text-paper ring-1 ring-inset ring-line'} hover:brightness-105`}
                  >
                    {done ? 'Review' : s.started_at ? 'Continue' : 'Start'}
                  </button>
                )}
              </div>
              {!locked && (s.required_parts || []).length > 0 && (
                <ul className="mt-3 flex flex-wrap gap-1.5">
                  {(s.required_parts || []).map((p) => {
                    const ok = (s.parts || []).includes(p)
                    return (
                      <li
                        key={p}
                        className={`inline-flex items-center gap-1 rounded-[10px] px-2 py-1 text-xs font-extrabold ${ok ? 'bg-brass text-onbrass' : 'bg-panel-2 text-paper-dim ring-1 ring-inset ring-line'}`}
                      >
                        {ok ? <Tick className="h-3 w-3" /> : <span className="h-3 w-3 rounded-[4px] ring-1 ring-inset ring-current" />}
                        {PART_LABEL[p] || p}
                      </li>
                    )
                  })}
                </ul>
              )}
              {!locked && (rowsOf[s.step_id] || []).length > 0 && (
                <p className="mt-2 text-xs font-extrabold text-paper">
                  {RESULT_ORDER.filter((p) => byPart(rowsOf[s.step_id])[p])
                    .map((p) => `${RESULT_LABEL[p]}: ${resultText(byPart(rowsOf[s.step_id])[p])}`)
                    .join(' · ')}
                </p>
              )}
              {!locked && s.has_file && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {s.speaking_count > 0 && !(s.parts || []).includes('speaking') && (
                    <button type="button" onClick={() => openSpeaking(s)} className="focus-ring h-9 rounded-[12px] bg-speaking px-3 text-xs font-extrabold text-white hover:brightness-105">
                      Speaking test{s.speaking_count > 1 ? ` (${byPart(rowsOf[s.step_id]).speaking1 ? 2 : 1} of 2)` : ''}
                    </button>
                  )}
                  {(rowsOf[s.step_id] || []).length > 0 && showing !== s.step_id && (
                    <button type="button" onClick={() => setShowing(s.step_id)} className="focus-ring h-9 rounded-[12px] bg-panel-2 px-3 text-xs font-extrabold text-paper ring-1 ring-inset ring-line">
                      My results and feedback
                    </button>
                  )}
                </div>
              )}
              {showing === s.step_id && <LessonResults step={s} rows={rowsOf[s.step_id]} onSpeak={(n) => openSpeaking(s, n)} onClose={() => setShowing(null)} />}
              {isOpen && miss.length > 0 && s.started_at && (
                <p className="mt-2 text-xs font-bold text-paper-dim">Still to do: {miss.map((p) => (byPart(rowsOf[s.step_id])[p] ? `${PART_LABEL[p]} (look at every mistake and its explanation)` : PART_LABEL[p] || p)).join(', ')}.</p>
              )}
            </li>
          )
        })}
      </ul>

      {playing &&
        createPortal(
          <LessonPlayer
            step={playing}
            studentId={studentId}
            onSpeaking={playingSpeak}
            onClose={() => {
              setPlaying(null)
              finishCheck.current = true
              setTimeout(afterWork, 600) // let the last save arrive first
            }}
          />,
          document.body
        )}

      {speak &&
        createPortal(
          <SpeakingTask
            key={speak.course.key}
            task={{ html_url: '' }}
            course={speak.course}
            studentId={studentId}
            onChanged={afterWork}
            onClose={() => {
              setSpeak(null)
              finishCheck.current = true
              afterWork()
            }}
          />,
          document.body
        )}
    </div>
  )
}

function LessonPlayer({ step, studentId, onClose, onSpeaking }) {
  const [page, setPage] = useState(null)
  const [error, setError] = useState('')
  const [tryNo, setTryNo] = useState(0)
  const [stale, setStale] = useState(false)
  const [status, setStatus] = useState('Your work is saved on the site as you go.')
  const saver = useRef(null)

  useEffect(() => {
    let cancelled = false
    setError('')
    openLesson(step, studentId).then(
      (r) => {
        if (cancelled) return
        saver.current = createSaver({
          stepId: step.step_id,
          studentId,
          rev: r.rev,
          onStatus: (x) => {
            if (x.stale) setStale(true)
            else if (x.error) setError('Your work could not be saved yet. Check your connection; it keeps trying.')
            else {
              setError('')
              setStatus(x.finished ? 'Lesson finished. Go back to see your points and your next lesson.' : 'Saved.')
            }
          },
        })
        setPage(r.page)
      },
      (e) => !cancelled && setError(e.message || 'This lesson could not be opened.')
    )
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step.step_id, tryNo])

  // Leaving the lesson: send whatever was not saved yet.
  useEffect(() => () => saver.current?.flush(), [])
  const back = useRef(null)

  const cover = stale ? (
    <div className="mx-auto max-w-md p-6 text-center">
      <p className="font-brand text-[20px] font-semibold text-paper">This lesson was opened somewhere else</p>
      <p className="mt-2 text-sm font-semibold text-paper-dim">You have newer work from another tab or device. Close this one and open the lesson again to continue from there.</p>
      <button type="button" onClick={onClose} className="focus-ring mt-4 h-11 rounded-[14px] bg-saffron px-5 text-sm font-extrabold text-[#17213a]">Close this lesson</button>
    </div>
  ) : error && !page ? (
    <div className="mx-auto max-w-md p-6 text-center">
      <button type="button" onClick={() => setTryNo((n) => n + 1)} className="focus-ring h-11 rounded-[14px] bg-saffron px-5 text-sm font-extrabold text-[#17213a]">Try again</button>
    </div>
  ) : null

  return <PageFrame title={step.title} kicker="Intensive IELTS" body={page && <LessonScreen page={page} start={step.startAt || null} onState={(m) => saver.current?.push(m)} onSubmit={(part, payload) => submitPart(step.step_id, part, payload || {}).then((r) => r.unlock)} onSpeaking={onSpeaking} back={back} />} bodyBack={back} error={error} onClose={onClose} status={status} cover={cover} onCloseCover={onClose} />
}

/* The results of one lesson: scores, AI feedback and the speaking test. */
function LessonResults({ step, rows, onSpeak, onClose }) {
  const latest = byPart(rows, 'latest')
  const parts = RESULT_ORDER.filter((p) => latest[p])
  const [part, setPart] = useState(parts.find((p) => p.startsWith('writing')) || parts[0])
  return (
    <div className="mt-3 flex flex-col gap-3 rounded-[16px] bg-panel-2/60 p-3">
      <div className="flex flex-wrap gap-1.5">
        {parts.map((p) => (
          <button key={p} type="button" onClick={() => setPart(p)} aria-pressed={p === part} className={`focus-ring h-9 rounded-[12px] px-3 text-xs font-extrabold ${p === part ? 'bg-brass text-onbrass' : 'bg-panel text-paper ring-1 ring-inset ring-line'}`}>
            {RESULT_LABEL[p]}
          </button>
        ))}
        <button type="button" onClick={onClose} className="focus-ring ml-auto h-9 rounded-[12px] px-3 text-xs font-extrabold text-paper-dim">Close</button>
      </div>
      {part && <CourseResult key={latest[part].id} id={latest[part].id} step={step} />}
      {part?.startsWith('speaking') && (
        <button type="button" onClick={() => onSpeak(Number(part.slice(-1)))} className="focus-ring h-10 self-start rounded-[12px] bg-panel px-4 text-sm font-extrabold text-paper ring-1 ring-inset ring-line">Take this speaking test again</button>
      )}
    </div>
  )
}
