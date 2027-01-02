import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabaseClient'
import { formatBand } from '../lib/ieltsBands'
import { SkillIcon } from './SkillArt'
import { withCoinName } from '../lib/coinName'

/*
 * MOCK LIBRARY (2026-10-06) — replaces the plain "Available mocks" list
 * in Take a Test. Idea from multilevelrecord.com's mock library (each
 * mock is a card that tells you what's inside before you start, with
 * "done before" filters); built our own way on our own data.
 *
 * Access rules are unchanged: a mock still needs a teacher-issued code
 * (Jasur, 2026-09-26). Each card shows what is inside the mock (the
 * Reading passage titles, the Listening parts, the start of both Writing
 * tasks), whether this student has already sat it and their released
 * bands, and the same request / use-code / continue actions as before.
 *
 * Kept in the same plain white "candidate check-in" style as the rest
 * of Take a Test, so the whole flow still feels like the real exam.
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
  const [filter, setFilter] = useState('all')
  const [query, setQuery] = useState('')

  const setIdsKey = fullMockSets.map((s) => s.id).join(',')

  useEffect(() => {
    if (!fullMockSets.length) {
      setDetails({ sections: [], writing: [], attempts: [], objective: [], writingResults: [] })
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
        sections: [],
        writing: [],
        attempts,
        objective: objectiveRes.data || [],
        writingResults: writingResultsRes.data || [],
      })
    }
    load().catch(() => {
      if (!cancelled) setDetails({ sections: [], writing: [], attempts: [], objective: [], writingResults: [] })
    })
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [setIdsKey, selfId])

  const cards = useMemo(() => {
    if (!details) return []
    const sectionsByExam = {}
    for (const s of details.sections) (sectionsByExam[s.exam_id] ||= []).push(s)
    Object.values(sectionsByExam).forEach((list) => list.sort((a, b) => a.order_index - b.order_index))
    const writingById = Object.fromEntries(details.writing.map((w) => [w.id, w]))
    const objectiveById = Object.fromEntries(details.objective.map((o) => [o.id, o]))
    const writingResultById = Object.fromEntries(details.writingResults.map((w) => [w.id, w]))

    return fullMockSets.map((set) => {
      const listening = sectionsByExam[set.listening_exam_id] || []
      const reading = sectionsByExam[set.reading_exam_id] || []
      const writing = writingById[set.writing_exam_id] || null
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
      const searchText = String(set.title || '').toLowerCase()
      return { set, listening, reading, writing, finished, bands, inProgress: unfinishedSetIds.includes(set.id), searchText }
    })
  }, [details, fullMockSets, unfinishedSetIds])

  const visible = cards.filter((c) => {
    if (filter === 'todo' && c.finished) return false
    if (filter === 'done' && !c.finished) return false
    const q = query.trim().toLowerCase()
    return !q || c.searchText.includes(q)
  })

  const doneCount = cards.filter((c) => c.finished).length

  return (
    <div className="rounded-2xl border border-line bg-panel p-6 text-paper shadow-sm sm:p-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h3 className="font-brand text-[18px] font-semibold">All mocks</h3>
          <p className="mt-1 text-sm text-mist">
            {fullMockSets.length} {fullMockSets.length === 1 ? 'mock' : 'mocks'} · you’ve taken {doneCount}
          </p>
        </div>
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search by name"
          aria-label="Search mocks"
          className="h-10 w-full rounded-[12px] border border-line bg-panel-2 px-3.5 text-sm placeholder:text-mist focus-ring sm:w-64"
        />
      </div>

      <div role="group" aria-label="Filter mocks" className="mt-4 inline-flex rounded-lg border border-line p-1">
        {[
          ['all', 'All'],
          ['todo', 'Not taken yet'],
          ['done', 'Done before'],
        ].map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setFilter(key)}
            aria-pressed={filter === key}
            className={`h-8 rounded-md px-3 text-sm transition-colors ${
              filter === key ? 'bg-brass font-medium text-onbrass' : 'text-paper-dim hover:text-paper'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {coins && coins.price > 0 && (
        <p className="mt-3 inline-flex flex-wrap items-center gap-2 rounded-lg bg-saffron/20 px-3 py-2 text-sm text-paper">
          <span className="font-semibold">A request costs {coins.price} IkroCoins</span>
          <span>· you have {coins.balance}. IkroCoins come back if it isn't approved.</span>
        </p>
      )}

      {requestError && <p className="mt-3 text-sm text-coral">{withCoinName(requestError)}</p>}

      {loading || !details ? (
        <p className="mt-5 text-sm text-mist">Loading mocks…</p>
      ) : fullMockSets.length === 0 ? (
        <p className="mt-5 text-sm text-mist">No mocks are open yet.</p>
      ) : visible.length === 0 ? (
        <p className="mt-5 text-sm text-mist">No mocks match that.</p>
      ) : (
        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
          {visible.map(({ set, finished, bands, inProgress }) => {
            const status = statusForSet(set.id)
            return (
              <article key={set.id} className="flex flex-col gap-4 rounded-xl border border-line p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h4 className="text-[17px] font-semibold leading-snug">{set.title}</h4>
                    <p className="mt-0.5 text-xs text-mist">
                      Added {new Date(set.created_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
                    </p>
                  </div>
                  {inProgress ? (
                    <span className="shrink-0 rounded-md bg-saffron/20 px-2 py-1 text-xs font-semibold text-paper">In progress</span>
                  ) : finished ? (
                    <span className="shrink-0 rounded-md bg-brass px-2 py-1 text-xs font-semibold text-onbrass">Done before</span>
                  ) : (
                    <span className="shrink-0 rounded-md bg-panel-2 px-2 py-1 text-xs font-semibold text-paper-dim">New for you</span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-paper-dim">
                  {set.listening_exam_id && <span className="inline-flex items-center gap-1.5"><SkillIcon skill="listening" className="h-4 w-4" />Listening</span>}
                  {set.reading_exam_id && <span className="inline-flex items-center gap-1.5"><SkillIcon skill="reading" className="h-4 w-4" />Reading</span>}
                  {set.writing_exam_id && <span className="inline-flex items-center gap-1.5"><SkillIcon skill="writing" className="h-4 w-4" />Writing</span>}
                </div>

                {finished && (
                  <div className="rounded-lg bg-panel-2 px-3.5 py-2.5 text-sm">
                    <p className="text-mist">
                      You took it on{' '}
                      {new Date(finished.completed_at || finished.started_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}
                    </p>
                    {bands && Object.values(bands).some((b) => b != null) ? (
                      <div className="mt-1.5 flex flex-wrap gap-2">
                        {[
                          ['listening', 'L'],
                          ['reading', 'R'],
                          ['writing', 'W'],
                        ].map(([k, short]) =>
                          bands[k] != null ? (
                            <span key={k} className="rounded-md bg-panel px-2 py-0.5 font-semibold ring-1 ring-line">
                              {short} {formatBand(bands[k])}
                            </span>
                          ) : null
                        )}
                      </div>
                    ) : (
                      <p className="mt-0.5 font-medium text-paper-dim">Results not released yet</p>
                    )}
                  </div>
                )}

                <div className="mt-auto flex flex-wrap items-center gap-2 pt-1">
                  {inProgress ? (
                    <button
                      type="button"
                      onClick={() => onContinue(set.id)}
                      className="focus-ring h-10 rounded-[12px] bg-brass px-4 text-[13px] font-extrabold text-onbrass hover:brightness-110"
                    >
                      Continue →
                    </button>
                  ) : status.kind === 'has-code' ? (
                    <>
                      <span className="font-mono text-sm font-semibold tracking-wide">{status.code.code}</span>
                      <button
                        type="button"
                        onClick={() => onUseCode(status.code.code)}
                        className="focus-ring h-10 rounded-[12px] bg-brass px-4 text-[13px] font-extrabold text-onbrass hover:brightness-110"
                      >
                        Use this code
                      </button>
                    </>
                  ) : status.kind === 'pending' ? (
                    <span className="rounded-xl border border-line bg-saffron/20 px-3 py-1.5 text-xs font-semibold text-paper">
                      Asked. Waiting for your teacher
                    </span>
                  ) : (
                    <>
                      {status.kind === 'rejected' && <span className="text-xs text-mist">Not approved last time</span>}
                      <button
                        type="button"
                        onClick={() => onRequest(set.id)}
                        disabled={requestingSetId === set.id || (coins && coins.price > 0 && coins.balance < coins.price)}
                        title={coins && coins.price > 0 && coins.balance < coins.price ? `You need ${coins.price - coins.balance} more IkroCoins` : ''}
                        className="focus-ring h-10 rounded-[12px] border border-brass px-4 text-[13px] font-extrabold text-brass transition-colors hover:bg-brass hover:text-onbrass disabled:cursor-not-allowed disabled:opacity-50"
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
              </article>
            )
          })}
        </div>
      )}
    </div>
  )
}
