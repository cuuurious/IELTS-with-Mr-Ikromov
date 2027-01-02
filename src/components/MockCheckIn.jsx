import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabaseClient'
import FullMockRunner from './FullMockRunner'
import MockLibrary from './MockLibrary'
import MockBooking from './booking/MockBooking'

/*
 * ================================================================
 * MOCK CHECK-IN
 * ================================================================
 * Shipped 2026-09-26 (migration_45). Jasur, verbatim: "this confirming
 * window has to be the same as well, maybe we could add a window to
 * login with their full name and a special password or code or smth
 * to login and start close to real ielts style that password or code
 * will be made up by a teacher and assigned to a particular mock
 * session, they will login and see that window where they will see
 * instrutcions and hear them as well and confirm there."
 *
 * Confirmed scope (AskUserQuestion, same day): one code per student
 * per attempt (never shared across a group/session), and this
 * REPLACES free self-practice access entirely. Since migration_37
 * already made "Full Mock" the only way a student sits Listening,
 * Reading or Writing at all, gating this one entry point
 * (MockTestCenter.jsx's "Take a Test" tab) covers all three modules —
 * MockTestCenter now renders THIS component instead of <FullMockRunner>
 * directly. Nobody reaches a mock without a teacher-issued code first,
 * mimicking a real IELTS candidate check-in.
 *
 * The real access control is Postgres RLS on mock_access_codes
 * (student_id = auth.uid()) — a student can never even see, let alone
 * consume, another student's code row. That makes the full-name field
 * below cosmetic/ceremonial (an audit trail of what they typed, stored
 * in entered_full_name), not an auth check — same as the real exam's
 * own check-in, which also just asks for a name against an ID the
 * invigilator already issued.
 *
 * Styled to match the official IELTS familiarisation site
 * (cdielts.gelielts.com), researched 2026-09-26: white card, black
 * headline, gray secondary text, a black pill primary button — a
 * deliberate break from the app's own dark brass "ticket" theme used
 * everywhere else, because the whole point (Jasur, earlier in this
 * project) is "they have to feel that it is like a real exam not just
 * a website they use every day." FullMockRunner.jsx's own instructions
 * + confirm gate was restyled the same way, same day, for the same
 * reason — the two screens are meant to feel like one continuous flow.
 * ================================================================
 */

function normalizeCode(raw) {
  return raw.trim().toUpperCase().replace(/\s+/g, '')
}

// `checkedInSet` (a full_mock_sets row, once a code checks out) is owned
// by MockTestCenter, not held here — see the EXAM LOCKDOWN note there.
// Setting it is what switches MockTestCenter into its locked full-screen
// layout, which remounts this component in a new spot; keeping it up
// there means that remount can't wipe it.
export default function MockCheckIn({ selfId, checkedInSet, onCheckedInSetChange, onResults }) {
  const [fullName, setFullName] = useState('')
  const [code, setCode] = useState('')
  const [checking, setChecking] = useState(false)
  const [error, setError] = useState('')
  const setCheckedInSet = onCheckedInSetChange

  /*
   * ================================================================
   * AVAILABLE MOCKS + REQUEST ACCESS (migration_61)
   * ================================================================
   * Shipped 2026-09-27. Before this, a student could only ever start a
   * mock if a teacher proactively issued them a code — there was no
   * screen where they could see what's available and ask for one
   * themselves. Jasur's own suggestion, after asking why the teacher's
   * Issue Codes picker looked empty: "maybe we have to add smth like
   * request teacher to start mock and then teacher is able to accept
   * one by one or all at the same time??"
   *
   * Every PUBLISHED (is_active) Full Mock set is listed below, regardless
   * of group — full_mock_sets_select's own RLS already exposes every
   * active set to any signed-in student (migration_37), so this is
   * exactly what a student could already see if they queried the table
   * directly; this just gives it a real screen and a button. Requesting
   * inserts a mock_access_requests row; the teacher's Full Mocks tab
   * shows it in a new "Mock requests" queue, and approving it there
   * auto-generates and sends the actual code — this screen never
   * creates a code itself, only asks for one.
   */
  const [fullMockSets, setFullMockSets] = useState([])
  const [myRequests, setMyRequests] = useState([])
  const [myUnusedCodes, setMyUnusedCodes] = useState([])
  const [availableLoading, setAvailableLoading] = useState(true)
  const [requestingSetId, setRequestingSetId] = useState(null)
  const [requestError, setRequestError] = useState('')

  const reloadAvailableMocks = async () => {
    const [{ data: setRows, error: setsError }, { data: requestRows, error: requestsError }, { data: codeRows, error: codesError }] =
      await Promise.all([
        supabase
          .from('full_mock_sets')
          .select('id, title, listening_exam_id, reading_exam_id, writing_exam_id, created_at')
          .eq('is_active', true)
          .order('title', { ascending: true }),
        supabase
          .from('mock_access_requests')
          .select('*')
          .eq('student_id', selfId)
          .order('requested_at', { ascending: false }),
        supabase
          .from('mock_access_codes')
          .select('*')
          .eq('student_id', selfId)
          .is('used_at', null)
          .eq('revoked', false),
      ])

    if (setsError) console.error('Failed to load full mock sets:', setsError)
    if (requestsError) console.error('Failed to load mock access requests:', requestsError)
    if (codesError) console.error('Failed to load access codes:', codesError)

    // Number order (1, 2 … 20). Text order would put Mock 10 before Mock 2.
    setFullMockSets([...(setRows || [])].sort((a, b) => String(a.title || '').localeCompare(String(b.title || ''), 'en', { numeric: true })))
    setMyRequests(requestRows || [])
    setMyUnusedCodes(codeRows || [])
    setAvailableLoading(false)
  }

  useEffect(() => {
    reloadAvailableMocks()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selfId])

  /*
   * UNFINISHED SITTINGS — "Continue" (2026-09-29, migration_62). A code
   * is single-use, so before teacher pausing existed there was no way
   * back into a sitting once its window was closed. Now a teacher can
   * pause a mock so the student finishes (say) Writing another day — this
   * lists every sitting the student hasn't finished, with a Continue
   * button that re-enters it without a new code. FullMockRunner then
   * resumes exactly where it was (and shows "paused" if it still is).
   */
  const [unfinished, setUnfinished] = useState([]) // [{ attempt, set }]
  const [continueError, setContinueError] = useState('')

  useEffect(() => {
    let cancelled = false
    const load = async () => {
      const { data: rows, error: rowsError } = await supabase
        .from('full_mock_attempts')
        .select('*')
        .eq('student_id', selfId)
        .neq('stage', 'done')
        .order('started_at', { ascending: false })

      if (cancelled) return
      if (rowsError) {
        console.error('Failed to load unfinished mocks:', rowsError)
        return
      }
      const setIds = [...new Set((rows || []).map((r) => r.set_id))]
      if (setIds.length === 0) {
        setUnfinished([])
        return
      }
      const { data: setRows } = await supabase.from('full_mock_sets').select('*').in('id', setIds)
      if (cancelled) return
      const setById = {}
      ;(setRows || []).forEach((s) => {
        setById[s.id] = s
      })
      setUnfinished(
        (rows || []).filter((r) => setById[r.set_id]).map((r) => ({ attempt: r, set: setById[r.set_id] }))
      )
    }
    load()
    return () => {
      cancelled = true
    }
  }, [selfId])

  const continueSitting = (set) => {
    setContinueError('')
    if (!set) {
      setContinueError('This mock is no longer available — ask your teacher.')
      return
    }
    setCheckedInSet(set)
  }

  // What to show for one set: an unused/unrevoked code takes priority
  // (they can act on it right now), then a pending request, then their
  // most recent rejected request (if any), then nothing — offer to
  // request. A used-up code from a past attempt falls through here just
  // like "nothing", so requesting a retake works the same as a first try.
  const statusForSet = (setId) => {
    const unusedCode = myUnusedCodes.find((c) => c.full_mock_set_id === setId)
    if (unusedCode) return { kind: 'has-code', code: unusedCode }

    const pending = myRequests.find((r) => r.full_mock_set_id === setId && r.status === 'pending')
    if (pending) return { kind: 'pending', request: pending }

    const lastRejected = myRequests
      .filter((r) => r.full_mock_set_id === setId && r.status === 'rejected')
      .sort((a, b) => new Date(b.requested_at) - new Date(a.requested_at))[0]
    if (lastRejected) return { kind: 'rejected', request: lastRejected }

    return { kind: 'none' }
  }

  const requestAccess = async (setId) => {
    setRequestingSetId(setId)
    setRequestError('')
    try {
      const { error: insertError } = await supabase
        .from('mock_access_requests')
        .insert({ student_id: selfId, full_mock_set_id: setId, status: 'pending' })

      // 23505 = unique_violation — a pending request for this set already
      // exists (e.g. a double-click, or another tab beat this one to it).
      // Not a real failure from the student's point of view: they already
      // have a pending request either way, so just refresh and move on.
      if (insertError && insertError.code !== '23505') throw insertError

      await reloadAvailableMocks()
    } catch (err) {
      console.error('Could not request mock access:', err)
      setRequestError(err?.message || 'Could not send that request — please try again.')
    } finally {
      setRequestingSetId(null)
    }
  }

  /*
   * REGISTRATION (migration 210): students book a mock themselves, so the
   * code form below is only a fallback. It stays the whole screen until the
   * teacher opens registration (or if the SQL has not been run yet).
   */
  const [booking, setBooking] = useState(null) // null = checking
  const [runningSet, setRunningSet] = useState(null) // the booked mock in progress has its own ticket
  useEffect(() => {
    let cancelled = false
    Promise.all([
      supabase.from('mock_settings').select('registration_open').eq('id', 1).maybeSingle(),
      supabase.from('mock_bookings').select('id, status, set_id').eq('student_id', selfId),
    ]).then(([s, b]) => {
      if (cancelled) return
      setRunningSet((b.data || []).find((x) => x.status === 'started')?.set_id || null)
      setBooking(Boolean(!s.error && !b.error && (s.data?.registration_open || b.data?.length)))
    })
    return () => {
      cancelled = true
    }
  }, [selfId])

  const resetForNextCode = () => {
    setCheckedInSet(null)
    setFullName('')
    setCode('')
    setError('')
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (checking) return

    const trimmedName = fullName.trim()
    const normalizedCode = normalizeCode(code)

    if (!trimmedName) {
      setError('Enter your full name as your teacher has it.')
      return
    }
    if (!normalizedCode) {
      setError('Enter the code your teacher gave you.')
      return
    }

    setChecking(true)
    setError('')

    try {
      const { data: row, error: lookupError } = await supabase
        .from('mock_access_codes')
        .select('*')
        .eq('code', normalizedCode)
        .eq('student_id', selfId)
        .maybeSingle()

      if (lookupError) throw lookupError

      // RLS already scopes this select to student_id = auth.uid(), so a
      // typo, a code meant for a different student, or one that was
      // never issued all land here the same way — a plain "not found"
      // never reveals which of those it actually was.
      if (!row) {
        setError("That code isn't valid for your account — double-check it with your teacher.")
        return
      }
      if (row.revoked) {
        setError('This code has been cancelled by your teacher. Ask them for a new one.')
        return
      }
      if (row.used_at) {
        setError(
          unfinished.some((u) => u.set.id === row.full_mock_set_id)
            ? 'This code has already been used — to carry on with that mock, press Continue above.'
            : 'This code has already been used to start a mock. Ask your teacher for a new one if you need to retake it.'
        )
        return
      }

      // Bug fix 2026-09-26: look up the Full Mock set BEFORE marking the
      // code used, not after. This used to run the other way around — if
      // the set had been deleted/deactivated, or this query just hit a
      // network blip, the code was already permanently burned with
      // nothing to show for it (used_at set, but checkedInSet never got
      // populated), and the only fix was a teacher issuing a brand new
      // code. Validating everything first means a failure here costs the
      // student nothing — they can just try again with the same code.
      const { data: setRow, error: setLookupError } = await supabase
        .from('full_mock_sets')
        .select('*')
        .eq('id', row.full_mock_set_id)
        .single()

      if (setLookupError) throw setLookupError

      if (!setRow) {
        setError('This code points to a mock that no longer exists — ask your teacher for a new one.')
        return
      }

      // Only these two columns (2026-10-06): for students the server now
      // forces used_at := now() (the value sent here is ignored) and
      // rejects a change to any other column.
      const { data: updatedRow, error: updateError } = await supabase
        .from('mock_access_codes')
        .update({ used_at: new Date().toISOString(), entered_full_name: trimmedName })
        .eq('id', row.id)
        .select('*')
        .maybeSingle()

      if (updateError) throw updateError

      // The update policy's "using" clause re-checks used_at is null and
      // revoked = false against the row as it is right now, not as it
      // was in the lookup above — so a code someone else raced to use
      // (or a teacher just revoked) in that gap comes back with no rows
      // updated instead of an error. Treat that the same as "no longer
      // usable" rather than assuming success.
      if (!updatedRow) {
        setError('This code was just used or cancelled — ask your teacher for a new one.')
        return
      }

      setCheckedInSet(setRow)
    } catch (err) {
      console.error('Mock check-in failed:', err)
      setError(err?.message || 'Something went wrong — please try again.')
    } finally {
      setChecking(false)
    }
  }

  if (checkedInSet) {
    return (
      <FullMockRunner selfId={selfId} restrictedSet={checkedInSet} onExitRestricted={resetForNextCode} />
    )
  }

  const STAGE_LABELS = { listening: 'Listening', reading: 'Reading', writing: 'Writing' }

  if (booking === null) return <p className="py-10 text-center text-sm text-mist">Loading…</p>

  const INPUT = 'focus-ring h-12 rounded-[14px] border border-line bg-panel-2 px-4 text-[15px] font-semibold text-paper placeholder:text-mist'
  const CARD = 'rounded-[20px] border border-line bg-panel p-5'
  const urgent = unfinished.length > 0 || myUnusedCodes.length > 0

  const left = unfinished.filter((u) => u.set.id !== runningSet)
  const unfinishedCard = left.length > 0 && (
          <section className={CARD}>
            <h3 className="font-brand text-[18px] font-semibold text-paper">Unfinished mock{left.length === 1 ? '' : 's'}</h3>
            {continueError && <p className="mt-2 text-sm font-semibold text-coral">{continueError}</p>}
            <div className="mt-3 flex flex-col gap-2.5">
              {left.map(({ attempt, set }) => (
                <div key={attempt.id} className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] bg-panel-2 px-4 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-[15px] font-extrabold text-paper">{set.title}</p>
                    <p className="text-[13px] font-semibold text-mist">
                      {attempt.paused_at ? 'Stopped by your teacher. ' : ''}Next: {STAGE_LABELS[attempt.stage] || attempt.stage}
                    </p>
                  </div>
                  <button type="button" onClick={() => continueSitting(set)} className="focus-ring h-11 shrink-0 rounded-[14px] bg-saffron px-5 text-sm font-extrabold text-[#17213a] hover:brightness-105">
                    Continue
                  </button>
                </div>
              ))}
            </div>
          </section>
        )

  const codeCard = (
        <section className={CARD}>
          <h3 className="font-brand text-[18px] font-semibold text-paper">I have a code</h3>
          <p className="mt-1 text-sm font-semibold text-mist">Type your full name and the code from your teacher. The exam takes about 3 hours without breaks.</p>
          <form onSubmit={handleSubmit} className="mt-4 flex flex-col gap-3">
            <label className="flex flex-col gap-1.5 text-[13px] font-extrabold text-paper-dim">
              Full name
              <input type="text" value={fullName} onChange={(e) => setFullName(e.target.value)} className={INPUT} autoComplete="name" />
            </label>
            <label className="flex flex-col gap-1.5 text-[13px] font-extrabold text-paper-dim">
              Code
              <input type="text" id="mock-access-code" value={code} onChange={(e) => setCode(e.target.value)} placeholder="K3F-9QT" className={`${INPUT} tracking-widest`} autoComplete="off" />
            </label>
            {error && <p role="alert" className="text-sm font-semibold text-coral">{error}</p>}
            <button type="submit" disabled={checking} className="focus-ring h-12 rounded-[14px] bg-saffron px-5 text-sm font-extrabold text-[#17213a] hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-50">
              {checking ? 'Checking…' : 'Open my mock'}
            </button>
          </form>
        </section>
  )

  if (booking) {
    return (
      <div className="flex flex-col gap-5">
        {unfinishedCard}
        <MockBooking selfId={selfId} onStart={setCheckedInSet} onResults={onResults} />
        {myUnusedCodes.length > 0 && codeCard}
      </div>
    )
  }

  return (
    // A mock that is waiting (unfinished, or a code in hand) comes first;
    // otherwise the list of mocks does.
    <div className="grid w-full grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
      <div className={`flex flex-col gap-5 ${urgent ? 'order-first' : 'order-last'} lg:order-last`}>
        {unfinishedCard}
        {codeCard}
      </div>
        <div className="flex min-w-0 flex-col gap-5">
          <section className="rounded-[20px] border border-line bg-panel-2 p-5">
            <h2 className="font-brand text-[20px] font-semibold text-paper">Registration is closed now</h2>
            <p className="mt-1 text-sm font-semibold text-paper-dim">When it opens, you choose your mock, the exam time and the Speaking time here. Until then, ask for a mock below and your teacher will send you a code.</p>
          </section>
          <MockLibrary
            selfId={selfId}
            fullMockSets={fullMockSets}
            loading={availableLoading}
            statusForSet={statusForSet}
            unfinishedSetIds={unfinished.map((u) => u.set.id)}
            requestingSetId={requestingSetId}
            requestError={requestError}
            onRequest={requestAccess}
            onUseCode={(value) => {
              setCode(value)
              const input = document.getElementById('mock-access-code')
              input?.scrollIntoView({ behavior: 'smooth', block: 'center' })
              input?.focus({ preventScroll: true })
            }}
            onContinue={(setId) => continueSitting(unfinished.find((u) => u.set.id === setId)?.set)}
          />
        </div>
    </div>
  )
}
