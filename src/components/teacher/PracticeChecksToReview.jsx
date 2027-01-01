import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../../lib/supabaseClient'

/*
 * PRACTICE BANK CHECKS TO LOOK AT (2027-01-01, Jasur: students use AI). An AI check of a Writing or Speaking task
 * from the Practice Bank that looked wrong (paste tries, text that was not typed, leaving the page, the AI marker's
 * note) is held: it gives no ranking points until the teacher counts it (migration 204). Shown only when there are any.
 */
const FLAG = {
  paste_tries: 'Tried to paste',
  text_jumps: 'Text not typed',
  left_page: 'Left the page',
  restarted: 'Started again',
  repeat: 'Same test again',
  ai_writing: 'Looks like AI',
  ai_speaking: 'Sounds read out',
}
const what = (r) => (r.kind === 'speaking' ? `Speaking Part ${r.part || 1}` : r.kind === 'task1' ? 'Writing Task 1' : 'Writing Task 2')

function howLine(r) {
  const p = r.process || {}
  const bits = []
  if (p.secs != null) bits.push(`page open ${Math.round(p.secs / 60)} min`)
  if (p.tries != null) bits.push(p.tries ? `tried to paste ${p.tries}×` : 'no paste tries')
  if (p.jumps) bits.push(`${p.jumps} piece${p.jumps === 1 ? '' : 's'} of text appeared at once`)
  if (p.starts > 1) bits.push(`started ${p.starts} times`)
  if (p.leaves != null) bits.push(p.leaves ? `left the page ${p.leaves}× (${Math.round(p.away || 0)} s away)` : 'never left the page')
  return bits.join(' · ')
}

export default function PracticeChecksToReview() {
  const [rows, setRows] = useState([])
  const [open, setOpen] = useState(null)
  const [msg, setMsg] = useState('')
  const load = useCallback(async () => {
    const { data, error } = await supabase
      .from('practice_ai_checks')
      .select('id, student_id, kind, part, band, done_at, flags, process, ai_note, answer')
      .eq('review', 'held')
      .order('done_at', { ascending: false })
      .limit(50)
    if (error || !data?.length) return setRows([])
    const ids = [...new Set(data.map((r) => r.student_id))]
    const { data: people } = await supabase.from('profiles').select('id, full_name').in('id', ids)
    const name = Object.fromEntries((people || []).map((p) => [p.id, p.full_name]))
    setRows(data.map((r) => ({ ...r, name: name[r.student_id] || 'Student' })))
  }, [])
  useEffect(() => {
    load()
  }, [load])

  const decide = async (r, count) => {
    const { error } = await supabase.rpc('practice_ai_review', { p_id: r.id, p_count: count })
    setMsg(error ? `Could not save: ${error.message}` : '')
    load()
  }
  if (!rows.length) return null

  return (
    <section className="rounded-[20px] border border-line bg-panel p-6 lg:col-span-12">
      <h2 className="font-brand text-[18px] font-semibold text-brass">Practice Bank work to look at</h2>
      <p className="mt-1 text-sm font-semibold text-paper-dim">These AI checks looked wrong, so their points wait for you. Count it when the work is the student’s own.</p>
      {msg && <p className="mt-2 text-sm font-bold text-coral">{msg}</p>}
      <ul className="mt-3 flex flex-col gap-2">
        {rows.map((r) => (
          <li key={r.id} className="rounded-[16px] border border-line p-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="min-w-[220px] flex-1">
                <p className="text-[15px] font-extrabold text-paper">
                  {r.name} <span className="font-bold text-paper-dim">· {what(r)} · Band {r.band == null ? '–' : Number(r.band).toFixed(1)}</span>
                </p>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {(r.flags || []).map((f) => (
                    <span key={f} className="rounded-[10px] bg-vocab-tint px-2 py-0.5 text-xs font-extrabold text-vocab">{FLAG[f] || f}</span>
                  ))}
                </div>
                {howLine(r) && <p className="mt-1 text-[13px] font-semibold text-paper-dim">{howLine(r)}</p>}
                {r.ai_note?.suspicious && <p className="mt-1 text-[13px] font-semibold text-paper-dim">AI marker ({r.ai_note.confidence}): {r.ai_note.signs}</p>}
              </div>
              <button type="button" onClick={() => setOpen(open === r.id ? null : r.id)} aria-expanded={open === r.id} className="focus-ring h-10 rounded-[12px] bg-panel-2 px-3 text-[13px] font-extrabold text-paper">
                {open === r.id ? 'Hide' : r.kind === 'speaking' ? 'Read what was said' : 'Read the essay'}
              </button>
              <button type="button" onClick={() => decide(r, true)} className="focus-ring h-10 rounded-[12px] bg-brass px-3 text-[13px] font-extrabold text-onbrass">Count it</button>
              <button type="button" onClick={() => decide(r, false)} className="focus-ring h-10 rounded-[12px] bg-panel-2 px-3 text-[13px] font-extrabold text-coral">Don’t count</button>
            </div>
            {open === r.id && <p className="mt-3 whitespace-pre-wrap rounded-[14px] bg-panel-2 p-3 text-[14px] leading-relaxed text-paper">{r.answer || 'Not saved.'}</p>}
          </li>
        ))}
      </ul>
    </section>
  )
}
