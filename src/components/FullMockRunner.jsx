import { loadQuestionGroups } from './exam/questionGroups'
import { useEffect, useRef, useState } from 'react'
import { supabase } from '../lib/supabaseClient'
import { ExamTaker, buildAttemptQuestions } from './MockExams'
import { WritingTaker } from './WritingMockExam'
import { stopSpeaking } from '../lib/speech'
import { DeviceCheck, ExamMessage, PartGate } from './booking/ExamGate'
import { readSession, writeSession } from '../lib/sessionState'

/*
 * ================================================================
 * FULL MOCK RUNNER
 * ================================================================
 * Shipped 2026-09-25 (migration_37), replacing free single-module
 * practice in the Mock Test Center's "Take a Test" tab. Jasur's own
 * words: "i dont want them to be able to do watever test they want at
 * anytime, once they start the mock they have to solve listening
 * first, reading and writing next but between there should be
 * instuction smth and confirming like in real exam."
 *
 * A "Full Mock" (full_mock_sets) bundles one already-authored
 * Listening exam + one Reading exam + one Writing exam, built by a
 * teacher in the Content tab. This component is the whole forced-order
 * sequence: pick a set -> Listening instructions/confirm gate ->
 * Listening exam -> Reading gate -> Reading exam -> Writing gate ->
 * Writing exam -> done. Nothing here lets a student jump ahead, go
 * back to a finished section, or pick which module to do first.
 *
 * Reuses the ALREADY-BUILT per-module exam-taking UI rather than
 * duplicating it — <ExamTaker> (exported from MockExams.jsx) runs the
 * timed Listening/Reading experience exactly as it already worked
 * (single-play audio, split passage/questions, instant scoring);
 * <WritingTaker> (exported from WritingMockExam.jsx) runs the Writing
 * task with all its existing real-exam behavior (task switching, paste
 * blocked, autosave, tab-switch logging, minimize/resume). Only the
 * SEQUENCING and the confirm gates between stages are new.
 *
 * Resume behavior: Listening/Reading never supported resuming mid-
 * question (neither did the old free-pick MockExams.jsx) — refreshing
 * mid-section starts that section over, same as before. Writing DOES
 * resume mid-question (it always has, via writing_mock_attempts.
 * started_at) — so re-opening "Take a Test" while on the Writing stage
 * skips straight back into the unfinished essay, no gate repeated,
 * exactly like the real test wouldn't re-show one-time instructions.
 *
 * Visual fidelity note (Jasur agreed to this, 2026-09-25): Listening/
 * Reading's actual exam-taking screen is still MockExams.jsx's
 * original, simpler layout — not yet the full pixel-accurate rebuild
 * (highlighting, notes, a flagged-question navigator, the exact
 * Settings panel) that's still blocked on a couple of visual details
 * from the real test. What's new here — the confirm-before-start gate
 * and the forced Listening->Reading->Writing order — IS real-exam-
 * accurate; the deeper visual polish of the exam screen itself is a
 * separate, later pass.
 *
 * Access-code gate (2026-09-26, migration_45): free self-practice
 * access is gone — MockTestCenter.jsx now renders MockCheckIn.jsx in
 * front of this component instead of this component directly.
 * MockCheckIn hands down `restrictedSet` (the one full_mock_sets row
 * the student's code was issued for) once the student's teacher-issued
 * code checks out. When `restrictedSet` is set, the free "pick a full
 * mock" grid below is skipped entirely — there's only ever one set to
 * sit — and a fresh attempt is started automatically the moment this
 * component loads with nothing already in progress. The instructions+
 * confirm gate itself was also restyled to match the real IELTS
 * check-in/instructions screen (white card, black text, gray
 * instructions box, black pill "Start" button) researched the same
 * day on the official familiarisation site — a deliberate break from
 * the rest of this file's dark brass "ticket" theme, same reasoning as
 * MockCheckIn.jsx's own header comment.
 *
 * Spoken instructions (2026-09-26): the gap flagged right above — "the
 * *seeing* and *confirming* part is real-exam-accurate; there's no
 * actual spoken-audio narration" — is closed here. Jasur, verbatim:
 * "yes ofcourse audio instructions have to be added just like in real
 * exam." Each stage's instructions box now narrates itself once,
 * automatically, via the browser's own text-to-speech (see
 * `lib/speech.js` for why that beats a recorded-audio-file approach),
 * with a Replay/Stop control for anyone who wants to hear it again or
 * would rather read in silence. narratedStagesRef makes sure a stage
 * only auto-narrates the first time its gate is shown per mount — not
 * every re-render, and not again if the student backs out and returns
 * to an already-narrated stage in the same sitting.
 * ================================================================
 */

const STAGE_ORDER = ['listening', 'reading', 'writing']

// A sitting can include only some sections (migration_62 — chosen per
// code by the teacher, e.g. Writing only). The next stage is the next one
// in Listening -> Reading -> Writing order that this sitting includes,
// or 'done'. Must stay identical to public.full_mock_next_stage() in SQL,
// which the database uses to reject any other transition.
function nextStageAfter(stage, sections) {
  const included = Array.isArray(sections) && sections.length ? sections : STAGE_ORDER
  const idx = STAGE_ORDER.indexOf(stage)
  for (let i = idx + 1; i < STAGE_ORDER.length; i++) {
    if (included.includes(STAGE_ORDER[i])) return STAGE_ORDER[i]
  }
  return 'done'
}

const STAGE_META = {
  listening: { label: 'Listening' },
  reading: { label: 'Reading' },
  writing: { label: 'Writing' },
}

export default function FullMockRunner({ selfId, restrictedSet, onExitRestricted }) {
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [sets, setSets] = useState([])
  const [activeAttempt, setActiveAttempt] = useState(null) // { attempt, set } | null
  const [gateConfirmed, setGateConfirmed] = useState(false)
  const [readyToStart, setReadyToStart] = useState(false) // "I confirm" clicked, black Start pill now showing — see gate render below
  const [moduleExamData, setModuleExamData] = useState(null) // { exam, sections } for listening/reading
  const [moduleLoading, setModuleLoading] = useState(false)
  const [writingResume, setWritingResume] = useState(undefined) // undefined = not checked, null = none, object = in-progress attempt
  const [currentStageAttemptId, setCurrentStageAttemptId] = useState(null)
  const [justFinished, setJustFinished] = useState(null) // { score, maxScore } | 'writing' | null, shown before advancing
  const [writingStarting, setWritingStarting] = useState(false) // guards startWriting() from firing more than once

  // The Writing exam row itself (prompts, image, time limit). BUG FIX
  // 2026-09-29: this used to pass WritingTaker a hand-built exam object
  // reading `task1_prompt_snapshot`/`task2_prompt_snapshot` off the attempt
  // row — columns that don't exist anywhere — and no time_limit_minutes,
  // so in a Full Mock the Writing test showed no prompt and its timer
  // computed 0 seconds left and auto-submitted a blank essay immediately.
  // Now the real writing_mock_exams row is loaded and passed through.
  const [writingExam, setWritingExam] = useState(null)

  // The teacher deleted/voided this sitting from Live Mocks while it was
  // open (see the poll below).
  const [cancelledByTeacher, setCancelledByTeacher] = useState(false)

  // A move to the next section that has to wait because the teacher has
  // the sitting paused (the database refuses stage changes while paused).
  // Runs by itself the moment the pause is lifted — see requestAdvance.
  const [pendingAdvance, setPendingAdvance] = useState(null) // { nextStage, extra } | null

  // Pre-exam system check (2026-09-26) — real computer-delivered IELTS
  // runs a short system/sound check before the test proper begins; this
  // mirrors that once per sitting, right before the very first (Listening)
  // gate, rather than repeating it before every stage. Plain in-memory
  // state is enough — the resume-on-refresh fix already skips straight
  // past the gate entirely (via gateConfirmed) for a Listening attempt
  // already under way, so this naturally never re-appears on a refresh
  // either; it only shows for a genuinely fresh start.
  const [systemCheckPassed, setSystemCheckPassed] = useState(false)

  // Spoken instructions — see lib/speech.js and the header comment
  // above. narratedStagesRef tracks which stage keys have already
  // auto-played once this mount, so returning to a gate already heard
  // doesn't narrate itself again unprompted.
  // True only while the instructions + "I confirm" screen itself is on
  // screen — that's the only place the instructions are read aloud.
  // BUG FIX 2026-09-29 (Jasur: "the instructions are playing when i press
  // continue after pasting my name and code... this window is just for
  // checking the internet and sound"): this used to also be true while the
  // System check screen was showing before Listening (the check is drawn
  // in place of the gate, but nothing here knew that), so the narration
  // started over the sound check. Same for the paused / cancelled / "move
  // on" screens, which also replace the gate.
  const gateIsShowing = Boolean(
    activeAttempt && activeAttempt.attempt.stage !== 'done' && !gateConfirmed &&
      !(activeAttempt.attempt.stage === 'writing' && writingResume) &&
      !(activeAttempt.attempt.stage === 'listening' && !systemCheckPassed) &&
      !activeAttempt.attempt.paused_at &&
      !pendingAdvance &&
      !cancelledByTeacher
  )

  // 2026-10-14: the instructions are now the "Test information" player
  // (TestInfoVideo) the student starts with Play, like the official
  // test — no more reading them out automatically.

  // Stop narrating the moment the student moves on (confirms, exits, or
  // the whole runner unmounts) — a real invigilator doesn't keep talking
  // once the section has started either.
  useEffect(() => {
    if (!gateIsShowing) stopSpeaking()
  }, [gateIsShowing])

  useEffect(() => stopSpeaking, [])

  const loadAll = async () => {
    setLoading(true)
    setError('')

    // Access-code gate: MockCheckIn already verified the code and knows
    // exactly which set this is for — no free pick, and no need to load
    // every published set just to show one.
    if (restrictedSet) {
      // Only an unfinished sitting of THIS set — with pausing, a student
      // can now legitimately have an unfinished sitting of another set
      // waiting (resumed from MockCheckIn's "Continue" instead); resuming
      // that one here would have run the wrong set's exams under this
      // set's title.
      const { data: attemptRows, error: attemptsError } = await supabase
        .from('full_mock_attempts')
        .select('*')
        .eq('student_id', selfId)
        .eq('set_id', restrictedSet.id)
        .neq('stage', 'done')
        .order('started_at', { ascending: false })
        .limit(1)

      if (attemptsError) console.error('Failed to load full mock progress:', attemptsError)

      setSets([restrictedSet])

      const inProgress = (attemptRows || [])[0] || null
      if (inProgress) {
        // Resume whatever's already in progress — same "don't lose their
        // place" behavior as the free-pick path always had. Only
        // restrictedSet's own title/exam ids are available here, which is
        // fine even in the edge case of a stale in-progress attempt from
        // a different set (unreachable going forward, now that every
        // attempt starts from a code tied to one specific set).
        setActiveAttempt({ attempt: inProgress, set: restrictedSet })
        setGateConfirmed(false)
        setReadyToStart(false)
        setLoading(false)
      } else {
        // Nothing in progress — this code is fresh, start the one set it
        // was issued for immediately. No grid, no picking.
        await startFullMock(restrictedSet)
        setLoading(false)
      }
      return
    }

    const [{ data: setRows, error: setsError }, { data: attemptRows, error: attemptsError }] =
      await Promise.all([
        supabase
          .from('full_mock_sets')
          .select('*')
          .eq('is_active', true)
          .order('sort_order', { ascending: true }),
        supabase
          .from('full_mock_attempts')
          .select('*')
          .eq('student_id', selfId)
          .neq('stage', 'done')
          .order('started_at', { ascending: false })
          .limit(1),
      ])

    if (setsError) setError(setsError.message || 'Could not load full mocks.')
    if (attemptsError) console.error('Failed to load full mock progress:', attemptsError)

    setSets(setRows || [])

    const inProgress = (attemptRows || [])[0] || null
    if (inProgress) {
      const set = (setRows || []).find((s) => s.id === inProgress.set_id) || null
      setActiveAttempt({ attempt: inProgress, set })
      setGateConfirmed(false)
      setReadyToStart(false)
    } else {
      setActiveAttempt(null)
    }

    setLoading(false)
  }

  useEffect(() => {
    if (!selfId) return
    loadAll()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selfId])

  // Load the specific Listening/Reading exam's sections+questions once
  // an attempt is on that stage — same query MockExams.jsx's openExam()
  // uses, just pointed at one specific exam id instead of a free pick.
  useEffect(() => {
    const stage = activeAttempt?.attempt?.stage
    if (!activeAttempt?.set || (stage !== 'listening' && stage !== 'reading')) {
      setModuleExamData(null)
      return
    }

    let cancelled = false
    const examId = stage === 'listening' ? activeAttempt.set.listening_exam_id : activeAttempt.set.reading_exam_id

    const load = async () => {
      setModuleLoading(true)
      const { data: exam, error: examError } = await supabase
        .from('mock_exams')
        .select('*')
        .eq('id', examId)
        .single()

      if (cancelled) return
      if (examError) {
        setError(examError.message || 'Could not load this exam.')
        setModuleLoading(false)
        return
      }

      // Resume-on-refresh, gate half: ExamTaker itself already resumes an
      // in-progress mock_attempts row instead of starting over (see
      // MockExams.jsx), but it never even mounts until `gateConfirmed` is
      // true — and that's plain component state, so a refresh reset it to
      // false and re-showed the "read the instructions and confirm"
      // screen every time, even for a stage already well underway. The
      // real exam's own rule is "you'll only see this once" — so if an
      // attempt already exists here (unsubmitted), skip straight past the
      // gate instead of making the student click "I confirm" again for an
      // exam they already started.
      const { data: inProgress } = await supabase
        .from('mock_attempts')
        .select('id')
        .eq('exam_id', examId)
        .eq('user_id', selfId)
        .is('submitted_at', null)
        .limit(1)
        .maybeSingle()
      if (!cancelled && inProgress) setGateConfirmed(true)

      // Already FINISHED this section in this sitting, but the stage never
      // moved on — e.g. the page was closed on the "Test submitted" screen
      // before pressing Continue, or the teacher paused it right then.
      // Without this, the gate would show again and "Start" would begin a
      // brand-new attempt at a section already sat. Move on instead
      // (or queue that move until the teacher resumes, if paused).
      if (!inProgress) {
        const { data: finished } = await supabase
          .from('mock_attempts')
          .select('id')
          .eq('exam_id', examId)
          .eq('user_id', selfId)
          .not('submitted_at', 'is', null)
          .gte('started_at', activeAttempt.attempt.started_at)
          .order('submitted_at', { ascending: false })
          .limit(1)
          .maybeSingle()

        if (cancelled) return
        if (finished) {
          requestAdvance(nextStageAfter(stage, activeAttempt.attempt.sections), {
            [stage === 'listening' ? 'listening_attempt_id' : 'reading_attempt_id']: finished.id,
          })
          setModuleLoading(false)
          return
        }
      }

      const { data: sections, error: sectionsError } = await supabase
        .from('mock_sections')
        .select('*')
        .eq('exam_id', examId)
        .order('order_index', { ascending: true })

      if (cancelled) return
      if (sectionsError) {
        setError(sectionsError.message || 'Could not load this exam.')
        setModuleLoading(false)
        return
      }

      const sectionIds = (sections || []).map((s) => s.id)
      // 2026-09-26: mock_questions_public used to be a plain view anyone
      // signed in could query directly for ANY active exam, with no
      // check that this student was ever actually issued a code for
      // it — migration_57 replaced it with this security-definer
      // function, which only returns rows for a teacher or a student
      // holding a checked-in access code for the Full Mock set this
      // exam belongs to (exactly the code MockCheckIn.jsx stamps
      // used_at on). Same columns back, just sorted here instead of
      // via a chained .order() on an rpc() call.
      const { data: questionsRaw, error: questionsError } = await supabase.rpc(
        'get_mock_questions_public',
        { p_section_ids: sectionIds.length ? sectionIds : ['00000000-0000-0000-0000-000000000000'] }
      )

      if (cancelled) return
      if (questionsError) {
        setError(questionsError.message || 'Could not load this exam.')
        setModuleLoading(false)
        return
      }

      const questions = [...(questionsRaw || [])].sort((a, b) => a.order_index - b.order_index)
      // Stored question groups (migration_74) — [] if not there yet.
      const storedGroups = await loadQuestionGroups(supabase, sectionIds)
      if (cancelled) return

      setModuleExamData({
        exam,
        sections: (sections || []).map((s) => ({
          ...s,
          groups: storedGroups.filter((g) => g.section_id === s.id),
          // Randomized question bank (2026-09-25) — draws a fresh random
          // subset/order each time this stage loads, if the exam has it
          // turned on. See MockExams.jsx's buildAttemptQuestions comment.
          questions: buildAttemptQuestions((questions || []).filter((q) => q.section_id === s.id), exam),
        })),
      })
      setModuleLoading(false)
    }

    load()
    return () => {
      cancelled = true
    }
  }, [activeAttempt?.attempt?.stage, activeAttempt?.set])

  // Writing stage: check for an already-started, unsubmitted attempt so
  // a refresh/minimize resumes straight back in instead of re-showing
  // the gate — same resume convention WritingMockExam.jsx already uses.
  useEffect(() => {
    const stage = activeAttempt?.attempt?.stage
    if (stage !== 'writing' || !activeAttempt?.set) {
      setWritingResume(undefined)
      return
    }

    let cancelled = false
    // 2026-10-06 review: a failed lookup used to set writingResume=null,
    // which made the start effect INSERT a fresh writing attempt (new
    // clock, empty essay). Now the lookup is retried with backoff and, if
    // it keeps failing, an error is shown and nothing is inserted.
    const check = async () => {
      let checkError = null
      for (let i = 0; i < 4; i += 1) {
        if (i > 0) await new Promise((resolve) => setTimeout(resolve, 1000 * 2 ** (i - 1)))
        if (cancelled) return
        const res = await supabase
          .from('writing_mock_attempts')
          .select('*')
          .eq('exam_id', activeAttempt.set.writing_exam_id)
          .eq('student_id', selfId)
          .is('submitted_at', null)
          .order('started_at', { ascending: false })
          .limit(1)
        if (cancelled) return
        if (!res.error) {
          setWritingResume((res.data || [])[0] || null)
          return
        }
        checkError = res.error
        console.error('Failed to check for an in-progress writing attempt:', checkError)
      }
      setError("Couldn't check for a writing task already in progress. Please check your connection and reload the page.")
    }

    check()
    return () => {
      cancelled = true
    }
  }, [activeAttempt?.attempt?.stage, activeAttempt?.set, selfId])

  // Writing stage: load the real writing exam row (see writingExam's note).
  useEffect(() => {
    const setRow = activeAttempt?.set
    if (activeAttempt?.attempt?.stage !== 'writing' || !setRow) {
      setWritingExam(null)
      return
    }

    let cancelled = false
    supabase
      .from('writing_mock_exams')
      .select('*')
      .eq('id', setRow.writing_exam_id)
      .single()
      .then(({ data, error: examError }) => {
        if (cancelled) return
        if (examError) {
          setError(examError.message || 'Could not load the writing test.')
          return
        }
        setWritingExam(data)
      })
    return () => {
      cancelled = true
    }
  }, [activeAttempt?.attempt?.stage, activeAttempt?.set])

  // Teacher control (migration_62): watch this sitting's own row every 5s
  // for a pause/resume, a section skipped or ended from Live Mocks, or the
  // sitting being deleted. The stage-change effect right below then resets
  // the gate for whatever section comes next.
  useEffect(() => {
    const attemptRowId = activeAttempt?.attempt?.id
    if (!attemptRowId || activeAttempt.attempt.stage === 'done' || cancelledByTeacher) return

    let cancelled = false
    const timer = setInterval(async () => {
      // Only what this poll compares (2026-10-06) — was select('*') every
      // 5 s; the rest of the row is kept from what's already loaded.
      const { data: row, error: pollError } = await supabase
        .from('full_mock_attempts')
        .select('id, stage, paused_at, sections')
        .eq('id', attemptRowId)
        .maybeSingle()

      if (cancelled || pollError) return
      if (!row) {
        setCancelledByTeacher(true)
        return
      }

      setActiveAttempt((prev) => {
        if (!prev || prev.attempt.id !== row.id) return prev
        const a = prev.attempt
        if (
          a.stage === row.stage &&
          a.paused_at === row.paused_at &&
          JSON.stringify(a.sections) === JSON.stringify(row.sections)
        ) {
          return prev
        }
        return { ...prev, attempt: { ...a, ...row } }
      })
    }, 5000)

    return () => {
      cancelled = true
      clearInterval(timer)
    }
  }, [activeAttempt?.attempt?.id, activeAttempt?.attempt?.stage, cancelledByTeacher])

  // Latest activeAttempt for callbacks created in older renders (the
  // module-load effect, ExamTaker's onExit) — same stale-closure reason as
  // the refs in MockExams.jsx.
  const activeAttemptRef = useRef(activeAttempt)
  activeAttemptRef.current = activeAttempt

  // Run a queued move as soon as the teacher resumes.
  useEffect(() => {
    if (!pendingAdvance || activeAttempt?.attempt?.paused_at) return
    const queued = pendingAdvance
    setPendingAdvance(null)
    advanceStage(queued.nextStage, queued.extra)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingAdvance, activeAttempt?.attempt?.paused_at])

  // The system check is shown once per sitting — a refresh after passing it
  // shouldn't put the student through it again (sessionStorage, per sitting).
  const sittingIdForCheck = activeAttempt?.attempt?.id
  useEffect(() => {
    if (sittingIdForCheck && readSession(`ielts:systemCheck:${sittingIdForCheck}`, false)) {
      setSystemCheckPassed(true)
    }
  }, [sittingIdForCheck])

  // Booked through registration (migration 210): no breaks, so the server
  // starts the next part's clock 3 minutes after the last part is handed in.
  const [noBreaks, setNoBreaks] = useState(false)
  useEffect(() => {
    if (!sittingIdForCheck) return undefined
    let cancelled = false
    supabase
      .from('mock_bookings')
      .select('id')
      .eq('full_attempt_id', sittingIdForCheck)
      .limit(1)
      .then(({ data }) => {
        if (!cancelled) setNoBreaks(Boolean(data?.length))
      })
    return () => {
      cancelled = true
    }
  }, [sittingIdForCheck])

  const prevStageRef = useRef(null)
  useEffect(() => {
    const stage = activeAttempt?.attempt?.stage ?? null
    if (prevStageRef.current && stage && prevStageRef.current !== stage) {
      setGateConfirmed(false)
      setReadyToStart(false)
      setCurrentStageAttemptId(null)
      setJustFinished(null)
    }
    prevStageRef.current = stage
  }, [activeAttempt?.attempt?.stage])

  // Writing stage: once confirmed and we know there's nothing to resume,
  // start a fresh writing_mock_attempts row exactly once. This has to be
  // an effect (not a call inside the render body) — a render-body call
  // would fire again on every re-render until writingResume updates,
  // inserting duplicate attempts. writingStarting guards the in-flight
  // gap between kicking off the insert and its result landing in state.
  useEffect(() => {
    const stage = activeAttempt?.attempt?.stage
    if (stage !== 'writing' || !gateConfirmed || writingResume !== null || writingStarting) return
    if (activeAttempt?.attempt?.paused_at) return

    let cancelled = false
    setWritingStarting(true)
    startWriting().finally(() => {
      if (!cancelled) setWritingStarting(false)
    })
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeAttempt?.attempt?.stage, activeAttempt?.attempt?.paused_at, gateConfirmed, writingResume, writingStarting])

  const startFullMock = async (set) => {
    setError('')
    const { data, error: startError } = await supabase
      .from('full_mock_attempts')
      .insert({ set_id: set.id, student_id: selfId, stage: 'listening' })
      .select('*')
      .single()

    if (startError) {
      setError(startError.message || 'Could not start this full mock.')
      return
    }

    setActiveAttempt({ attempt: data, set })
    setGateConfirmed(false)
    setReadyToStart(false)
    setCurrentStageAttemptId(null)
    setJustFinished(null)
  }

  const advanceStage = async (nextStage, extra = {}) => {
    const payload = { stage: nextStage, updated_at: new Date().toISOString(), ...extra }
    if (nextStage === 'done') payload.completed_at = new Date().toISOString()

    const { data, error: updateError } = await supabase
      .from('full_mock_attempts')
      .update(payload)
      .eq('id', activeAttempt.attempt.id)
      .select('*')
      .single()

    if (updateError) {
      setError(updateError.message || 'Could not save your progress — please try again.')
      return
    }

    setActiveAttempt((prev) => ({ ...prev, attempt: data }))
    setGateConfirmed(false)
    setReadyToStart(false)
    setCurrentStageAttemptId(null)
    setModuleExamData(null)
    setJustFinished(null)
  }

  // advanceStage, unless the sitting is paused right now — then queue it.
  const requestAdvance = (nextStage, extra = {}) => {
    if (activeAttemptRef.current?.attempt?.paused_at) {
      setPendingAdvance({ nextStage, extra })
      return
    }
    advanceStage(nextStage, extra)
  }

  const startWriting = async () => {
    setError('')
    const { data, error: startError } = await supabase
      .from('writing_mock_attempts')
      .insert({ exam_id: activeAttempt.set.writing_exam_id, student_id: selfId })
      .select('*')
      .single()

    if (startError) {
      // Only one unsubmitted writing attempt per student+exam is allowed
      // now (2026-10-06 unique index) — if one already exists (another tab
      // started it), resume that one instead of failing.
      if (startError.code === '23505') {
        const { data: existing } = await supabase
          .from('writing_mock_attempts')
          .select('*')
          .eq('exam_id', activeAttempt.set.writing_exam_id)
          .eq('student_id', selfId)
          .is('submitted_at', null)
          .order('started_at', { ascending: false })
          .limit(1)
          .maybeSingle()
        if (existing) {
          setWritingResume(existing)
          return
        }
      }
      setError(startError.message || 'Could not start the writing task.')
      return
    }

    setWritingResume(data)
  }

  const backToPicker = () => {
    setActiveAttempt(null)
    setGateConfirmed(false)
    setReadyToStart(false)
    setModuleExamData(null)
    setWritingResume(undefined)
    loadAll()
  }

  // Once a code is checked in there's no free picker to go "back" to —
  // hand control back to MockCheckIn so it shows the check-in form again
  // for whatever code the student uses next time.
  const finishUp = restrictedSet && onExitRestricted ? onExitRestricted : backToPicker

  if (loading) {
    return (
      <div className="ticket rounded-2xl p-8 text-center">
        <p className="text-sm text-mist">Loading…</p>
      </div>
    )
  }

  // ---- No attempt in progress: pick a full mock ----
  if (!activeAttempt) {
    return (
      <div className="ticket rounded-2xl p-5 sm:p-6 flex flex-col gap-5">
        <div>
          <div className="text-[10px] uppercase tracking-[0.18em] text-brass font-mono">
            Full mock exams
          </div>
          <h2 className="font-display text-2xl sm:text-3xl mt-1">Full Mock</h2>
          <p className="text-sm text-mist mt-1.5 max-w-md">
            Sit Listening, Reading and Writing back-to-back, in that order, under real exam
            conditions — timed, no skipping ahead. Just like a real exam, results aren't
            available immediately — your teacher releases them once they're ready.
          </p>
        </div>

        <div className="border-t border-line pt-4">
          {error && <p className="text-sm text-coral mb-3">{error}</p>}

          {sets.length === 0 ? (
            <p className="text-sm text-mist">No full mocks published yet — check back soon.</p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {sets.map((set) => (
                <button
                  key={set.id}
                  type="button"
                  onClick={() => startFullMock(set)}
                  className="focus-ring group flex flex-col justify-between rounded-xl border border-line bg-panel-2 p-4 text-left transition hover:border-brass/40 hover:bg-panel"
                >
                  <div>
                    <span className="inline-flex items-center rounded-full bg-brass/15 px-2.5 py-1 text-[11px] font-semibold text-brass">
                      Full Mock
                    </span>
                    <p className="mt-2.5 font-display text-sm text-paper">{set.title}</p>
                    <p className="mt-1 text-xs text-mist">Listening → Reading → Writing</p>
                  </div>
                  <span className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-brass group-hover:text-brass-dim">
                    Start <span aria-hidden>→</span>
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    )
  }

  const stage = activeAttempt.attempt.stage
  const meta = STAGE_META[stage]
  const setTitle = activeAttempt.set?.title || 'Full Mock'
  const sittingSections = activeAttempt.attempt.sections
  const isPaused = Boolean(activeAttempt.attempt.paused_at)

  // The one way out of the locked exam screen, and only while the teacher has
  // it paused, so it can never be used to walk out of a running section.
  const pausedScreen = (
    <ExamMessage setTitle={setTitle} title="Your test is paused" action="Leave for now" onAction={finishUp}>
      Your teacher has paused this test, and nothing is lost. You will go on with {meta?.label || 'the next part'} when your
      teacher resumes it. To finish another day, leave now and come back through Mocks.
    </ExamMessage>
  )

  // ---- Sitting deleted/voided by the teacher while open ----
  if (cancelledByTeacher) {
    return (
      <ExamMessage setTitle={setTitle} title="Your teacher cancelled this test" action="OK" onAction={finishUp}>
        Nothing from it will count. Ask your teacher when you can take it again.
      </ExamMessage>
    )
  }

  // ---- Done ----
  if (stage === 'done') {
    return (
      <ExamMessage setTitle={setTitle} title="Your exam is finished" action={restrictedSet ? 'Done' : 'Back to Full Mocks'} onAction={finishUp}>
        Everything is handed in. Your teacher will release your bands, and you will see them in Mocks, on the Results page.
      </ExamMessage>
    )
  }

  // ---- A move to the next section is queued behind a teacher pause ----
  if (pendingAdvance) {
    return isPaused ? (
      pausedScreen
    ) : (
      <div className="ticket rounded-2xl p-8 text-center">
        <p className="text-sm text-mist">Continuing…</p>
      </div>
    )
  }

  // ---- Writing stage: resume straight in if already started ----
  // (pausing is handled inside WritingTaker itself, so nothing typed is
  // ever lost by unmounting it)
  if (stage === 'writing' && writingResume) {
    if (!writingExam) {
      return (
        <div className="ticket rounded-2xl p-8 text-center">
          <p className="text-sm text-mist">Loading the writing test…</p>
          {error && <p className="mt-3 text-sm text-coral">{error}</p>}
        </div>
      )
    }
    return (
      <WritingTaker
        exam={writingExam}
        attempt={writingResume}
        onDone={() => advanceStage('done', { writing_attempt_id: writingResume.id })}
        onMinimize={backToPicker}
      />
    )
  }

  // ---- Listening/Reading stage: exam already confirmed+started ----
  // (same: ExamTaker shows its own "paused" cover and freezes its clock)
  if ((stage === 'listening' || stage === 'reading') && gateConfirmed) {
    if (moduleLoading || !moduleExamData) {
      return (
        <div className="ticket rounded-2xl p-8 text-center">
          <p className="text-sm text-mist">Loading {meta.label.toLowerCase()} exam…</p>
        </div>
      )
    }

    const nextStage = nextStageAfter(stage, sittingSections)
    const nextLabel = nextStage === 'done' ? null : STAGE_META[nextStage].label

    // 2026-10-06 review: ExamTaker's error screen used to offer this same
    // "Continue to Reading →" button even when the attempt never started
    // or never got submitted — pressing it skipped Listening for good.
    // Now the error screen only offers "Try again" here
    // (allowExitOnError={false}); onExit is reached only from the
    // "Test submitted" screen. If the server refuses the move, its error
    // is shown above the exam instead of disappearing.
    return (
      <>
        {error && (
          <div className="mb-3 rounded-xl border border-coral/40 bg-coral/10 px-4 py-3 text-center text-sm text-coral">
            {error}
          </div>
        )}
        <ExamTaker
          selfId={selfId}
          exam={moduleExamData.exam}
          sections={moduleExamData.sections}
          ctaLabel={nextLabel ? `Continue to ${nextLabel} →` : 'Finish →'}
          allowExitOnError={false}
          onAttemptStarted={setCurrentStageAttemptId}
          onExit={() => {
            setError('')
            requestAdvance(nextStage, {
              [stage === 'listening' ? 'listening_attempt_id' : 'reading_attempt_id']:
                currentStageAttemptId,
            })
          }}
        />
      </>
    )
  }

  // ---- Paused by the teacher between/before sections ----
  if (isPaused) {
    return pausedScreen
  }

  // ---- System check (once, before Listening's gate only) ----
  if (stage === 'listening' && !gateConfirmed && !systemCheckPassed) {
    return (
      <DeviceCheck
        setTitle={setTitle}
        sections={sittingSections}
        attempt={activeAttempt.attempt}
        noBreaks={noBreaks}
        onContinue={() => {
          writeSession(`ielts:systemCheck:${activeAttempt.attempt.id}`, true)
          setSystemCheckPassed(true)
        }}
      />
    )
  }

  // ---- Writing stage: confirmed, no in-progress attempt yet — the effect
  // above starts one; this just shows a loading state while that lands.
  if (stage === 'writing' && gateConfirmed && writingResume === null) {
    return (
      <div className="ticket rounded-2xl p-8 text-center">
        <p className="text-sm text-mist">Starting the writing task…</p>
        {error && <p className="mt-3 text-sm text-coral">{error}</p>}
      </div>
    )
  }

  // ---- Instructions + confirm gate (default for every stage) ----
  // Two steps on purpose, like the real test: confirm, then start.
  return (
    <PartGate
      setTitle={setTitle}
      sections={sittingSections}
      attempt={activeAttempt.attempt}
      noBreaks={noBreaks}
      error={error}
      confirmed={readyToStart || gateConfirmed}
      onConfirm={setReadyToStart}
      starting={gateConfirmed}
      onStart={() => setGateConfirmed(true)}
    />
  )
}
