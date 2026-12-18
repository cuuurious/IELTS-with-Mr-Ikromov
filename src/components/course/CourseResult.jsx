import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabaseClient'
import WritingFeedback from '../homework/WritingFeedback'
import TeacherBand from '../homework/TeacherBand'
import SpeakingFeedback from '../speaking/SpeakingFeedback'
import { RESULT_LABEL, courseSpeaking, isAiPart, markResult, resultText } from '../../lib/pcourse'

/** The 40 answers of a Reading or Listening, right and wrong. */
export function AnswerGrid({ results }) {
  return (
    <ol className="grid grid-cols-2 gap-1.5 sm:grid-cols-4 lg:grid-cols-5">
      {Array.from({ length: 40 }, (_, i) => String(i + 1)).map((q) => {
        const a = results?.answers?.[q]
        const right = results?.marks?.[q]
        return (
          <li key={q} className={`truncate rounded-[10px] px-2 py-1 text-xs font-bold ${right ? 'bg-reading-tint text-reading' : 'bg-urgent-tint text-coral'}`}>
            {q}. {right ? '✓' : '✗'} {(Array.isArray(a) ? a.join(' + ') : a) || '(empty)'}
          </li>
        )
      })}
    </ol>
  )
}

/*
 * One handed-in part of a Practice course lesson (2026-12-18): the score and answers for Reading / Listening,
 * the essay with AI feedback for Writing, the recordings with AI feedback for Speaking. The teacher can also
 * give their own band and comment, and ask the AI again.
 */
export default function CourseResult({ id, step, teacher = false, onChanged }) {
  const [row, setRow] = useState(null)
  const [set, setSet] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [tick, setTick] = useState(0)

  useEffect(() => {
    let cancelled = false
    supabase
      .from('pcourse_results')
      .select('id, part, attempt_no, score, max_score, band, results, submitted_at')
      .eq('id', id)
      .maybeSingle()
      .then(({ data, error: e }) => {
        if (cancelled) return
        if (e || !data) setError('This result could not be loaded. Check your connection.')
        else {
          setError('')
          setRow(data)
        }
      })
    return () => {
      cancelled = true
    }
  }, [id, tick])

  const part = row?.part || ''
  const ai = row?.results?.ai
  // The AI needs about a minute: look again every few seconds while it works.
  useEffect(() => {
    if (!row || !isAiPart(part) || (ai && ai.status !== 'processing') || tick > 40) return undefined
    const t = setTimeout(() => setTick((n) => n + 1), 6000)
    return () => clearTimeout(t)
  }, [row, part, ai, tick])

  useEffect(() => {
    if (!part.startsWith('speaking')) return
    courseSpeaking(step, Number(part.slice(-1)))
      .load()
      .then(setSet, () => {})
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [part, step.step_id])

  if (error) return <p className="text-sm font-bold text-coral">{error}</p>
  if (!row) return <p className="text-sm font-semibold text-mist">Loading…</p>

  const mark = async () => {
    setBusy(true)
    const out = await markResult(row.id, part.startsWith('writing') ? 'writing' : 'speaking')
    setRow((r) => ({ ...r, band: r.results?.teacher?.band ?? out.overall_band ?? r.band, results: { ...r.results, ai: out } }))
    setBusy(false)
    onChanged?.()
  }
  const waitingLong = isAiPart(part) && (!ai || ai.status === 'processing') && Date.now() - Date.parse(ai?.started_at || row.submitted_at) > 180000
  const info = row.results?.info || {}

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm font-extrabold text-paper">
        {RESULT_LABEL[part]} · {resultText(row)}
        <span className="font-bold text-paper-dim">
          {row.attempt_no > 1 ? ` · try ${row.attempt_no}` : ' · first try'} · {new Date(row.submitted_at).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
          {info.minutes != null ? ` · ${info.minutes} min` : ''}
          {info.practice ? ' · practice mode (could pause)' : ''}
          {info.late ? ' · finished after the time ended' : ''}
        </span>
      </p>

      {!isAiPart(part) && (
        <AnswerGrid results={row.results} />
      )}

      {isAiPart(part) && (
        <>
          {teacher && <TeacherBand attemptId={row.id} table="pcourse_results" results={row.results} aiBand={ai?.overall_band} onSaved={(next) => { setRow((r) => ({ ...r, results: next, band: next.teacher?.band ?? next.ai?.overall_band ?? null })); onChanged?.() }} />}
          {!ai && !waitingLong && <p className="rounded-[14px] bg-panel-2 px-4 py-3 text-sm font-bold text-paper">Your answer is being checked. This takes about a minute.</p>}
          {(ai?.status === 'error' || waitingLong || (teacher && ai?.status === 'done')) && (
            <button type="button" onClick={mark} disabled={busy} className="focus-ring h-10 self-start rounded-[12px] bg-brass px-4 text-sm font-extrabold text-onbrass disabled:opacity-50">
              {busy ? 'Checking… (about a minute)' : ai?.status === 'done' ? 'Check again with AI' : 'Check it now'}
            </button>
          )}
          {part.startsWith('writing') && ai?.status && <WritingFeedback results={row.results} teacher={teacher} />}
          {part.startsWith('writing') && ai?.status !== 'done' && (
            <p className="whitespace-pre-wrap rounded-[16px] bg-panel-2 p-4 text-[14px] leading-relaxed text-paper">{row.results?.texts?.[0]?.text}</p>
          )}
          {part.startsWith('speaking') && <SpeakingFeedback set={set} results={row.results} teacher={teacher} />}
        </>
      )}
    </div>
  )
}
