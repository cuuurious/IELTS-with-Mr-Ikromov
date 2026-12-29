import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../../lib/supabaseClient'
import { roundOverallBand, formatBand } from '../../lib/ieltsBands'
import {
  SKILLS,
  skillOfHomework,
  homeworkState,
  formatDue,
  STATE_PILL,
} from '../../lib/skills'
import { SkillIcon } from '../../components/SkillArt'
import TargetBandModal from '../../components/TargetBandModal'
import { firstNameOf } from '../../lib/names'
import { CourseTodayCard } from '../../components/course/CourseTodayCard'
import { buddyGet, loadPath, myPref } from '../../lib/fcourse'
import BuddyFigure from '../../components/foundation/BuddyFigure'
import { todayOf } from '../../components/foundation/LessonMap'
import { buddyOf } from '../../components/foundation/Buddies'

/*
 * STUDENT HOME — "Study room" design (approved 2026-10-05).
 *
 * The first thing a student sees: tonight's task with Mr Ikromov's
 * note, the four skill bands against their target, this week's work
 * as picture cards, words to revise, his latest marking and a door
 * into the leaderboard. Everything here is a shortcut — the full
 * Homework, Word Lists, Mock Center and Leaderboard screens are all
 * still where they were.
 *
 * 2026-10-14 (Jasur: "we have to do the same with students dashboard"):
 * a greeting with a one-line summary, an overdue strip so missed work
 * isn't hidden, the student's own mock status (code ready / request
 * waiting / unfinished sitting) and a real hand-in record in place of
 * the decorative leaderboard card.
 *
 * Homework + submissions come from StudentDashboard (same data the
 * Homework tab already loads for the selected group). Bands, words
 * due and the latest marked work are loaded here.
 */

const TEACHER_PHOTO = '/mrikromov.jpg'

function useReleasedBands(studentId) {
  const [bands, setBands] = useState(null)

  useEffect(() => {
    if (!studentId) return
    let cancelled = false

    Promise.all([
      supabase
        .from('mock_attempts')
        .select('band, score, max_score, released_at, mock_exams(module)')
        .eq('user_id', studentId)
        .not('released_at', 'is', null)
        .order('released_at', { ascending: false })
        .limit(20),
      supabase
        .from('writing_mock_attempts')
        .select('examiner_band, released_at')
        .eq('student_id', studentId)
        .not('released_at', 'is', null)
        .not('examiner_band', 'is', null)
        .order('released_at', { ascending: false })
        .limit(1),
      supabase
        .from('mock_speaking_slots')
        .select('examiner_band, released_at')
        .eq('student_id', studentId)
        .not('released_at', 'is', null)
        .not('examiner_band', 'is', null)
        .order('released_at', { ascending: false })
        .limit(1),
    ])
      .then(([objective, writing, speaking]) => {
        if (cancelled) return
        const latest = { listening: null, reading: null, writing: null, speaking: null }
        let lastDate = null
        for (const row of objective.data || []) {
          const module = row.mock_exams?.module
          if (module && latest[module] == null && row.band != null) {
            latest[module] = Number(row.band)
            lastDate = lastDate || row.released_at
          }
        }
        const w = writing.data?.[0]
        if (w) latest.writing = Number(w.examiner_band)
        const s = speaking.data?.[0]
        if (s) latest.speaking = Number(s.examiner_band)
        const values = Object.values(latest).filter((b) => b != null)
        const overall =
          values.length === 4
            ? roundOverallBand(values.reduce((a, b) => a + b, 0) / 4)
            : null
        setBands({ ...latest, overall, releasedAt: lastDate || w?.released_at || s?.released_at || null })
      })
      .catch(() => {
        if (!cancelled) setBands({ listening: null, reading: null, writing: null, speaking: null, overall: null })
      })

    return () => {
      cancelled = true
    }
  }, [studentId])

  return bands
}

function useWordsDue(studentId) {
  const [state, setState] = useState({ due: null, streak: 0 })

  useEffect(() => {
    if (!studentId) return
    let cancelled = false
    const since = new Date(Date.now() - 60 * 86400000).toISOString()
    const day = (value) => {
      const d = new Date(value)
      return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`
    }
    Promise.all([
      supabase
        .from('word_progress')
        .select('item_id', { count: 'exact', head: true })
        .eq('student_id', studentId)
        .lte('due_at', new Date().toISOString()),
      supabase.from('wordlist_attempts').select('created_at').eq('student_id', studentId).gte('created_at', since),
      supabase.from('word_review_sessions').select('created_at').eq('student_id', studentId).gte('created_at', since),
    ])
      .then(([dueRes, attempts, reviews]) => {
        if (cancelled) return
        const days = new Set([...(attempts.data || []), ...(reviews.data || [])].map((r) => day(r.created_at)))
        let streak = 0
        const cursor = new Date()
        if (!days.has(day(cursor))) cursor.setDate(cursor.getDate() - 1)
        while (days.has(day(cursor))) {
          streak += 1
          cursor.setDate(cursor.getDate() - 1)
        }
        setState({ due: dueRes.count ?? 0, streak })
      })
      .catch(() => {
        if (!cancelled) setState({ due: 0, streak: 0 })
      })
    return () => {
      cancelled = true
    }
  }, [studentId])

  return state
}

function useLatestFeedback(studentId) {
  const [item, setItem] = useState(undefined)

  useEffect(() => {
    if (!studentId) return
    let cancelled = false
    supabase
      .from('submissions')
      .select('id, homework_id, examiner_band, examiner_feedback, examiner_reviewed_at, homeworks(id, title, description, homework_type, enable_speaking)')
      .eq('student_id', studentId)
      .not('examiner_feedback', 'is', null)
      .order('examiner_reviewed_at', { ascending: false, nullsFirst: false })
      .limit(1)
      .then(({ data }) => {
        if (!cancelled) setItem(data?.[0] || null)
      })
      .catch(() => {
        if (!cancelled) setItem(null)
      })
    return () => {
      cancelled = true
    }
  }, [studentId])

  return item
}

function useMockStatus(studentId) {
  const [status, setStatus] = useState(null)

  useEffect(() => {
    if (!studentId) return
    let cancelled = false
    Promise.all([
      supabase.from('full_mock_attempts').select('id, stage, updated_at').eq('student_id', studentId).neq('stage', 'done').limit(1),
      supabase.from('mock_access_codes').select('id').eq('student_id', studentId).is('used_at', null).eq('revoked', false).limit(1),
      supabase
        .from('mock_access_requests')
        .select('id, requested_at')
        .eq('student_id', studentId)
        .eq('status', 'pending')
        .order('requested_at', { ascending: false })
        .limit(1),
    ])
      .then(([open, codes, requests]) => {
        if (cancelled) return
        if (codes.data?.length) setStatus({ kind: 'code' })
        else if (open.data?.length) setStatus({ kind: 'unfinished' })
        else if (requests.data?.length) setStatus({ kind: 'pending', at: requests.data[0].requested_at })
        else setStatus({ kind: 'none' })
      })
      .catch(() => {
        if (!cancelled) setStatus({ kind: 'none' })
      })
    return () => {
      cancelled = true
    }
  }, [studentId])

  return status
}

const MOCK_STATUS = {
  code: { title: 'Your mock code is ready', body: 'Start whenever you have three quiet hours.', action: 'Start mock', tone: 'bg-reading-tint text-reading' },
  unfinished: { title: 'You have an unfinished mock', body: 'Pick it up where you left off.', action: 'Continue', tone: 'bg-listening-tint text-listening' },
  pending: { title: 'Mock requested', body: 'Waiting for Mr Ikromov to send your code.', action: 'View', tone: 'bg-panel-2 text-paper' },
  none: { title: 'Ready for a full mock?', body: 'Ask for one from the Mock Test Center.', action: 'Ask for a mock', tone: 'bg-panel-2 text-paper' },
}

// Band tiles: deep tile colours that read the same in light and dark.
// Calmer (2026-10-29): every band tile is the same white card; the
// skill colour is only on the label and the number.
const BAND_BAR = {
  listening: 'bg-listening',
  reading: 'bg-reading',
  writing: 'bg-writing',
  speaking: 'bg-speaking',
}

const BAND_TILE = {
  listening: 'text-listening',
  reading: 'text-reading',
  writing: 'text-writing',
  speaking: 'text-speaking',
}

// Weakest question type (5+ answers, under 70%) and a Books-shelf page of
// that type the student hasn't practised yet — for "Today's plan".
function useWeakPractice(studentId) {
  const [item, setItem] = useState(null)
  useEffect(() => {
    if (!studentId) return undefined
    let cancelled = false
    Promise.all([
      supabase.rpc('weak_spots', {}),
      supabase.from('book_practice').select('material_id').eq('user_id', studentId),
    ]).then(async ([w, done]) => {
      if (cancelled || w.error) return
      const weak = (w.data || [])
        .filter((r) => r.total >= 5)
        .map((r) => ({ ...r, pct: Math.round((100 * r.correct) / r.total) }))
        .filter((r) => r.pct < 70)
        .sort((a, b) => a.pct - b.pct)[0]
      if (!weak) return
      const { data: shelf } = await supabase
        .from('materials')
        .select('id, title, position')
        .eq('on_shelf', true)
        .eq('question_type', weak.qtype)
        .order('position', { ascending: true })
        .limit(60)
      if (cancelled) return
      const seen = new Set((done.data || []).map((d) => d.material_id))
      const page = (shelf || []).find((m) => !seen.has(m.id))
      setItem({ qtype: weak.qtype, pct: weak.pct, page: page || null })
    })
    return () => {
      cancelled = true
    }
  }, [studentId])
  return item
}

function greetingFor(now) {
  const h = now.getHours()
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'
}

function Pill({ state, className = '' }) {
  return (
    <span className={`inline-flex items-center whitespace-nowrap rounded-lg px-2.5 py-1 text-xs font-medium ${STATE_PILL[state.key] || STATE_PILL.todo} ${className}`}>
      {state.label}
    </span>
  )
}

function Card({ className = '', children, ...rest }) {
  return (
    <section className={`rounded-[20px] border border-line bg-panel ${className}`} {...rest}>
      {children}
    </section>
  )
}

/* ---------- Foundation course card for the simple home page (29 Dec 2026) ---------- */
function FoundationHomeCard({ onOpen }) {
  const [info, setInfo] = useState(null)
  useEffect(() => {
    let alive = true
    Promise.all([loadPath(), myPref().catch(() => ({})), buddyGet().catch(() => null)])
      .then(([path, pref, look]) => {
        if (!alive) return
        const rows = path || []
        const join = rows.find((l) => l.state !== 'catchup')?.lesson || 1
        setInfo({
          started: rows.length > 0,
          today: todayOf(rows),
          done: rows.filter((l) => l.lesson >= join && l.finished).length,
          total: 37 - join,
          stars: rows.reduce((s, l) => s + (l.points || 0), 0),
          buddy: buddyOf(pref?.buddy, pref?.pet_name),
          pet: pref?.buddy,
          look,
        })
      })
      .catch(() => alive && setInfo({ started: false }))
    return () => { alive = false }
  }, [])
  const B = info?.buddy
  const Draw = B?.Draw
  return (
    <div
      className={`group relative flex min-h-[190px] flex-col overflow-hidden rounded-[20px] border border-line bg-panel p-5 text-left ${Draw ? 'pr-28 sm:pr-36' : ''} transition hover:-translate-y-0.5 hover:shadow-md`}>
      <span aria-hidden="true" className="absolute inset-x-0 top-0 h-1.5 bg-[linear-gradient(90deg,#1d3f8f,#12a5a3)]" />
      <span className="text-[13px] font-extrabold text-brass">IELTS Foundation</span>
      <span className="mt-1 font-brand text-[22px] font-semibold leading-tight">
        {!info ? 'Loading…' : !info.started ? 'Starts soon' : `Lesson ${info.today}`}
      </span>
      <span className="mt-1 text-[14px] font-semibold text-mist">
        {!info ? '' : !info.started ? 'Your teacher opens it when your group begins.' : `${info.done} of ${info.total} lessons finished · ${info.stars.toLocaleString('en-US')} stars`}
      </span>
      {info?.started && (
        <span className="mt-3 h-2 w-full max-w-[260px] overflow-hidden rounded-full bg-panel-2" aria-hidden="true">
          <span className="block h-full rounded-full bg-reading" style={{ width: `${Math.round((info.done / Math.max(1, info.total)) * 100)}%` }} />
        </span>
      )}
      <span className="mt-auto flex flex-wrap gap-2 pt-3">
        <button type="button" onClick={() => onOpen()} className="focus-ring inline-flex h-11 w-fit items-center rounded-[14px] bg-saffron px-5 text-[15px] font-extrabold text-onsaffron">
          {info?.started ? 'Open my map' : 'Open'}
        </button>
        {info?.started && B && (
          <button type="button" onClick={() => onOpen('corner')} className="focus-ring inline-flex h-11 w-fit items-center rounded-[14px] border-2 border-brass px-4 text-[15px] font-extrabold text-brass">
            {B.name}'s market: feed and dress
          </button>
        )}
      </span>
      {Draw && (
        <span aria-hidden="true" className="pointer-events-none absolute bottom-2 right-2 h-[96px] w-[96px] sm:h-[130px] sm:w-[130px]">
          {info.look ? <BuddyFigure id="hc" pet={info.pet} fed={info.look.fed} worn={info.look.worn} shine={info.look.shine} className="h-full w-full" /> : <Draw />}
        </span>
      )}
    </div>
  )
}

export default function StudentHome({
  profile,
  groups,
  activeGroup,
  onSelectGroup,
  homeworks,
  submissions,
  onOpenHomework,
  onNavigate,
  onOpenMockCenter,
  onOpenCourse,
  inFoundation = false,
  onOpenFoundation,
}) {
  /*
   * SIMPLE HOME (29 Dec 2026, Jasur: "we have to simplify the home page of student ... seem so complicated").
   * Only three things: a greeting, the student's courses (Foundation, Intensive, Homework) and missed work.
   * Today's plan, daily habit cards, charts and extra tiles were removed; those screens are still in the menu.
   */
  const [targetOpen, setTargetOpen] = useState(false)
  const bands = useReleasedBands(profile?.id)
  const feedback = useLatestFeedback(profile?.id)

  const now = useMemo(() => new Date(), [])
  const group = groups.find((g) => g.id === activeGroup)
  const target = profile?.target_band != null ? Number(profile.target_band) : null

  const items = useMemo(
    () =>
      (homeworks || []).map((hw) => {
        const sub = submissions?.[hw.id]
        return { hw, sub, skill: skillOfHomework(hw), state: homeworkState(hw, sub, now) }
      }),
    [homeworks, submissions, now]
  )
  const open = items.filter((i) => ['today', 'todo', 'overdue'].includes(i.state.key))
  const upcoming = open
    .filter((i) => i.state.key !== 'overdue')
    .sort((a, b) => new Date(a.hw.due_date || 8.64e15) - new Date(b.hw.due_date || 8.64e15))
  const next = upcoming[0] || null
  const overdue = open
    .filter((i) => i.state.key === 'overdue')
    .sort((a, b) => new Date(b.hw.due_date) - new Date(a.hw.due_date))
  const firstName = firstNameOf(profile?.full_name)
  const hasBands = bands && ['listening', 'reading', 'writing', 'speaking'].some((k) => bands[k] != null)

  return (
    <div className="mx-auto flex w-full max-w-[1100px] flex-col gap-5">
      {/* GREETING */}
      <section aria-label="Welcome" className="registan-band rounded-[28px] px-5 py-6 sm:px-8 sm:py-7">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0">
            <h1 className="font-brand text-[26px] font-semibold leading-tight tracking-[-0.02em] text-onband sm:text-[34px]">
              {greetingFor(now)}{firstName ? `, ${firstName}` : ''}
            </h1>
            <p className="mt-1.5 text-[15px] text-onband-dim sm:text-[16px]">
              {!group ? 'You’re not in a group yet' : upcoming.length ? `${upcoming.length} homework${upcoming.length === 1 ? '' : 's'} to do` : 'No homework waiting. Well done!'}
            </p>
          </div>
          {groups.length > 1 ? (
            <div role="group" aria-label="Group" className="flex max-w-full overflow-x-auto rounded-[12px] bg-white/10 p-1">
              {groups.map((g) => (
                <button key={g.id} type="button" onClick={() => onSelectGroup(g.id)}
                  className={`focus-ring h-9 shrink-0 rounded-[9px] px-3.5 text-sm font-bold transition-colors ${g.id === activeGroup ? 'bg-[#e6a33a] text-[#17213a]' : 'text-onband-dim hover:text-onband'}`}>
                  {g.name}
                </button>
              ))}
            </div>
          ) : group ? (
            <span className="rounded-[10px] bg-[#e6a33a] px-3 py-1.5 text-sm font-extrabold text-[#17213a]">
              {/^\d+$/.test((group.name || '').trim()) ? `Group ${group.name.trim()}` : group.name}
            </span>
          ) : null}
        </div>
      </section>

      {/* MISSED WORK — can still be handed in late */}
      {overdue.length > 0 && (
        <div className="flex flex-col gap-3 rounded-[20px] bg-urgent-tint px-5 py-4 sm:flex-row sm:items-center">
          <div className="min-w-0 flex-1">
            <p className="text-[15px] font-extrabold text-urgent">
              {overdue.length === 1 ? '1 homework missed its deadline' : `${overdue.length} homeworks missed their deadline`}
            </p>
            <p className="truncate text-sm text-paper-dim">You can still hand {overdue.length === 1 ? 'it' : 'them'} in late: {overdue.map((i) => i.hw.title).join(', ')}</p>
          </div>
          <button type="button" onClick={() => onOpenHomework(overdue[0].hw.id)}
            className="focus-ring inline-flex h-10 shrink-0 items-center rounded-[14px] bg-panel px-4 text-sm font-extrabold text-paper hover:bg-panel-2">
            {overdue.length === 1 ? 'Do it now' : 'Start with the latest'}
          </button>
        </div>
      )}

      {/* MY COURSES */}
      <section aria-labelledby="sh-courses" className="flex flex-col gap-3">
        <h2 id="sh-courses" className="font-brand text-[20px] font-semibold text-brass">My courses</h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {inFoundation && <FoundationHomeCard onOpen={onOpenFoundation} />}

          {/* HOMEWORK */}
          <div className="relative flex min-h-[190px] flex-col overflow-hidden rounded-[20px] border border-line bg-panel p-5">
            <span aria-hidden="true" className="absolute inset-x-0 top-0 h-1.5 bg-writing" />
            <span className="text-[13px] font-extrabold text-writing">Homework</span>
            {next ? (
              <>
                <span className="mt-1 line-clamp-2 font-brand text-[20px] font-semibold leading-tight">{next.hw.title}</span>
                <span className={`mt-1 text-[14px] font-semibold ${next.state.key === 'today' ? 'text-coral' : 'text-mist'}`}>
                  Due {formatDue(next.hw.due_date, now)}{upcoming.length > 1 ? ` · ${upcoming.length - 1} more after this` : ''}
                </span>
              </>
            ) : (
              <>
                <span className="mt-1 font-brand text-[20px] font-semibold leading-tight">You’re up to date</span>
                <span className="mt-1 text-[14px] font-semibold text-mist">New homework from Mr Ikromov will appear here.</span>
              </>
            )}
            <div className="mt-auto flex flex-wrap gap-2 pt-4">
              {next && (
                <button type="button" onClick={() => onOpenHomework(next.hw.id)}
                  className="focus-ring inline-flex h-11 items-center gap-1.5 rounded-[14px] bg-brass px-5 text-[15px] font-extrabold text-onbrass hover:brightness-110">
                  <SkillIcon skill={next.skill.key} className="h-4 w-4" />
                  {next.skill.key === 'writing' ? 'Start writing' : next.skill.key === 'speaking' ? 'Start recording' : 'Open homework'}
                </button>
              )}
              <button type="button" onClick={() => onNavigate('homework')}
                className="focus-ring inline-flex h-11 items-center rounded-[14px] border-2 border-brass px-4 text-[15px] font-extrabold text-brass hover:bg-brass hover:text-onbrass">
                All homework
              </button>
            </div>
          </div>
        </div>

        {/* INTENSIVE IELTS — only students the teacher enrolled see this (2026-12-18) */}
        {onOpenCourse && (
          <div className="empty:hidden">
            <CourseTodayCard studentId={profile?.id} onOpen={onOpenCourse} />
          </div>
        )}
      </section>

      {/* BANDS + LATEST MARKING — small, only when there is something to show */}
      {(hasBands || feedback) && (
        <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {hasBands && (
            <button type="button" onClick={onOpenMockCenter} className="focus-ring flex flex-col gap-3 rounded-[20px] border border-line bg-panel p-5 text-left hover:shadow-md">
              <span className="flex items-baseline justify-between gap-2">
                <span className="text-[13px] font-extrabold text-brass">My latest mock</span>
                <span className="text-[13px] text-mist">{target != null ? <>Target <b className="text-paper">{formatBand(target)}</b></> : ''}</span>
              </span>
              <span className="grid grid-cols-5 gap-2">
                {['listening', 'reading', 'writing', 'speaking'].map((k) => (
                  <span key={k} className="flex flex-col items-center rounded-[14px] bg-panel-2 py-2">
                    <span className={`text-[11px] font-extrabold ${SKILLS[k].text}`}>{SKILLS[k].label.slice(0, 1)}</span>
                    <span className="font-brand text-[18px] font-semibold tabular-nums">{bands[k] != null ? formatBand(bands[k]) : '–'}</span>
                  </span>
                ))}
                <span className="registan-band flex flex-col items-center rounded-[14px] py-2 text-white">
                  <span className="text-[11px] font-extrabold">All</span>
                  <span className="font-brand text-[18px] font-semibold tabular-nums">{bands.overall != null ? formatBand(bands.overall) : '–'}</span>
                </span>
              </span>
            </button>
          )}
          {feedback && (
            <button type="button" onClick={() => onOpenHomework(feedback.homework_id)} className="focus-ring flex items-start gap-3 rounded-[20px] border border-line bg-panel p-5 text-left hover:shadow-md">
              <img src={TEACHER_PHOTO} alt="" className="h-10 w-10 shrink-0 rounded-xl object-cover" />
              <span className="min-w-0">
                <span className="block text-[15px] font-extrabold">Mr Ikromov marked your work</span>
                <span className="block truncate text-[13px] text-mist">
                  {feedback.homeworks?.title || 'Homework'}{feedback.examiner_band != null ? `, band ${formatBand(Number(feedback.examiner_band))}` : ''}
                </span>
                <span className="mt-1 block text-[13px] font-extrabold text-brass">See the feedback ›</span>
              </span>
            </button>
          )}
        </section>
      )}
      {targetOpen && <TargetBandModal onClose={() => setTargetOpen(false)} />}
    </div>
  )
}
