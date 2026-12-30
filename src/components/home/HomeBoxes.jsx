import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabaseClient'
import { useFoundationEnrolled, loadPath as loadFoundationPath, myPref, buddyGet } from '../../lib/fcourse'
import BuddyFigure from '../foundation/BuddyFigure'
import { buddyOf } from '../foundation/Buddies'
import { loadPath as loadIntensivePath, niceDate } from '../../lib/pcourse'
import { courseToday } from '../course/CourseTodayCard'

/*
 * STUDENT HOME — the four doors (design of 29 Dec 2026).
 * IELTS Foundation · Intensive IELTS · Homework · Practice, as four boxes of the same size and shape.
 * Foundation and Intensive only show for students the teacher enrolled. Everything here only reads.
 */

const ICONS = {
  foundation: <path d="M4 19V6.5A2.5 2.5 0 0 1 6.5 4H20v13H6.5A2.5 2.5 0 0 0 4 19.5V19zm0 0A2.5 2.5 0 0 0 6.5 21.5H20M8 8h8M8 12h5" />,
  intensive: <path d="M13 2 4 14h7l-1 8 9-12h-7l1-8z" />,
  homework: <path d="M9 4h6a1 1 0 0 1 1 1v1H8V5a1 1 0 0 1 1-1zM6 6h12a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1zm3 7 2 2 4-4" />,
  practice: <path d="M4 5h7v6H4zM13 5h7v6h-7zM4 13h7v6H4zM13 13h7v6h-7z" />,
}

function Door({ tone, icon, kicker, title, line, progress, chips, cta, onClick, urgent, art }) {
  return (
    <li className="min-w-0">
      <button
        type="button"
        onClick={onClick}
        className="focus-ring group relative flex h-full min-h-[210px] w-full flex-col overflow-hidden rounded-[20px] border border-line bg-panel p-5 text-left transition hover:-translate-y-1 hover:shadow-[0_14px_28px_rgba(23,33,58,.14)]"
      >
        <span className="absolute inset-x-0 top-0 h-1.5" style={{ background: tone.bar }} aria-hidden="true" />
        <span className="flex items-center gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px]" style={{ background: tone.tint, color: tone.ink }}>
            <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{ICONS[icon]}</svg>
          </span>
          <span className="min-w-0">
            <span className="block text-xs font-extrabold uppercase tracking-wide text-paper-dim">{kicker}</span>
            <span className="block truncate text-[17px] font-extrabold text-paper">{title}</span>
          </span>
        </span>
        {/* 30 Dec (Jasur): the Foundation buddy is on Home again, right after sign-in. */}
        {art && <span aria-hidden="true" className="pointer-events-none absolute bottom-12 right-1 h-[120px] w-[120px]">{art}</span>}
        <span className={`mt-4 block font-brand text-[19px] font-semibold leading-snug ${art ? 'pr-24' : ''} ${urgent ? 'text-coral' : 'text-paper'}`}>{line}</span>
        {progress != null && (
          <span className={`mt-3 block h-2.5 overflow-hidden rounded-full bg-panel-2 ${art ? 'mr-24' : ''}`} aria-hidden="true">
            <span className="block h-full rounded-full" style={{ width: `${Math.round(progress * 100)}%`, background: tone.bar }} />
          </span>
        )}
        <span className={`mt-2 flex min-h-[28px] flex-wrap gap-1.5 ${art ? 'pr-24' : ''}`}>
          {(chips || []).map((c) => (
            <span key={c} className="rounded-[10px] bg-panel-2 px-2 py-1 text-xs font-extrabold text-paper-dim">{c}</span>
          ))}
        </span>
        <span className="mt-auto flex items-center justify-between pt-3">
          <span className="inline-flex h-10 items-center rounded-[12px] px-4 text-sm font-extrabold" style={{ background: tone.bar, color: tone.on }}>{cta}</span>
          <span className="text-paper-dim transition group-hover:translate-x-1" aria-hidden="true">→</span>
        </span>
      </button>
    </li>
  )
}

const TONE = {
  foundation: { bar: '#1e9e9a', tint: '#d7efec', ink: '#0f5f5c', on: '#ffffff' },
  intensive: { bar: '#2456b0', tint: '#dbe7f7', ink: '#1b3b73', on: '#ffffff' },
  homework: { bar: '#e6a33a', tint: '#fff0d2', ink: '#8a5a00', on: '#17213a' },
  practice: { bar: '#6a3f99', tint: '#ece3f6', ink: '#6a3f99', on: '#ffffff' },
}

export default function HomeBoxes({ studentId, homework, onOpenFoundation, onOpenIntensive, onOpenHomework, onOpenPractice }) {
  const inFoundation = useFoundationEnrolled(studentId)
  const [fnd, setFnd] = useState(null)
  const [pet, setPet] = useState(null) // { id, b, look }: the student's Foundation buddy
  const [inten, setInten] = useState(null) // { path, home }
  useEffect(() => {
    if (!studentId) return undefined
    let off = false
    loadIntensivePath().then(
      async (path) => {
        if (off) return
        const { data } = path.length ? await supabase.rpc('pcourse_home') : { data: null }
        if (!off) setInten({ path, home: data || null })
      },
      () => !off && setInten({ path: [], home: null })
    )
    return () => {
      off = true
    }
  }, [studentId])
  useEffect(() => {
    if (!inFoundation) return undefined
    let off = false
    loadFoundationPath().then(
      (rows) => {
        if (off) return
        // Same rule as the lesson map (todayOf in LessonMap.jsx): the latest open lesson, never a bonus (catch-up) lesson.
        const open = (rows || []).filter((l) => l.state === 'open')
        const cur = open.length ? open[open.length - 1] : (rows || []).find((l) => l.state !== 'catchup')
        setFnd({ lessons: rows, current_lesson: cur ? (cur.finished ? Math.min(36, cur.lesson + 1) : cur.lesson) : null })
        Promise.all([myPref().catch(() => ({})), buddyGet().catch(() => null)]).then(([pref, look]) => {
          if (!off && pref?.buddy) setPet({ id: pref.buddy, b: buddyOf(pref.buddy, pref.pet_name), look })
        })
      },
      () => !off && setFnd(false)
    )
    return () => {
      off = true
    }
  }, [inFoundation])

  const doors = []

  if (inFoundation && fnd !== null) {
    const lessons = fnd?.lessons || []
    const total = lessons.length || 36
    const finished = lessons.filter((l) => l.finished).length
    const cur = fnd?.current_lesson
    doors.push(
      <Door
        key="foundation"
        tone={TONE.foundation}
        icon="foundation"
        kicker="3 months · 36 lessons"
        title="IELTS Foundation"
        line={cur ? `Lesson ${cur} of ${total}` : finished >= total ? 'Course finished' : 'Your course'}
        progress={total ? finished / total : 0}
        chips={pet?.b ? [`${finished} finished`, `${pet.b.name} is waiting`] : [`${finished} finished`, 'Class page + Workbook']}
        cta={finished >= total ? 'Review lessons' : 'Open lesson'}
        onClick={onOpenFoundation}
        art={pet ? (pet.look ? <BuddyFigure id="home" pet={pet.id} fed={pet.look.fed} worn={pet.look.worn} shine={pet.look.shine} className="h-full w-full" /> : pet.b?.Draw ? <pet.b.Draw /> : null) : null}
      />
    )
  }

  if (inten && inten.path.length) {
    const t = courseToday(inten.path)
    const n = inten.path.length || 20
    const line =
      t.kind === 'open' ? `Day ${t.step.step_no} of ${n}` : t.kind === 'wait' ? (t.finished ? 'Today’s lesson is done' : 'Starts soon') : t.kind === 'dayoff' ? 'Rest day' : t.kind === 'done' ? 'Course finished' : 'Getting ready'
    const chips = []
    if (t.kind === 'wait' || t.kind === 'dayoff') chips.push(t.opens ? `Next: ${niceDate(t.opens)}` : 'Next lesson after this one')
    if (inten.home) {
      chips.push(`${inten.home.stars} ${inten.home.stars === 1 ? 'star' : 'stars'}`)
      if (inten.home.streak > 0) chips.push(`${inten.home.streak} in a row`)
    } else chips.push(`${t.finished} finished`)
    doors.push(
      <Door
        key="intensive"
        tone={TONE.intensive}
        icon="intensive"
        kicker="20 days"
        title="Intensive IELTS"
        line={line}
        progress={t.finished / n}
        chips={chips}
        cta={t.kind === 'open' ? (t.step.started_at ? 'Continue' : 'Start today') : 'Open the course'}
        onClick={onOpenIntensive}
      />
    )
  }

  doors.push(
    <Door
      key="homework"
      tone={TONE.homework}
      icon="homework"
      kicker="From Mr Ikromov"
      title="Homework"
      line={homework.overdue > 0 ? `${homework.overdue} missed, hand in late` : homework.todo > 0 ? `${homework.todo} to do` : 'All handed in'}
      progress={homework.total ? homework.done / homework.total : null}
      chips={[homework.week > 0 ? `${homework.week} due this week` : 'Nothing due this week']}
      cta={homework.todo > 0 || homework.overdue > 0 ? 'Do homework' : 'Open homework'}
      urgent={homework.overdue > 0}
      onClick={onOpenHomework}
    />
  )

  doors.push(
    <Door
      key="practice"
      tone={TONE.practice}
      icon="practice"
      kicker="Any time"
      title="Practice Bank"
      line="Train every skill"
      chips={['Reading', 'Listening', 'Writing', 'Speaking', 'Vocabulary', 'Grammar']}
      cta="Choose a box"
      onClick={onOpenPractice}
    />
  )

  return (
    <section aria-label="Your study" className="lg:col-span-12">
      <ul className={`grid grid-cols-1 gap-4 sm:grid-cols-2 ${doors.length > 3 ? 'xl:grid-cols-4' : doors.length === 3 ? 'xl:grid-cols-3' : ''}`}>{doors}</ul>
    </section>
  )
}
