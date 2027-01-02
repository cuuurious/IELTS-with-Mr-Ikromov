import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../../lib/supabaseClient'
import { estimateBandFromPercent, formatBand, roundOverallBand } from '../../lib/ieltsBands'
import { STATUS, shortDayOf } from '../../lib/mockBooking'
import { Explanation } from '../MockExplanation'
import { cleanPrompt } from '../exam/questionGroups'

/*
 * One results page for the student (2 January 2027): every full mock is one
 * row with its bands, and opens to the answers, the essay and the Speaking
 * feedback. Only released results are shown; the rest say "waiting".
 */

const CARD = 'rounded-[20px] border border-line bg-panel p-5'
const SMALL = 'focus-ring inline-flex h-10 items-center rounded-[12px] border border-line bg-panel px-3.5 text-[13px] font-extrabold text-paper hover:border-brass'
const pct = (a) => (a.max_score ? Math.round((a.score / a.max_score) * 100) : 0)
const bandOf = (a) => (a ? Number(a.band ?? estimateBandFromPercent(pct(a))) : null)
const SKILLS = ['listening', 'reading', 'writing', 'speaking']
const NAME = { listening: 'Listening', reading: 'Reading', writing: 'Writing', speaking: 'Speaking' }
const INK = { listening: 'text-listening', reading: 'text-reading', writing: 'text-writing', speaking: 'text-speaking' }

/* Every full mock of this student with its released bands. `fresh` changes when the page should read them again. */
export function useMockRows({ selfId, attempts, writingReviews, slots, fresh }) {
  const [data, setData] = useState(null)

  useEffect(() => {
    if (!selfId) return
    let cancelled = false
    ;(async () => {
      const [full, sets, books] = await Promise.all([
        supabase
          .from('full_mock_attempts')
          .select('id, set_id, stage, sections, started_at, completed_at, listening_attempt_id, reading_attempt_id, writing_attempt_id')
          .eq('student_id', selfId),
        supabase.from('full_mock_sets').select('id, title'),
        supabase.from('mock_bookings').select('*').eq('student_id', selfId),
      ])
      const ids = [...new Set((books.data || []).map((b) => b.exam_time_id))]
      const times = ids.length ? await supabase.from('mock_exam_times').select('id, starts_at').in('id', ids) : { data: [] }
      if (cancelled) return
      setData({
        failed: Boolean(full.error),
        full: full.data || [],
        books: books.data || [],
        title: Object.fromEntries((sets.data || []).map((s) => [s.id, s.title])),
        time: Object.fromEntries((times.data || []).map((t) => [t.id, t.starts_at])),
      })
    })()
    return () => {
      cancelled = true
    }
  }, [selfId, fresh])

  const { rows, loose, looseWriting } = useMemo(() => {
    if (!data) return { rows: [], loose: [], looseWriting: [] }
    const at = Object.fromEntries(attempts.map((a) => [a.id, a]))
    const wr = Object.fromEntries(writingReviews.map((w) => [w.id, w]))
    const used = new Set()
    const list = data.full.map((f) => {
      const book = data.books.find((b) => b.full_attempt_id === f.id)
      const slot = book ? slots.find((s) => s.id === book.speaking_slot_id) : null
      ;[f.listening_attempt_id, f.reading_attempt_id, f.writing_attempt_id].forEach((id) => id && used.add(id))
      const review = wr[f.writing_attempt_id]
      const parts = f.sections?.length ? f.sections : ['listening', 'reading', 'writing']
      const bands = {
        listening: bandOf(at[f.listening_attempt_id]),
        reading: bandOf(at[f.reading_attempt_id]),
        writing: review?.released_at && review.examiner_band != null ? Number(review.examiner_band) : null,
        speaking: slot?.released_at && slot.examiner_band != null ? Number(slot.examiner_band) : null,
      }
      const shown = SKILLS.filter((k) => (k === 'speaking' ? book?.speaking_slot_id : parts.includes(k)))
      const all = SKILLS.every((k) => bands[k] != null)
      return {
        id: f.id, setId: f.set_id, done: f.stage === 'done', title: data.title[f.set_id] || 'Full mock', date: f.started_at, bands, shown, late: book?.late_minutes || 0,
        overall: all ? roundOverallBand(SKILLS.reduce((s, k) => s + bands[k], 0) / 4) : null,
        waiting: shown.filter((k) => bands[k] == null), listening: at[f.listening_attempt_id], reading: at[f.reading_attempt_id], review, slot,
      }
    })
    const lost = data.books
      .filter((b) => ['missed', 'rejected'].includes(b.status))
      .map((b) => ({ id: b.id, title: data.title[b.set_id] || 'Full mock', date: data.time[b.exam_time_id] || b.created_at, status: b.status }))
    return {
      rows: [...list.filter((r) => r.done), ...lost].sort((a, b) => new Date(b.date) - new Date(a.date)),
      loose: attempts.filter((a) => !used.has(a.id)),
      looseWriting: writingReviews.filter((w) => !used.has(w.id)),
    }
  }, [data, attempts, writingReviews, slots])

  const bandBySet = useMemo(() => {
    const best = {}
    rows.forEach((r) => {
      if (r.overall != null && !(best[r.setId] >= r.overall)) best[r.setId] = r.overall
    })
    return Object.fromEntries(Object.entries(best).map(([k, v]) => [k, formatBand(v)]))
  }, [rows])

  return { ready: Boolean(data), failed: data?.failed, rows, loose, looseWriting, bandBySet }
}

const GRID = 'grid grid-cols-5 items-center gap-x-1 gap-y-3 sm:grid-cols-[minmax(0,1fr)_repeat(4,76px)_84px_96px]'

export default function MockResults({ mocks, onReview, onEssay, onSpeaking, onRegister }) {
  const [open, setOpen] = useState(null)
  const { rows, loose, looseWriting } = mocks

  if (!mocks.ready) return <p className="py-6 text-center text-sm text-mist">Loading your mocks…</p>

  return (
    <>
      <section className={CARD}>
        <h2 className="mb-3 font-brand text-[18px] font-semibold text-paper">My mocks</h2>
        {mocks.failed ? (
          <p className="text-sm font-semibold text-coral">Could not load your mocks. Please refresh the page.</p>
        ) : rows.length === 0 ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] bg-panel-2 px-4 py-4">
            <p className="text-sm font-semibold text-paper-dim">You have not finished a full mock yet.</p>
            <button type="button" onClick={onRegister} className={SMALL}>Go to my mock</button>
          </div>
        ) : (
          <div>
            <div className={`${GRID} hidden pb-2.5 text-center text-sm font-semibold text-mist sm:grid`} aria-hidden="true">
              <span />
              {SKILLS.map((k) => <span key={k}>{NAME[k]}</span>)}
              <span>Overall</span>
              <span />
            </div>
            {rows.map((r) => (
              <article key={r.id} className="border-t border-line py-4">
                <div className={GRID}>
                  <div className="col-span-5 flex min-w-0 items-center gap-3.5 sm:col-span-1">
                    <span className="grid h-12 w-12 shrink-0 place-items-center rounded-[14px] bg-panel-2 font-brand text-[17px] font-semibold text-paper" aria-hidden="true">{r.title.match(/(\d+)\s*$/)?.[1] || 'M'}</span>
                    <div className="min-w-0 flex-1">
                      <h3 className="truncate text-[16px] font-extrabold text-paper">{r.title}</h3>
                      <p className="text-sm font-semibold text-mist">{shortDayOf(r.date)}{r.late > 0 && <span className="text-coral">, {r.late} min late</span>}</p>
                    </div>
                    {r.status && <span className={`rounded-xl px-2.5 py-1 text-xs font-extrabold ${STATUS[r.status].cls}`}>{STATUS[r.status].label}</span>}
                  </div>
                  {!r.status && (
                    <>
                      {SKILLS.map((k) => (
                        <p key={k} className="text-center">
                          <span className="block text-xs font-semibold text-mist sm:hidden">{NAME[k]}</span>
                          <span className={`text-[17px] font-extrabold ${r.bands[k] == null ? 'text-mist' : INK[k]}`}>{r.bands[k] == null ? '–' : formatBand(r.bands[k])}</span>
                        </p>
                      ))}
                      <p className="text-center">
                        <span className="block text-xs font-semibold text-mist sm:hidden">Overall</span>
                        <span className="font-brand text-[18px] font-semibold text-paper sm:text-[20px]">{r.overall == null ? '–' : formatBand(r.overall)}</span>
                      </p>
                      <div className="col-span-5 sm:col-span-1 sm:text-right">
                        {r.waiting.length < r.shown.length && (
                          <button type="button" aria-expanded={open === r.id} onClick={() => setOpen(open === r.id ? null : r.id)} className={`${SMALL} w-full justify-center sm:w-auto`}>
                            {open === r.id ? 'Close' : 'Answers'}
                          </button>
                        )}
                      </div>
                    </>
                  )}
                </div>
                {r.status === 'rejected' && <p className="mt-2 text-sm font-semibold text-coral">The money for this receipt did not arrive. If you did pay, write to your examiner.</p>}
                {!r.status && (
                  <>
                    {r.waiting.length > 0 && <p className="mt-2 text-sm font-semibold text-mist sm:pl-[62px]">{r.waiting.map((k) => NAME[k]).join(', ')}: waiting for your teacher.</p>}
                    {open === r.id && (
                      <div className="mt-4 flex flex-col gap-3 rounded-[18px] bg-panel-2 p-3">
                        {r.listening && <AttemptDetail a={r.listening} onReview={onReview} />}
                        {r.reading && <AttemptDetail a={r.reading} onReview={onReview} />}
                        {r.review?.released_at && <WritingDetail review={r.review} onEssay={onEssay} />}
                        {r.bands.speaking != null && (
                          <div className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] bg-panel p-4">
                            <p className="text-sm font-extrabold text-paper">Speaking, band {formatBand(r.bands.speaking)}</p>
                            <button type="button" onClick={onSpeaking} className={SMALL}>See the examiner’s comments</button>
                          </div>
                        )}
                      </div>
                    )}
                  </>
                )}
              </article>
            ))}
          </div>
        )}
      </section>

      {(loose.length > 0 || looseWriting.length > 0) && (
        <details className={CARD}>
          <summary className="focus-ring cursor-pointer font-brand text-[18px] font-semibold text-paper">Other results ({loose.length + looseWriting.length})</summary>
          <div className="mt-4 flex flex-col gap-3 rounded-[14px] bg-panel-2 p-3">
            {loose.map((a) => <AttemptDetail key={a.id} a={a} onReview={onReview} named />)}
            {looseWriting.map((w) => <WritingDetail key={w.id} review={w} onEssay={onEssay} named />)}
          </div>
        </details>
      )}
    </>
  )
}

function AttemptDetail({ a, onReview, named = false }) {
  const [bd, setBd] = useState(null)
  const [show, setShow] = useState(false)
  useEffect(() => {
    let cancelled = false
    supabase.rpc('get_mock_answer_breakdown', { p_attempt_id: a.id }).then(({ data, error }) => {
      if (!cancelled) setBd({ error: Boolean(error), rows: data || [] })
    })
    return () => {
      cancelled = true
    }
  }, [a.id])
  const mistakes = (bd?.rows || []).filter((r) => r.is_correct === false)
  return (
    <div className="rounded-[14px] bg-panel p-4">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <p className="text-sm font-extrabold text-paper">{NAME[a.module]}, band {formatBand(bandOf(a))}</p>
        <p className="text-[13px] font-semibold text-mist">{a.score} of {a.max_score} correct{named ? `, ${a.examTitle}, ${shortDayOf(a.submitted_at)}` : ''}</p>
      </div>
      <PartScores rows={bd?.rows} />
      {bd?.error && <p className="mt-2 text-[13px] font-semibold text-coral">Could not load your answers. Please close and open this again.</p>}
      <div className="mt-3 flex flex-wrap gap-2">
        {mistakes.length > 0 && (
          <button type="button" aria-expanded={show} onClick={() => setShow(!show)} className={SMALL}>
            {show ? 'Hide mistakes' : `See ${mistakes.length} mistake${mistakes.length === 1 ? '' : 's'}`}
          </button>
        )}
        <button type="button" onClick={() => onReview(a)} className={SMALL}>See it in the exam screen</button>
      </div>
      {show && (
        <ul className="mt-3 flex flex-col gap-2">
          {mistakes.map((r) => (
            <li key={r.question_id} className="rounded-xl bg-panel-2 px-3.5 py-3 text-sm">
              {r.section_title && <p className="mb-1 text-xs font-extrabold text-mist">{r.section_title}</p>}
              <p className="text-paper-dim">{cleanPrompt(r.prompt)}</p>
              <p className="mt-1.5 font-semibold">
                <span className="text-coral">You wrote: {r.student_answer || 'nothing'}</span>
                <span className="block text-sage">
                  Right answer: {r.correct_answer}
                  {r.accepted_answers?.length > 0 && <span className="text-mist"> (also {r.accepted_answers.join(', ')})</span>}
                </span>
              </p>
              <Explanation en={r.explanation_en} uz={r.explanation_uz} ru={r.explanation_ru} />
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function WritingDetail({ review, onEssay, named = false }) {
  return (
    <div className="flex flex-col gap-3 rounded-[14px] bg-panel p-4">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <p className="text-sm font-extrabold text-paper">Writing{review.released_at && review.examiner_band != null ? `, band ${formatBand(Number(review.examiner_band))}` : ''}</p>
        {named && <p className="text-[13px] font-semibold text-mist">{review.examTitle}</p>}
      </div>
      {review.released_at ? (
        <>
          <CriteriaChips
            items={[
              ['Task response', review.ta_band],
              ['Coherence & cohesion', review.cc_band],
              ['Lexical resource', review.lr_band],
              ['Grammar & accuracy', review.gra_band],
            ]}
          />
          {review.examiner_feedback && <p className="whitespace-pre-wrap rounded-[14px] bg-panel-2 px-4 py-3 text-sm leading-6 text-paper">{review.examiner_feedback}</p>}
          <button type="button" onClick={() => onEssay(review.id)} className={`${SMALL} self-start`}>See your essay with comments</button>
        </>
      ) : (
        <p className="text-sm font-semibold text-paper-dim">Marked. Your teacher will release your result soon.</p>
      )}
    </div>
  )
}

// Criteria marks an examiner gave: shown only when at least one mark exists.
export function CriteriaChips({ items }) {
  const shown = items.filter(([, v]) => v != null && v !== '')
  if (shown.length === 0) return null
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      {shown.map(([label, value]) => (
        <div key={label} className="rounded-[14px] bg-panel-2 px-3 py-2.5 text-center">
          <p className="font-brand text-[20px] font-semibold leading-none text-paper">{formatBand(Number(value))}</p>
          <p className="mt-1.5 text-xs font-extrabold leading-tight text-paper-dim">{label}</p>
        </div>
      ))}
    </div>
  )
}

// Score of each part (Listening Parts 1 to 4, Reading passages).
function PartScores({ rows }) {
  const parts = []
  ;(rows || []).forEach((r) => {
    const title = r.section_title || 'Questions'
    let p = parts.find((x) => x.title === title)
    if (!p) parts.push((p = { title, right: 0, total: 0 }))
    p.total += 1
    if (r.is_correct) p.right += 1
  })
  if (parts.length < 2) return null
  return (
    <div className="mt-2 flex flex-wrap gap-1.5">
      {parts.map((p) => (
        <span key={p.title} className="rounded-lg bg-panel-2 px-2.5 py-1 text-xs font-extrabold text-paper-dim">
          {p.title} <span className="text-paper">{p.right}/{p.total}</span>
        </span>
      ))}
    </div>
  )
}
