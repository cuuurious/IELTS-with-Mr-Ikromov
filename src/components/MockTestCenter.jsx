import SkillAudioPlayer from './SkillAudioPlayer'
import EmptyState from './EmptyState'
import { useEffect, useMemo, useState } from 'react'
import TargetBandIcon from './TargetBandIcon'
import { supabase } from '../lib/supabaseClient'
import { useAuth } from '../context/AuthContext'
import MockCheckIn from './MockCheckIn'
import Chat from './Chat'
import {
  TARGET_BANDS,
  formatTargetBand,
} from '../lib/targetBands'
import { dayKeyOf, shortDayOf, whenOf } from '../lib/mockBooking'
import { downloadSpeakingSlotIcs } from '../lib/calendarEvent'
import { estimateBandFromPercent, roundOverallBand, formatBand } from '../lib/ieltsBands'
import { downloadScoreReport } from '../lib/generateScoreReport'
import FrozenAttemptReview from './FrozenAttemptReview'
import WritingReviewModal from './writing/WritingReviewModal'
import SpeakingComments from './SpeakingComments'
import ResultCoach from './ResultCoach'
import { readSession, useSessionState, writeSession } from '../lib/sessionState'
import StudentSpeakingBooking from './booking/StudentSpeakingBooking'
import { MockHeader } from './booking/MockShell'
import MockResults, { CriteriaChips, useMockRows } from './booking/MockResults'

/*
 * ================================================================
 * MOCK TEST CENTER
 * ================================================================
 * Its own full-screen portal, not a tab in the regular sidebar — per
 * Jasur's own words: "they have to feel that it is like a real exam
 * not just a website they use every day". Launched from a card/button
 * on the regular Homework dashboard (see StudentDashboard.jsx),
 * takes over the whole screen, and hands control back via onExit.
 *
 * Four sections along its own top nav (deliberately NOT the app's
 * usual left sidebar, to feel distinct):
 *   Results (overview) — average/highest reading+listening scores,
 *                     target band (editable here too), writing mock
 *                     bands/feedback from a writing examiner.
 *   Take a Test      — MockCheckIn: a real-IELTS-style candidate
 *                     check-in (full name + a teacher-issued code,
 *                     migration_45) gates entry, then hands off to
 *                     FullMockRunner for a forced Listening→Reading→
 *                     Writing sequence built from a teacher-bundled
 *                     "Full Mock" set (migration_37). Replaces the old
 *                     free pick-any-exam-anytime MockExams/WritingMockExam
 *                     screens (2026-09-25) and, as of 2026-09-26, free
 *                     code-less access to Full Mocks too — every attempt
 *                     now needs a code issued for that student.
 *   Speaking Exam    — the student's booked slot(s) from
 *                     mock_speaking_slots (migration_29), with the
 *                     join link and examiner name.
 *   Message Examiners — direct chat with the speaking/writing
 *                     examiner accounts, reusing the same Chat.jsx
 *                     bubble used everywhere else in the app.
 * ================================================================
 */

// 2 January 2027: "My mock" (registration, ticket, start) comes first; every
// band and every piece of feedback is on one Results page.
const SECTIONS = [
  { key: 'take-test', label: 'My mock', note: 'Book and take your exam' },
  { key: 'overview', label: 'Results', note: 'Your bands and mistakes' },
  { key: 'speaking', label: 'Speaking', note: 'Your times and feedback' },
  { key: 'examiners', label: 'Examiners', note: 'Write to your examiner' },
]
function pct(score, max) {
  if (!max) return 0
  return Math.round((score / max) * 100)
}

export default function MockTestCenter({ onExit }) {
  const { profile, refreshProfile } = useAuth()
  // Remembered across a refresh — see lib/sessionState.js.
  const [section, setSection] = useSessionState(`ielts:${profile?.id}:mockCenter:section`, 'take-test')

  const [attempts, setAttempts] = useState([])
  const [examsById, setExamsById] = useState({})
  const [writingReviews, setWritingReviews] = useState([])
  // Released essay opened with the examiner's comments (2026-10-16).
  const [essayReviewId, setEssayReviewId] = useState(null)
  const [slots, setSlots] = useState([])
  const [examiners, setExaminers] = useState([])
  // examiner_skills (migration 135): { examinerId: ['speaking','writing'] } — one account can be both.
  const [examinerSkills, setExaminerSkills] = useState({})
  const [loading, setLoading] = useState(true)

  const [targetSaving, setTargetSaving] = useState(false)
  const [reportGenerating, setReportGenerating] = useState(false)
  const [reportError, setReportError] = useState('')

  // Frozen real-interface review — see FrozenAttemptReview.jsx. A
  // separate full-screen replay from the inline mistake-breakdown list
  // below, opened by its own "Review in exam view" button per attempt.
  const [reviewingAttempt, setReviewingAttempt] = useState(null)

  // ------------------------------------------------------------------
  // EXAM LOCKDOWN (2026-09-29) — Jasur: "students can freely press back
  // to dashboard and interrupt the mock" and "it is just taking the
  // middle part of the screen." Both traced to the same cause: this
  // component's own header (candidate strip + "Exit to dashboard") and
  // its Overview/Take a Test/Speaking/Message tab row stayed visible and
  // fully clickable the entire time, ABOVE a centered `max-w-5xl` column
  // that the actual exam content (MockCheckIn -> FullMockRunner ->
  // ExamTaker/WritingTaker) was squeezed into — so a real attempt in
  // progress still looked like a narrow section of an ordinary page, with
  // one-click, unconfirmed ways out of it at all times.
  //
  // The checked-in Full Mock set lives HERE, not inside MockCheckIn,
  // purely so the layout can switch without losing it: going from the
  // normal chrome'd layout to the locked full-screen one below moves
  // MockCheckIn to a different spot in the tree, which remounts it — if
  // this were still MockCheckIn's own local state, it would reset to null
  // at that exact moment and dump the student back on the check-in form
  // with their (already-consumed) code burned. Lifted, it survives.
  //
  // `examActive` is true from the moment a code checks out (there's no
  // going back to "pick a different one" by then anyway — the code is
  // already used) until the full mock ends and MockCheckIn clears it.
  // While true, this component skips its own header/nav/max-width chrome
  // entirely (see the early return below) and renders nothing but
  // MockCheckIn's own tree, edge to edge — the exam's own internal chrome
  // (ExamTaker's sticky pink IELTS bar, WritingTaker's own header)
  // becomes the only thing on screen.
  const [checkedInSet, setCheckedInSet] = useState(null)
  const examActive = !!checkedInSet

  // REFRESH MID-EXAM (2026-09-29, Jasur: after a refresh "it has to stay
  // in the window that we are in rn"). The checked-in set's id is kept in
  // sessionStorage; on load, if that sitting is still unfinished, the
  // locked exam screen comes straight back (FullMockRunner/ExamTaker then
  // resume exactly where they were, answers and clock included). Nothing
  // else is shown while that check runs, so the exit button never flashes.
  const checkedInKey = `ielts:${profile?.id}:mockCenter:checkedInSetId`
  const [restoringExam, setRestoringExam] = useState(() => Boolean(readSession(checkedInKey, null)))

  useEffect(() => {
    if (checkedInSet) writeSession(checkedInKey, checkedInSet.id)
    else if (!restoringExam) writeSession(checkedInKey, null)
  }, [checkedInSet, restoringExam, checkedInKey])

  useEffect(() => {
    const setId = readSession(checkedInKey, null)
    if (!setId || !profile?.id) {
      setRestoringExam(false)
      return undefined
    }
    let cancelled = false
    ;(async () => {
      const [{ data: setRow }, { data: openRows }] = await Promise.all([
        supabase.from('full_mock_sets').select('*').eq('id', setId).maybeSingle(),
        supabase
          .from('full_mock_attempts')
          .select('id')
          .eq('student_id', profile.id)
          .eq('set_id', setId)
          .neq('stage', 'done')
          .limit(1),
      ])
      if (cancelled) return
      if (setRow && openRows && openRows.length > 0) {
        setCheckedInSet(setRow)
        setSection('take-test')
      } else {
        writeSession(checkedInKey, null)
      }
      setRestoringExam(false)
    })()
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // While a mock is running, also blunt the two browser-level ways out
  // that no in-app button controls:
  //   - Reload/close tab: the standard `beforeunload` prompt ("Leave
  //     site?"). Browsers don't allow blocking this outright, only
  //     warning — and answers are autosaved server-side regardless — but
  //     it stops the accidental case.
  //   - The browser's own Back button: pushes a duplicate history entry
  //     and re-pushes it on every popstate, so Back does nothing while
  //     the exam is on screen (the standard exam-platform approach).
  // Both are removed the moment the mock ends.
  useEffect(() => {
    if (!examActive) return undefined

    const onBeforeUnload = (e) => {
      e.preventDefault()
      e.returnValue = ''
      return ''
    }
    const onPopState = () => {
      window.history.pushState({ mockLock: true }, '', window.location.href)
    }

    window.history.pushState({ mockLock: true }, '', window.location.href)
    window.addEventListener('beforeunload', onBeforeUnload)
    window.addEventListener('popstate', onPopState)

    return () => {
      window.removeEventListener('beforeunload', onBeforeUnload)
      window.removeEventListener('popstate', onPopState)
    }
  }, [examActive])

  useEffect(() => {
    if (!profile?.id) return

    const load = async () => {
      const [
        { data: attemptRows, error: attemptsError },
        { data: slotRows, error: slotsError },
        { data: examinerRows, error: examinersError },
        { data: skillRows },
      ] = await Promise.all([
        supabase
          .from('mock_attempts')
          .select('*')
          .eq('user_id', profile.id)
          .not('submitted_at', 'is', null)
          // 2026-09-26: Reading/Listening used to score the instant a
          // student submitted — now nothing reaches a student until their
          // teacher explicitly releases it (migration_48). An unreleased
          // attempt simply doesn't exist yet as far as this screen is
          // concerned; it reappears the moment released_at is set.
          .not('released_at', 'is', null)
          .order('submitted_at', { ascending: false }),
        supabase
          .from('mock_speaking_slots')
          .select('*')
          .eq('student_id', profile.id)
          .order('scheduled_at', { ascending: false }),
        supabase
          .from('profiles')
          .select('id, full_name, username, role')
          .in('role', ['speaking_examiner', 'writing_examiner']),
        supabase.from('examiner_skills').select('user_id, skill'),
      ])

      if (attemptsError) console.error('Failed to load mock attempts:', attemptsError)
      if (slotsError) console.error('Failed to load speaking slots:', slotsError)
      if (examinersError) console.error('Failed to load examiners:', examinersError)

      const examIds = [...new Set((attemptRows || []).map((a) => a.exam_id))]
      let examMap = {}

      if (examIds.length > 0) {
        const { data: examRows, error: examsError } = await supabase
          .from('mock_exams')
          .select('id, title, module')
          .in('id', examIds)

        if (examsError) console.error('Failed to load exam titles:', examsError)
        ;(examRows || []).forEach((e) => { examMap[e.id] = e })
      }

      // Writing mock reviews: writing_mock_attempts (this student's,
      // reviewed) joined with writing_mock_exams for the title. This is
      // the brand new self-service system (migration_34) — deliberately
      // NOT homeworks/submissions, which is a separate, teacher-posted
      // homework system that never counts as "the whole mock" (Jasur,
      // 2026-09-24: "everything teacher posts is homework... they are
      // separate").
      const { data: writingAttemptRows, error: writingAttemptsError } = await supabase
        .from('writing_mock_attempts')
        .select('*')
        .eq('student_id', profile.id)
        .not('examiner_reviewed_at', 'is', null)
        .order('examiner_reviewed_at', { ascending: false })

      if (writingAttemptsError) {
        console.error('Failed to load writing mock reviews:', writingAttemptsError)
      }

      const writingExamIds = [...new Set((writingAttemptRows || []).map((a) => a.exam_id))]
      let writingExamTitleById = {}

      if (writingExamIds.length > 0) {
        const { data: writingExamRows, error: writingExamsError } = await supabase
          .from('writing_mock_exams')
          .select('id, title')
          .in('id', writingExamIds)

        if (writingExamsError) console.error('Failed to load writing exam titles:', writingExamsError)
        ;(writingExamRows || []).forEach((e) => { writingExamTitleById[e.id] = e.title })
      }

      const reviews = (writingAttemptRows || []).map((a) => ({
        ...a,
        examTitle: writingExamTitleById[a.exam_id] || 'Writing mock',
      }))

      setAttempts(attemptRows || [])
      setExamsById(examMap)
      setWritingReviews(reviews)
      setSlots(slotRows || [])
      setExaminers(examinerRows || [])
      const skillMap = {}
      ;(skillRows || []).forEach((r) => {
        ;(skillMap[r.user_id] = skillMap[r.user_id] || []).push(r.skill)
      })
      setExaminerSkills(skillMap)
      setLoading(false)
    }

    load()
  }, [profile?.id])

  // Every released Reading/Listening attempt, newest first, with its
  // module/title attached — the list this screen shows under the
  // aggregate ScoreCards, each with a "View mistakes" toggle.
  const attemptsWithModule = useMemo(() => {
    return attempts
      .map((a) => ({ ...a, module: examsById[a.exam_id]?.module, examTitle: examsById[a.exam_id]?.title }))
      .filter((a) => a.module)
      .sort((a, b) => new Date(b.submitted_at) - new Date(a.submitted_at))
  }, [attempts, examsById])

  // "Just like a real exam" results, added 2026-09-26: one band per
  // skill plus a combined overall band, using whichever data is already
  // release-gated above rather than re-deriving anything. Reading/
  // Listening use the teacher-confirmed `band` column (set at release —
  // may differ from a fresh percentage estimate if the teacher edited
  // the suggestion), never a live re-estimate.
  const latestAttemptByModule = useMemo(() => {
    const latest = (module) => attemptsWithModule.find((a) => a.module === module) || null
    return { reading: latest('reading'), listening: latest('listening') }
  }, [attemptsWithModule])

  const latestWritingReview = useMemo(
    () => writingReviews.find((r) => r.released_at != null) || null,
    [writingReviews]
  )
  const latestSpeakingSlot = useMemo(
    () => slots.find((s) => s.examiner_band != null && s.released_at != null) || null,
    [slots]
  )

  const resultBands = useMemo(() => {
    const bandFor = (attempt) =>
      attempt ? attempt.band ?? estimateBandFromPercent(pct(attempt.score, attempt.max_score)) : null

    const reading = bandFor(latestAttemptByModule.reading)
    const listening = bandFor(latestAttemptByModule.listening)
    const writing = latestWritingReview?.examiner_band ?? null
    const speaking = latestSpeakingSlot?.examiner_band ?? null

    const available = [reading, listening, writing, speaking].filter((b) => b != null)
    const overall =
      available.length > 0
        ? roundOverallBand(available.reduce((sum, b) => sum + Number(b), 0) / available.length)
        : null

    return { reading, listening, writing, speaking, overall, availableCount: available.length }
  }, [latestAttemptByModule, latestWritingReview, latestSpeakingSlot])

  // Score history / trend — the "Score history" bullet from
  // mock-test-site-concept.md's "Not built yet" list, built 2026-09-26.
  // One chronological (oldest -> newest) {date, band} series per skill,
  // released results only, same convention as everywhere else on this
  // screen: Reading/Listening use each attempt's own teacher-confirmed
  // `band` where set, falling back to a percentage estimate only for an
  // attempt that predates migration_48 and never got one; Writing/
  // Speaking use the examiner's own band, never an estimate.
  const bandHistory = useMemo(() => {
    const bandFor = (attempt) => attempt.band ?? estimateBandFromPercent(pct(attempt.score, attempt.max_score))
    const byDateAsc = (a, b) => new Date(a.date) - new Date(b.date)

    const readingHistory = attemptsWithModule
      .filter((a) => a.module === 'reading')
      .map((a) => ({ date: a.submitted_at, band: bandFor(a) }))
      .filter((p) => p.band != null)
      .sort(byDateAsc)

    const listeningHistory = attemptsWithModule
      .filter((a) => a.module === 'listening')
      .map((a) => ({ date: a.submitted_at, band: bandFor(a) }))
      .filter((p) => p.band != null)
      .sort(byDateAsc)

    const writingHistory = writingReviews
      .filter((r) => r.released_at != null && r.examiner_band != null)
      .map((r) => ({ date: r.examiner_reviewed_at, band: r.examiner_band }))
      .sort(byDateAsc)

    const speakingHistory = slots
      .filter((s) => s.released_at != null && s.examiner_band != null)
      .map((s) => ({ date: s.scheduled_at, band: s.examiner_band }))
      .sort(byDateAsc)

    return { listening: listeningHistory, reading: readingHistory, writing: writingHistory, speaking: speakingHistory }
  }, [attemptsWithModule, writingReviews, slots])

  const mocks = useMockRows({ selfId: profile?.id, attempts: attemptsWithModule, writingReviews, slots, fresh: section })

  const hasAnyHistory =
    bandHistory.listening.length + bandHistory.reading.length + bandHistory.writing.length + bandHistory.speaking.length > 0

  const saveTargetBand = async (value) => {
    setTargetSaving(true)
    try {
      const { error } = await supabase
        .from('profiles')
        .update({ target_band: value })
        .eq('id', profile.id)
      if (error) throw error
      await refreshProfile()
    } catch (err) {
      console.error('Could not save target band:', err)
    } finally {
      setTargetSaving(false)
    }
  }

  /*
   * ============================================================
   * TRF-STYLE PDF SCORE REPORT
   * ============================================================
   * Added 2026-09-25 — one of the "next level" picks. Reading/
   * Listening only ever have a raw percentage here, so their bands are
   * ESTIMATED (see ieltsBands.js) from the student's average % across
   * every attempt; Writing/Speaking use the most recent human-marked
   * band as-is, no estimation. generateScoreReport.js clearly labels
   * which is which in the PDF itself.
   */
  const handleDownloadReport = async (format = 'pdf') => {
    setReportGenerating(true)
    setReportError('')
    try {
      // 2026-09-26: this used to re-estimate Reading/Listening from the
      // AVERAGE percentage across every attempt — now it uses the same
      // single most-recent-attempt bands resultBands already computed
      // for the on-screen "Your results" card, including the teacher's
      // own confirmed `band` value (which may differ from a fresh
      // estimate if they edited the suggestion at release time).
      await downloadScoreReport({
        studentName: profile?.full_name || profile?.username,
        targetBand: profile?.target_band,
        avatarUrl: profile?.avatar_url,
        format,
        skills: {
          listening: latestAttemptByModule.listening
            ? {
                band: resultBands.listening,
                note: `${pct(latestAttemptByModule.listening.score, latestAttemptByModule.listening.max_score)}% · ${shortDayOf(latestAttemptByModule.listening.submitted_at)}`,
              }
            : null,
          reading: latestAttemptByModule.reading
            ? {
                band: resultBands.reading,
                note: `${pct(latestAttemptByModule.reading.score, latestAttemptByModule.reading.max_score)}% · ${shortDayOf(latestAttemptByModule.reading.submitted_at)}`,
              }
            : null,
          writing: latestWritingReview
            ? {
                band: latestWritingReview.examiner_band,
                note: `Reviewed ${shortDayOf(latestWritingReview.examiner_reviewed_at)}`,
              }
            : null,
          speaking: latestSpeakingSlot
            ? {
                band: latestSpeakingSlot.examiner_band,
                note: `Speaking exam ${shortDayOf(latestSpeakingSlot.scheduled_at)}`,
              }
            : null,
        },
      })
    } catch (err) {
      console.error('Could not generate score report:', err)
      setReportError(err?.message || 'Could not generate the report. Please try again.')
    } finally {
      setReportGenerating(false)
    }
  }

  const upcomingSlot = slots.find((s) => s.status === 'scheduled')
  // Re-read this student's speaking sessions (after a booking is cancelled or
  // an examiner accepts a request).
  const refreshSlots = async () => {
    if (!profile?.id) return
    const { data } = await supabase
      .from('mock_speaking_slots')
      .select('*')
      .eq('student_id', profile.id)
      .order('scheduled_at', { ascending: false })
    setSlots(data || [])
  }

  // Locked, full-screen exam mode — see the EXAM LOCKDOWN note on
  // `examActive` above. No header, no section tabs, no "Exit to
  // dashboard," no max-width column: MockCheckIn (now showing
  // FullMockRunner) owns the entire viewport until the full mock ends.
  // Same `fixed inset-0 z-[9998]` root as the normal render below, so
  // it still sits above the regular app shell exactly as before.
  if (restoringExam) {
    return (
      <div className="fixed inset-0 z-[9998] flex items-center justify-center bg-ink text-mist text-sm">
        Loading…
      </div>
    )
  }

  if (examActive) {
    return (
      <div className="fixed inset-0 z-[9998] overflow-y-auto bg-ink text-paper px-3 py-3 sm:px-5">
        <MockCheckIn selfId={profile.id} checkedInSet={checkedInSet} onCheckedInSetChange={setCheckedInSet} />
      </div>
    )
  }

  return (
    <div className="fixed inset-0 z-[9998] flex flex-col bg-ink text-paper">

      <MockHeader title="Mocks" note={SECTIONS.find((s) => s.key === section)?.note} onExit={onExit} tabs={SECTIONS} active={section} onTab={setSection} />

      <main className="flex-1 overflow-y-auto">
        <div className="mx-auto max-w-[1288px] space-y-6 px-4 pt-6 sm:px-6 sm:pt-7 xl:px-8 [&>*:last-child]:pb-6">

          {loading && <p className="text-sm text-mist">Loading…</p>}

          {!loading && section === 'overview' && (
            <div className="space-y-6">
              <section className="rounded-[24px] border border-line bg-panel p-5 sm:p-7">
                {resultBands.availableCount === 0 && <p className="mb-5 text-[15px] font-semibold text-mist">Your bands appear here when your teacher releases them.</p>}
                {reportError && <p className="mb-3 text-sm font-semibold text-coral">{reportError}</p>}
                <div className="grid items-center gap-7 md:grid-cols-[190px_minmax(0,1fr)] lg:grid-cols-[200px_minmax(0,1fr)_190px] lg:gap-10">
                  <OverallRing band={resultBands.overall} target={profile?.target_band} />
                  <div className="flex flex-col gap-4">
                    {['listening', 'reading', 'writing', 'speaking'].map((k) => (
                      <BandBar key={k} skill={k} band={resultBands[k]} target={profile?.target_band} />
                    ))}
                  </div>
                  {resultBands.availableCount > 0 && (
                    <div className="flex flex-col gap-2.5 sm:flex-row md:col-span-2 lg:col-span-1 lg:flex-col">
                      <button type="button" onClick={() => handleDownloadReport('pdf')} disabled={reportGenerating} className="focus-ring h-12 rounded-[14px] bg-saffron px-5 text-sm font-extrabold text-[#17213a] hover:brightness-105 disabled:opacity-50 sm:flex-1 lg:flex-none">
                        {reportGenerating ? 'Making it…' : 'Score report (PDF)'}
                      </button>
                      <button type="button" onClick={() => handleDownloadReport('png')} disabled={reportGenerating} className="focus-ring h-12 rounded-[14px] border border-line px-5 text-sm font-extrabold text-paper hover:bg-panel-2 disabled:opacity-50 sm:flex-1 lg:flex-none">
                        Save as image
                      </button>
                    </div>
                  )}
                </div>
                <details className="mt-5 border-t border-line pt-4">
                  <summary className="focus-ring inline-block cursor-pointer rounded-lg text-sm font-extrabold text-brass">
                    {profile?.target_band != null ? `The line is your target, ${formatTargetBand(profile.target_band)}. Change it` : 'Choose my target band'}
                  </summary>
                <div className="grid grid-cols-5 gap-1.5 mt-2.5 max-w-md">
                  {TARGET_BANDS.map((band) => (
                    <button
                      key={band.value}
                      type="button"
                      disabled={targetSaving}
                      onClick={() => saveTargetBand(band.value)}
                      className={`focus-ring flex flex-col items-center gap-0.5 rounded-md border px-1.5 py-2 text-center transition-colors disabled:opacity-50 ${
                        profile?.target_band === band.value
                          ? 'border-brass bg-brass/10 text-brass'
                          : 'border-line text-mist hover:border-brass/50'
                      }`}
                    >
<TargetBandIcon value={band.value} className="h-[18px] w-[18px]" />
                      <span className="text-sm font-semibold leading-none">
                        {formatTargetBand(band.value)}
                      </span>
                    </button>
                  ))}
                </div>
                </details>
              </section>

              <MockResults
                mocks={mocks}
                onReview={setReviewingAttempt}
                onEssay={setEssayReviewId}
                onSpeaking={() => setSection('speaking')}
                onRegister={() => setSection('take-test')}
              />

              {/* What to work on next (2026-10-16) — from released results only. */}
              <ResultCoach
                bands={resultBands}
                target={profile?.target_band}
                listeningId={latestAttemptByModule.listening?.id}
                readingId={latestAttemptByModule.reading?.id}
                writingId={latestWritingReview?.id}
                speakingId={latestSpeakingSlot?.id}
              />

              {hasAnyHistory && (
                <details className="rounded-[24px] border border-line bg-panel p-5 sm:p-7">
                  <summary className="focus-ring cursor-pointer rounded font-brand text-[18px] font-semibold text-paper">How each skill changed</summary>
                  <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    <BandTrendCard label="Listening" history={bandHistory.listening} />
                    <BandTrendCard label="Reading" history={bandHistory.reading} />
                    <BandTrendCard label="Writing" history={bandHistory.writing} />
                    <BandTrendCard label="Speaking" history={bandHistory.speaking} />
                  </div>
                </details>
              )}

            </div>
          )}

          {!loading && section === 'take-test' && (
            // 2026-09-26 (migration_45): free self-practice access is gone —
            // every attempt now needs a teacher-issued code first, real
            // IELTS candidate check-in style. MockCheckIn renders
            // <FullMockRunner> itself once a code checks out.
            <MockCheckIn selfId={profile.id} checkedInSet={checkedInSet} onCheckedInSetChange={setCheckedInSet} onResults={() => setSection('overview')} bandBySet={mocks.bandBySet} />
          )}

          {!loading && section === 'speaking' && (
            <div className="flex flex-col gap-4">
              {slots.length === 0 ? (
                <EmptyState icon="people" title="No Speaking exam yet" text="When you register for a mock, you choose its Speaking time there." />
              ) : (
                [...slots].sort((a, b) => (b.status === 'scheduled') - (a.status === 'scheduled')).map((slot) => {
                  const statusCls =
                    slot.status === 'scheduled' ? 'bg-speaking-tint text-speaking'
                      : slot.status === 'completed' ? 'bg-reading-tint text-reading'
                        : 'bg-panel-2 text-mist'
                  const statusLabel = { scheduled: 'Booked', completed: 'Done', cancelled: 'Cancelled', no_show: 'Missed' }[slot.status] || slot.status
                  return (
                    <div key={slot.id} className="flex flex-col gap-4 rounded-[20px] border border-line bg-panel p-5">
                      <div className="flex items-center gap-4">
                        <span className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl bg-speaking text-white">
                          <span className="text-center leading-none">
                            <span className="block font-brand text-[22px] font-bold">{Number(dayKeyOf(slot.scheduled_at).slice(8))}</span>
                            <span className="block text-[11px] font-extrabold uppercase">{shortDayOf(slot.scheduled_at).split(' ').pop()}</span>
                          </span>
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="font-brand text-[18px] font-semibold text-paper">{whenOf(slot.scheduled_at)}</p>
                          <p className="text-[13px] font-bold text-mist">IELTS Speaking mock · {slot.duration_minutes} minutes</p>
                        </div>
                        <span className={`rounded-xl px-2.5 py-1 text-xs font-extrabold ${statusCls}`}>{statusLabel}</span>
                      </div>

                      {slot.status === 'scheduled' && (
                        <div className="flex flex-wrap gap-2">
                          {slot.meeting_link && (
                            <a
                              href={slot.meeting_link}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="focus-ring inline-flex h-11 items-center rounded-[14px] bg-saffron px-5 text-sm font-extrabold text-[#17213a] hover:brightness-105"
                            >
                              Join the exam
                            </a>
                          )}
                          <button
                            type="button"
                            onClick={() => downloadSpeakingSlotIcs(slot, { summary: 'IELTS Speaking Mock Exam' })}
                            className="focus-ring inline-flex h-11 items-center gap-2 rounded-[14px] border border-line bg-panel px-4 text-sm font-extrabold text-paper hover:bg-panel-2"
                          >
                            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="3" /><path d="M8 3v4M16 3v4M3 10h18" /></svg>
                            Add to calendar
                          </button>
                        </div>
                      )}

                      {slot.status === 'completed' && (
                        <div className="flex flex-col gap-3 rounded-[20px] bg-speaking-tint/60 p-4">
                          {slot.examiner_band == null ? (
                            <p className="text-sm font-semibold text-paper-dim">Not marked yet.</p>
                          ) : slot.released_at == null ? (
                            <p className="text-sm font-semibold text-paper-dim">Marked — your teacher will release your result soon.</p>
                          ) : (
                            <div className="flex items-center gap-3">
                              <span className="grid min-w-[64px] place-items-center rounded-2xl bg-panel px-3 py-2 text-center">
                                <span className="font-brand text-[22px] font-semibold leading-none text-speaking">{slot.examiner_band}</span>
                                <span className="text-[10px] font-extrabold uppercase tracking-wide text-paper-dim">band</span>
                              </span>
                              <span className="text-sm font-extrabold text-paper">Your speaking band</span>
                            </div>
                          )}
                          {slot.released_at != null && (
                            <CriteriaChips
                              items={[
                                ['Fluency & coherence', slot.fc_band],
                                ['Lexical resource', slot.lr_band],
                                ['Grammar & accuracy', slot.gra_band],
                                ['Pronunciation', slot.pron_band],
                              ]}
                            />
                          )}
                          {slot.released_at != null && slot.examiner_feedback && (
                            <p className="whitespace-pre-wrap rounded-[14px] bg-panel px-4 py-3 text-sm leading-6 text-paper">{slot.examiner_feedback}</p>
                          )}
                          {slot.released_at != null ? (
                            <details className="rounded-[14px] bg-panel p-3">
                              <summary className="cursor-pointer text-sm font-extrabold text-paper">Recording and examiner’s comments</summary>
                              <div className="mt-3">
                                <SpeakingComments slot={slot} showAuthors={false} />
                              </div>
                            </details>
                          ) : (
                            slot.recording_url && <SkillAudioPlayer src={slot.recording_url} label="Your recording" />
                          )}
                        </div>
                      )}
                    </div>
                  )
                })
              )}
              <p className="mt-2 text-sm font-semibold text-paper-dim">A full mock already includes Speaking. Book here only if you want a separate Speaking session.</p>
              <StudentSpeakingBooking
                selfId={profile.id}
                hasUpcomingSlot={Boolean(upcomingSlot && new Date(upcomingSlot.scheduled_at) > new Date())}
                onChanged={refreshSlots}
              />
            </div>
          )}

          {!loading && section === 'examiners' && (
            <ExaminerMessages
              selfId={profile.id}
              examiners={examiners}
              skillsById={examinerSkills}
            />
          )}
        </div>
      </main>

      {reviewingAttempt && (
        <FrozenAttemptReview
          attemptId={reviewingAttempt.id}
          examTitle={reviewingAttempt.examTitle}
          onClose={() => setReviewingAttempt(null)}
        />
      )}

      {essayReviewId && (
        <WritingReviewModal attemptId={essayReviewId} role="student" onClose={() => setEssayReviewId(null)} />
      )}
    </div>
  )
}

// A small hand-rolled trend line — no charting library in this project
// (see package.json), and a handful of points per skill doesn't need
// one. X positions are evenly spaced by attempt ORDER, not by real date
// gaps — a student who sits mocks a month apart vs. a week apart still
// gets an evenly-readable line rather than points bunched at one edge.
function BandSparkline({ points }) {
  const bands = points.map((p) => Number(p.band))
  const minB = Math.min(...bands)
  const maxB = Math.max(...bands)
  // Pad the domain a bit so a flat line (every attempt the same band)
  // still draws as a visible centered line, not a line pinned to one edge.
  const domainMin = minB === maxB ? minB - 0.5 : minB - 0.25
  const domainMax = minB === maxB ? maxB + 0.5 : maxB + 0.25
  const w = 100
  const h = 32
  const stepX = points.length > 1 ? w / (points.length - 1) : 0

  const coords = points.map((p, i) => {
    const x = points.length > 1 ? i * stepX : w / 2
    const y = h - ((Number(p.band) - domainMin) / (domainMax - domainMin)) * h
    return [x, y]
  })

  const pathD = coords.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ')

  return (
    <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" className="w-full h-8">
      <path d={pathD} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      {coords.map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r="2.2" fill="currentColor" />
      ))}
    </svg>
  )
}

// One skill's trend card — used in the "Score history" panel above.
// `history` is already sorted oldest -> newest, released results only
// (see the bandHistory useMemo). Needs at least 2 points to draw a line
// (one point is just a dot with nothing to compare it to), but still
// shows that one result rather than an empty "no attempts" state.
function BandTrendCard({ label, history }) {
  const latest = history[history.length - 1]
  const first = history[0]
  const delta = history.length >= 2 ? Number(latest.band) - Number(first.band) : null

  return (
    <div className="rounded-xl border border-line bg-panel-2 p-3.5">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-semibold text-paper">{label}</p>
        {history.length > 0 && (
          <span className="text-sm font-semibold text-brass">{formatBand(latest.band)}</span>
        )}
      </div>

      {history.length === 0 && (
        <p className="text-xs text-mist mt-2">No released results yet.</p>
      )}

      {history.length === 1 && (
        <p className="text-xs text-mist mt-2">
          One result so far, {shortDayOf(first.date)}.
        </p>
      )}

      {history.length >= 2 && (
        <>
          <div className="mt-2 text-brass">
            <BandSparkline points={history} />
          </div>
          <div className="mt-1.5 flex items-center justify-between text-[11px] text-mist">
            <span>{shortDayOf(first.date)}</span>
            {delta !== null && delta !== 0 && (
              <span className={delta > 0 ? 'font-semibold text-sage' : 'font-semibold text-coral'}>
                {delta > 0 ? '+' : ''}
                {formatBand(delta).replace('-', '−')} since first
              </span>
            )}
            <span>{shortDayOf(latest.date)}</span>
          </div>
        </>
      )}
    </div>
  )
}

const SKILL_TONE = {
  listening: { name: 'Listening', text: 'text-listening', tint: 'bg-listening-tint', bar: 'bg-listening' },
  reading: { name: 'Reading', text: 'text-reading', tint: 'bg-reading-tint', bar: 'bg-reading' },
  writing: { name: 'Writing', text: 'text-writing', tint: 'bg-writing-tint', bar: 'bg-writing' },
  speaking: { name: 'Speaking', text: 'text-speaking', tint: 'bg-speaking-tint', bar: 'bg-speaking' },
}
const share = (band) => `${Math.min(100, (Number(band) / 9) * 100)}%`

// One skill: a bar out of band 9 with a dark line at the target.
function BandBar({ skill, band, target }) {
  const tone = SKILL_TONE[skill]
  return (
    <div className="grid grid-cols-[76px_minmax(0,1fr)_40px] items-center gap-3 sm:gap-4">
      <span className={`text-[15px] font-extrabold ${tone.text}`}>{tone.name}</span>
      <span className={`relative h-3.5 rounded-full ${tone.tint}`} aria-hidden="true">
        {band != null && <span className={`absolute inset-y-0 left-0 rounded-full ${tone.bar}`} style={{ width: share(band) }} />}
        {target != null && <span className="absolute -inset-y-1 w-[3px] -translate-x-1/2 rounded-full bg-paper" style={{ left: share(target) }} />}
      </span>
      <span className="text-right font-brand text-[18px] font-semibold text-paper">{band == null ? '–' : formatBand(band)}</span>
    </div>
  )
}

function OverallRing({ band, target }) {
  const round = 2 * Math.PI * 86
  const left = target != null && band != null ? Number(target) - Number(band) : null
  return (
    <div className="mx-auto w-[190px] text-center">
      <svg viewBox="0 0 200 200" role="img" aria-label={band == null ? 'No overall band yet' : `Overall band ${formatBand(band)} of 9`}>
        <circle cx="100" cy="100" r="86" fill="none" strokeWidth="18" className="stroke-panel-2" />
        {band != null && <circle cx="100" cy="100" r="86" fill="none" strokeWidth="18" strokeLinecap="round" className="stroke-brass" strokeDasharray={`${(round * Number(band)) / 9} ${round}`} transform="rotate(-90 100 100)" />}
        <text x="100" y="110" textAnchor="middle" className="fill-paper" style={{ font: '600 48px Unbounded, Inter, sans-serif' }}>{band == null ? '–' : formatBand(band)}</text>
        <text x="100" y="136" textAnchor="middle" className="fill-mist" style={{ font: '600 15px Inter, sans-serif' }}>overall</text>
      </svg>
      {left != null && <p className="mt-2 text-sm font-bold text-paper-dim">{left > 0 ? `${formatBand(left)} to your target` : 'You reached your target'}</p>}
    </div>
  )
}

function examinerLabel(examiner, skillsById) {
  const skills = skillsById[examiner.id] || [examiner.role === 'speaking_examiner' ? 'speaking' : 'writing']
  if (skills.includes('speaking') && skills.includes('writing')) return 'Speaking & Writing examiner'
  return skills.includes('speaking') ? 'Speaking examiner' : 'Writing examiner'
}

import ExaminerPayInfo from './booking/ExaminerPayInfo'

function ExaminerMessages({ selfId, examiners, skillsById }) {
  const options = examiners
  const [activeId, setActiveId] = useState(options[0]?.id || null)

  const active = options.find((o) => o.id === activeId) || null

  if (options.length === 0) {
    return (
      <div className="rounded-[20px] border border-dashed border-line bg-panel/80 px-6 py-12 text-center text-sm text-mist">
        No examiner accounts have been set up yet.
      </div>
    )
  }

  return (
    <div className="flex flex-col overflow-hidden rounded-[24px] border border-line bg-panel sm:flex-row">
      {options.length > 1 && <div className="flex shrink-0 gap-2 overflow-x-auto border-b border-line p-3 sm:w-72 sm:flex-col sm:border-b-0 sm:border-r">
        {options.map((examiner) => (
          <button
            key={examiner.id}
            type="button"
            onClick={() => setActiveId(examiner.id)}
            aria-pressed={activeId === examiner.id}
            className={`focus-ring shrink-0 rounded-[14px] px-4 py-3 text-left transition-colors ${
              activeId === examiner.id ? 'bg-brass text-onbrass' : 'text-paper hover:bg-panel-2'
            }`}
          >
            <p className="text-[15px] font-extrabold">{examiner.full_name || examiner.username}</p>
            <p className="mt-0.5 text-[13px] font-semibold opacity-85">
              {examinerLabel(examiner, skillsById)}
            </p>
          </button>
        ))}
      </div>}

      <section className="flex-1 min-w-0 p-3">
        {active && <ExaminerPayInfo examinerId={active.id} />}
        {active && (
          <Chat
            selfId={selfId}
            peerId={active.id}
            peerName={active.full_name || active.username}
          />
        )}
      </section>
    </div>
  )
}
