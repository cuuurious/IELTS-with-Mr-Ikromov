import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabaseClient'
import { formatBand } from '../lib/ieltsBands'
import { BOARD, MockTile } from './booking/MockShell'
import { shortDayOf } from '../lib/mockBooking'
import { withCoinName } from '../lib/coinName'

/*
 * MOCK LIBRARY: the board of mocks while registration is closed. A mock still
 * needs the teacher's code; here the student picks a number, sees whether they
 * have taken it (with their released bands) and asks for it, uses the code or
 * goes on. Only the mock's name is shown, never what is inside it.
 * (2026-10-06; a board of numbers instead of cards since 2 January 2027.)
 */

export default function MockLibrary({
  selfId,
  fullMockSets,
  loading,
  statusForSet,
  unfinishedSetIds = [],
  requestingSetId,
  requestError,
  onRequest,
  onUseCode,
  onContinue,
}) {
  const [details, setDetails] = useState(null)
  // Coins (2026-11-02): a request costs coins, held until approved.
  const [coins, setCoins] = useState(null) // { balance, price }
  useEffect(() => {
    let cancelled = false
    Promise.all([supabase.rpc('my_coins'), supabase.from('coin_settings').select('mock_slot_price').eq('id', 1).maybeSingle()]).then(([b, p]) => {
      if (cancelled || b.error || p.error || !p.data) return
      setCoins({ balance: b.data ?? 0, price: p.data.mock_slot_price ?? 0 })
    })
    return () => {
      cancelled = true
    }
  }, [requestingSetId])
  const [picked, setPicked] = useState(null)

  const setIdsKey = fullMockSets.map((s) => s.id).join(',')

  useEffect(() => {
    if (!fullMockSets.length) {
      setDetails({ attempts: [], objective: [], writingResults: [] })
      return
    }
    let cancelled = false
    const load = async () => {
      // Students only see the mock's NAME here — never which passages,
      // parts or Writing tasks are inside (Jasur, 2026-11-17).
      const [attemptsRes] = await Promise.all([
        supabase
          .from('full_mock_attempts')
          .select('id, set_id, stage, started_at, completed_at, listening_attempt_id, reading_attempt_id, writing_attempt_id')
          .eq('student_id', selfId)
          .order('started_at', { ascending: false }),
      ])
      const attempts = attemptsRes.data || []
      const objectiveAttemptIds = attempts.flatMap((a) => [a.listening_attempt_id, a.reading_attempt_id]).filter(Boolean)
      const writingAttemptIds = attempts.map((a) => a.writing_attempt_id).filter(Boolean)
      const [objectiveRes, writingResultsRes] = await Promise.all([
        objectiveAttemptIds.length
          ? supabase.from('mock_attempts').select('id, band, released_at').in('id', objectiveAttemptIds)
          : { data: [] },
        writingAttemptIds.length
          ? supabase.from('writing_mock_attempts').select('id, examiner_band, released_at').in('id', writingAttemptIds)
          : { data: [] },
      ])
      if (cancelled) return
      setDetails({
        attempts,
        objective: objectiveRes.data || [],
        writingResults: writingResultsRes.data || [],
      })
    }
    load().catch(() => {
      if (!cancelled) setDetails({ attempts: [], objective: [], writingResults: [] })
    })
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [setIdsKey, selfId])

  const cards = useMemo(() => {
    if (!details) return []
    const objectiveById = Object.fromEntries(details.objective.map((o) => [o.id, o]))
    const writingResultById = Object.fromEntries(details.writingResults.map((w) => [w.id, w]))

    const list = [...fullMockSets].sort((a, b) => String(a.title).localeCompare(String(b.title), 'en', { numeric: true }))
    return list.map((set) => {
      const mine = details.attempts.filter((a) => a.set_id === set.id)
      const finished = mine.find((a) => a.stage === 'done' || a.completed_at) || null
      const released = (id, map, key) => {
        const row = id ? map[id] : null
        return row?.released_at && row[key] != null ? Number(row[key]) : null
      }
      const bands = finished
        ? {
            listening: released(finished.listening_attempt_id, objectiveById, 'band'),
            reading: released(finished.reading_attempt_id, objectiveById, 'band'),
            writing: released(finished.writing_attempt_id, writingResultById, 'examiner_band'),
          }
        : null
      return { set, finished, bands, inProgress: unfinishedSetIds.includes(set.id) }
    })
  }, [details, fullMockSets, unfinishedSetIds])

  const open = cards.find((c) => c.set.id === picked) || null
  const SKILLS = [['listening', 'Listening'], ['reading', 'Reading'], ['writing', 'Writing']]
  const shownBands = open?.bands ? SKILLS.filter(([k]) => open.bands[k] != null) : []

  const panel = () => {
    const { set, finished, inProgress } = open
    const status = statusForSet(set.id)
    return (
      <div className="sticky top-3 z-10 mb-4 flex flex-wrap items-center justify-between gap-3 rounded-[20px] border border-line bg-panel p-4 shadow-sm sm:px-5">
        <div className="min-w-0">
          <p className="font-brand text-[18px] font-semibold text-paper">{set.title}</p>
          <p className="mt-0.5 text-sm font-semibold text-mist">
            {inProgress
              ? 'You started this one and did not finish it.'
              : finished
                ? `You took it on ${shortDayOf(finished.completed_at || finished.started_at)}. ${shownBands.length ? shownBands.map(([k, l]) => `${l} ${formatBand(open.bands[k])}`).join(', ') : 'Your results are not out yet'}.`
                : 'You have not taken this one yet.'}
          </p>
        </div>
          <div className="flex shrink-0 flex-wrap items-center gap-3">
            {inProgress ? (
              <button
                type="button"
                onClick={() => onContinue(set.id)}
                className="focus-ring h-12 rounded-[14px] bg-saffron px-5 text-sm font-extrabold text-[#17213a] hover:brightness-105"
              >
                Continue
              </button>
            ) : status.kind === 'has-code' ? (
              <>
                <span className="font-mono text-sm font-semibold tracking-wide">{status.code.code}</span>
                <button
                  type="button"
                  onClick={() => onUseCode(status.code.code)}
                  className="focus-ring h-12 rounded-[14px] bg-saffron px-5 text-sm font-extrabold text-[#17213a] hover:brightness-105"
                >
                  Use this code
                </button>
              </>
            ) : status.kind === 'pending' ? (
              <span className="rounded-xl border border-line bg-saffron/20 px-3 py-1.5 text-sm font-bold text-paper">
                Asked. Waiting for your teacher
              </span>
            ) : (
              <>
                {status.kind === 'rejected' && <span className="text-sm font-semibold text-mist">Not approved last time</span>}
                <button
                  type="button"
                  onClick={() => onRequest(set.id)}
                  disabled={requestingSetId === set.id || (coins && coins.price > 0 && coins.balance < coins.price)}
                  title={coins && coins.price > 0 && coins.balance < coins.price ? `You need ${coins.price - coins.balance} more IkroCoins` : ''}
                  className="focus-ring h-12 rounded-[14px] bg-saffron px-5 text-sm font-extrabold text-[#17213a] hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {requestingSetId === set.id
                    ? 'Sending…'
                    : status.kind === 'rejected'
                      ? 'Ask again'
                      : finished
                        ? 'Ask to take it again'
                        : 'Ask for this mock'}
                  {coins && coins.price > 0 && requestingSetId !== set.id ? ` · ${coins.price} IkroCoins` : ''}
                </button>
              </>
            )}
          </div>
      </div>
    )
  }

  return (
    <section>
      <h2 className="font-brand text-[22px] font-semibold leading-tight text-paper sm:text-[28px]">Which mock do you want?</h2>
      <p className="mb-5 mt-1.5 text-[15px] font-semibold text-mist">Registration is closed now. Choose a mock and your teacher will send you a code.</p>

      {coins && coins.price > 0 && (
        <p className="mb-4 rounded-[14px] bg-saffron/20 px-4 py-3 text-sm font-semibold text-paper">
          One request costs {coins.price} IkroCoins. You have {coins.balance}. They come back if your teacher says no.
        </p>
      )}
      {requestError && <p role="alert" className="mb-4 text-sm font-semibold text-coral">{withCoinName(requestError)}</p>}

      {loading || !details ? (
        <p className="text-sm text-mist">Loading mocks…</p>
      ) : cards.length === 0 ? (
        <p className="text-sm text-mist">No mocks are open yet.</p>
      ) : (
        <>
          {open && panel()}
          <div className={BOARD}>
            {cards.map(({ set, finished, inProgress }) => {
              const kind = statusForSet(set.id).kind
              return (
                <MockTile
                  key={set.id}
                  title={set.title}
                  on={picked === set.id}
                  done={Boolean(finished)}
                  under={inProgress ? 'Started' : kind === 'has-code' ? 'Code' : kind === 'pending' ? 'Asked' : finished ? 'Done' : 'New'}
                  onClick={() => setPicked(set.id)}
                />
              )
            })}
          </div>
        </>
      )}
    </section>
  )
}
