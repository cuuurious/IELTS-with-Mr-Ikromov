import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../../lib/supabaseClient'
import BackButton from '../BackButton'

/*
 * "Accept answers" for the Foundation Writing challenge (migration_189, 30 Dec 2026).
 * The class Writing challenge accepts only the sample sentences (plus small spelling slips).
 * Here the teacher sees the wrong answers students typed most often, question by question, and ticks
 * the ones that are really fine. A ticked answer counts as right from then on; earlier tries keep their marks.
 */
export default function AcceptAnswers({ onBack }) {
  const [lesson, setLesson] = useState(1)
  const [rows, setRows] = useState(null)
  const [err, setErr] = useState('')
  const [done, setDone] = useState({}) // "item|answer" -> true when accepted on this screen
  const [busy, setBusy] = useState('')

  const load = useCallback(() => {
    setRows(null)
    setErr('')
    supabase.rpc('fcourse_common_wrong', { p_lesson: lesson, p_kind: 'class', p_part: 'write' }).then(({ data, error }) => {
      if (error) setErr(error.message)
      setRows(data || [])
    })
  }, [lesson])
  useEffect(() => {
    load()
  }, [load])

  const toggle = async (r) => {
    const id = `${r.item}|${r.answer}`
    setBusy(id)
    const on = !done[id]
    const { error } = await supabase.rpc('fcourse_accept_answer', { p_lesson: lesson, p_kind: 'class', p_part: 'write', p_item: r.item, p_answer: r.answer, p_on: on })
    setBusy('')
    if (error) return setErr(error.message)
    setDone((d) => ({ ...d, [id]: on }))
  }

  const byItem = (rows || []).reduce((m, r) => {
    ;(m[r.item] ||= { keys: r.keys, list: [] }).list.push(r)
    return m
  }, {})
  const items = Object.keys(byItem).sort((a, b) => Number(a) - Number(b))

  return (
    <div className="flex flex-col gap-4 pb-16">
      <div>
        <BackButton onClick={onBack}>All groups</BackButton>
      </div>
      <section className="registan-band rounded-[28px] px-5 py-5 text-white sm:px-7">
        <h2 className="font-brand text-[24px] font-semibold">Accept answers · Writing challenge</h2>
        <p className="mt-1 max-w-2xl text-[15px] text-white/85">
          The wrong answers students typed most often, for each sentence. Tick the ones that are really correct: they count as right from now on, for every student. Small spelling slips are already accepted by the site.
        </p>
      </section>
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[13px] font-extrabold text-mist">Lesson</span>
        {Array.from({ length: 36 }, (_, i) => i + 1).map((n) => (
          <button key={n} type="button" onClick={() => setLesson(n)} className={`focus-ring h-9 w-10 rounded-[12px] text-[13.5px] font-extrabold ${lesson === n ? 'bg-paper text-panel' : 'border border-line bg-panel hover:bg-panel-2'}`}>
            {n}
          </button>
        ))}
      </div>
      {err && <p className="rounded-[14px] bg-urgent-tint px-4 py-3 text-sm font-bold text-coral">{err}</p>}
      {!rows && !err && <p className="text-sm font-semibold text-mist">Loading…</p>}
      {rows && !items.length && !err && <p className="rounded-[20px] border border-line bg-panel p-5 text-sm font-semibold text-mist">No wrong answers in lesson {lesson} in the last 90 days.</p>}
      {items.map((it) => (
        <section key={it} className="rounded-[20px] border border-line bg-panel p-4 sm:p-5">
          <p className="text-[13px] font-extrabold uppercase tracking-wide text-mist">Sentence {Number(it) + 1}</p>
          <p className="mt-1 text-[14px] font-semibold">
            <span className="text-mist">Accepted now: </span>
            {(byItem[it].keys || []).map((k, i) => (
              <span key={i} className="mr-2 inline-block rounded-[10px] bg-sage/15 px-2 py-0.5 font-bold text-sage">{k}</span>
            ))}
          </p>
          <ul className="mt-3 grid gap-2">
            {byItem[it].list.slice(0, 12).map((r) => {
              const id = `${r.item}|${r.answer}`
              return (
                <li key={id} className="flex flex-wrap items-center gap-3 rounded-[14px] border border-line px-3 py-2">
                  <span className="min-w-0 flex-1 text-[15px] font-semibold">{r.answer}</span>
                  <span className="text-[12.5px] font-bold text-mist">
                    {r.students} {r.students === 1 ? 'student' : 'students'} · {r.tries} {r.tries === 1 ? 'try' : 'tries'}
                  </span>
                  <button type="button" disabled={busy === id} onClick={() => toggle(r)} className={`focus-ring h-10 rounded-[12px] px-4 text-sm font-extrabold disabled:opacity-60 ${done[id] ? 'bg-sage text-white' : 'bg-brass text-onbrass'}`}>
                    {done[id] ? 'Accepted · undo' : 'Accept'}
                  </button>
                </li>
              )
            })}
          </ul>
        </section>
      ))}
    </div>
  )
}
