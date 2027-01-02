import { useEffect, useMemo, useRef, useState } from 'react'
import { BOXES, TYPE_ORDER, kindName, loadBank } from '../../lib/practiceBank'
import { MAX_PAGES, pageName, plusDays, usedWriting, when } from '../../lib/todo'

/*
 * CHOOSE FROM THE PRACTICE BANK (2 Jan 2027, Jasur): a student's own to-do task is 1 to 5 pages of the bank.
 * The boxes and their groups come from practiceBank.js, so a new group in the bank shows up here by itself.
 * onAdd(ids, deadline) throws when the task could not be saved; the window then stays open with the choice kept.
 */
const TONE = { reading: 'text-reading', listening: 'text-listening', writing: 'text-writing', speaking: 'text-speaking', amber: 'text-amber', brass: 'text-brass' }
const groupsOf = (b) => b.sections.flatMap((s) => s.groups || []).filter((g) => g.match)
const passageOf = (i) => /^Passage (\d)/.exec(pageName(i).replace(/^Reading /, ''))?.[1]
// The second choice: Passage 1/2/3, or the question type.
const partOf = (i) => (i.kind === 'passage' ? `Passage ${passageOf(i)}` : i.kind.includes(':') ? kindName(i.kind) : null)
const rank = (x) => TYPE_ORDER.indexOf(x) + 1 || 99

export default function BankPicker({ today, onAdd, onClose }) {
  const ref = useRef(null)
  const listRef = useRef(null)
  const [bank, setBank] = useState(null)
  const [used, setUsed] = useState(new Set())
  const [err, setErr] = useState('')
  const [box, setBox] = useState('reading')
  const [group, setGroup] = useState('passage')
  const [part, setPart] = useState('')
  const [q, setQ] = useState('')
  const [fresh, setFresh] = useState(true)
  const [picked, setPicked] = useState([])
  // Tashkent time, like every deadline on the site. Late in the evening "22:00 today" is gone, so tomorrow is offered.
  const at = (d, t) => `${d}T${t}:00+05:00`
  const [day, setDay] = useState(() => (Date.parse(at(today, '21:30')) > Date.now() ? today : plusDays(today, 1)))
  const [time, setTime] = useState('22:00')
  const [saving, setSaving] = useState(false)

  const load = () => {
    setErr('')
    Promise.all([loadBank(), usedWriting()]).then(([b, u]) => { setBank(b); setUsed(new Set(u || [])) }, () => setErr('The Practice Bank could not load. Check your internet.'))
  }
  useEffect(() => {
    const d = ref.current
    if (!d.open) d.showModal()
    load()
    const was = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = was }
  }, [])
  useEffect(() => { listRef.current?.scrollTo?.({ top: 0 }) }, [box, group, part, q, fresh])

  const b = BOXES.find((x) => x.key === box)
  const groups = groupsOf(b)
  const inGroup = useMemo(() => {
    const g = groupsOf(BOXES.find((x) => x.key === box)).find((x) => x.key === group)
    return (bank?.items || []).filter((i) => i.box === box && g?.match(i.kind || ''))
  }, [bank, box, group])
  const parts = [...new Set(inGroup.map(partOf).filter(Boolean))].sort((x, y) => rank(x) - rank(y) || x.localeCompare(y))
  const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean)
  // A search looks through the whole box. Names are the ones shown here, so a hidden Writing topic can't be found.
  const shown = (words.length ? (bank?.items || []).filter((i) => i.box === box) : inGroup).filter((i) => {
    if (!words.length && part && partOf(i) !== part) return false
    if (fresh && (bank.results[i.id] || used.has(i.id)) && !picked.some((p) => p.id === i.id)) return false
    const name = pageName(i).toLowerCase()
    return words.every((w) => name.includes(w))
  })
  const openBox = (k) => { setBox(k); setGroup(groupsOf(BOXES.find((x) => x.key === k))[0].key); setPart(''); setQ('') }
  const toggle = (i) => {
    setErr('')
    setPicked((p) => (p.some((x) => x.id === i.id) ? p.filter((x) => x.id !== i.id) : p.length < MAX_PAGES ? [...p, i] : p))
  }
  const due = /^\d{4}-\d\d-\d\d$/.test(day) && /^\d\d:\d\d$/.test(time) ? at(day, time) : null
  const add = async () => {
    if (!picked.length || saving) return
    if (!due || Date.parse(due) <= Date.now()) { setErr('Choose a day and time that is still ahead.'); return }
    setSaving(true)
    setErr('')
    try {
      await onAdd(picked.map((i) => i.id), due)
    } catch (e) {
      setErr(e.message)
      setSaving(false)
    }
  }

  const chip = (on) => `focus-ring h-10 rounded-[12px] border px-3 text-[14px] font-bold ${on ? 'border-paper bg-paper text-panel' : 'border-line bg-panel hover:bg-panel-2'}`
  const full = picked.length >= MAX_PAGES
  const stars = picked.filter((i) => i.box === 'speaking' && i.kind !== 'shadowing').length > 0
  return (
    <dialog ref={ref} aria-labelledby="pick-h" onCancel={(e) => { e.preventDefault(); if (!saving) onClose() }} onClick={(e) => e.target === ref.current && !picked.length && onClose()}
      className="m-auto h-dvh max-h-none w-full max-w-none overflow-hidden border-line bg-panel text-paper backdrop:bg-black/60 sm:h-[min(780px,92dvh)] sm:max-w-[760px] sm:rounded-[28px] sm:border">
      <div className="flex h-full flex-col">
        <div className="flex items-start justify-between gap-3 px-4 pt-4 sm:px-6 sm:pt-5">
          <div>
            <h2 id="pick-h" className="font-brand text-[20px] font-semibold text-brass">Choose from the Practice Bank</h2>
            <p className="mt-0.5 text-[14px] text-paper-dim">Pick one thing, or up to {MAX_PAGES} for one task. It ticks itself when you finish.</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="focus-ring -mr-2 -mt-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[26px] leading-none text-mist hover:bg-panel-2 hover:text-paper">×</button>
        </div>

        <div className="mt-3 grid shrink-0 grid-cols-3 gap-1.5 px-4 sm:grid-cols-6 sm:px-6" role="group" aria-label="Skill">
          {BOXES.map((x) => <button key={x.key} type="button" aria-pressed={box === x.key} onClick={() => openBox(x.key)} className={`${chip(box === x.key)} px-1`}>{x.label}</button>)}
        </div>
        <div className="mt-2 flex shrink-0 flex-wrap gap-2 px-4 sm:px-6">
          {groups.length > 1 && (
            <select value={group} onChange={(e) => { setGroup(e.target.value); setPart(''); setQ('') }} aria-label="What to practise" className="focus-ring h-11 min-w-0 flex-1 rounded-[14px] border border-line bg-panel px-3 text-[15px] sm:flex-none">
              {groups.map((g) => <option key={g.key} value={g.key}>{g.label}</option>)}
            </select>
          )}
          {parts.length > 1 && (
            <select value={part} onChange={(e) => { setPart(e.target.value); setQ('') }} aria-label="Type" className="focus-ring h-11 min-w-0 flex-1 rounded-[14px] border border-line bg-panel px-3 text-[15px] sm:max-w-[230px] sm:flex-none">
              <option value="">All types</option>
              {parts.map((p) => <option key={p} value={p}>{p}</option>)}
            </select>
          )}
          <input value={q} onChange={(e) => setQ(e.target.value)} type="search" placeholder={`Search ${b.label}`} aria-label={`Search ${b.label}`} className="focus-ring h-11 min-w-0 flex-[1_1_180px] max-sm:basis-full rounded-[14px] border border-line bg-panel px-4 text-[15px]" />
        </div>
        <label className="mt-1 flex h-11 shrink-0 items-center gap-2 self-start px-4 text-[14px] font-semibold sm:px-6">
          <input type="checkbox" checked={fresh} onChange={(e) => setFresh(e.target.checked)} className="h-5 w-5 accent-[var(--color-brass)]" /> Only what I have not done yet
        </label>

        <div ref={listRef} className="min-h-0 flex-1 overflow-y-auto border-t border-line px-2 py-1 sm:px-4">
          {!bank ? (
            err ? <div className="p-3"><button type="button" onClick={load} className="focus-ring h-11 rounded-[14px] border border-line px-4 text-sm font-extrabold hover:bg-panel-2">Try again</button></div>
              : <p className="p-3 text-[15px] text-mist">Loading the Practice Bank…</p>
          ) : !shown.length ? (
            <p className="p-3 text-[15px] text-mist">{words.length ? 'Nothing found. Try another word.' : 'You have done everything here. Untick “Only what I have not done yet” to do one again.'}</p>
          ) : (
            <ul>
              {shown.map((i) => {
                const on = picked.some((p) => p.id === i.id)
                const r = bank.results[i.id]
                const shut = used.has(i.id)
                return (
                  <li key={i.id}>
                    <label className={`flex min-h-12 items-center gap-3 rounded-[12px] px-2 py-1.5 ${shut || (full && !on) ? 'opacity-55' : 'cursor-pointer hover:bg-panel-2'} ${on ? 'bg-panel-2' : ''}`}>
                      <input type="checkbox" checked={on} disabled={shut || (full && !on)} onChange={() => toggle(i)} className="h-5 w-5 shrink-0 accent-[var(--color-brass)]" />
                      <span className="min-w-0 flex-1 text-[15px] font-semibold leading-snug [overflow-wrap:anywhere]">{pageName(i)}</span>
                      {(r || shut) && <span className={`shrink-0 text-[13px] font-bold ${TONE[b.tone]}`}>{shut ? 'Handed in' : i.url?.startsWith('speaking:') ? `Done, band ${(Math.round((r.best_pct / 100) * 18) / 2).toFixed(1)}` : `Done, ${r.best_pct}%`}</span>}
                    </label>
                  </li>
                )
              })}
            </ul>
          )}
        </div>

        <div className="shrink-0 border-t border-line px-4 pb-[max(16px,env(safe-area-inset-bottom))] pt-3 sm:px-6">
          {picked.length > 0 && (
            <ul className="mb-3 flex gap-1.5 overflow-x-auto sm:max-h-[104px] sm:flex-wrap sm:overflow-y-auto" aria-label="Chosen">
              {picked.map((i) => (
                <li key={i.id} className="flex max-w-[250px] shrink-0 items-center rounded-[12px] bg-panel-2 pl-3 text-[13px] font-semibold sm:max-w-full">
                  <span className="truncate">{pageName(i)}</span>
                  <button type="button" onClick={() => toggle(i)} aria-label={`Remove ${pageName(i)}`} className="focus-ring flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[18px] leading-none text-mist hover:text-paper">×</button>
                </li>
              ))}
            </ul>
          )}
          {err && <p className="mb-2 text-[14px] font-semibold text-urgent" role="alert">{err}</p>}
          {full && <p className="mb-2 text-[13px] text-mist">That is {MAX_PAGES}, the most for one task.</p>}
          {stars && <p className="mb-2 text-[13px] text-mist">Speaking is finished when the AI has marked it. Each part costs one star.</p>}
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex w-full flex-wrap items-center gap-1.5" role="group" aria-label="Deadline">
              <span className="text-[14px] font-bold max-sm:w-full sm:mr-1">Finish before</span>
              {[[today, 'Today'], [plusDays(today, 1), 'Tomorrow']].map(([k, l]) => <button key={k} type="button" aria-pressed={day === k} onClick={() => { setDay(k); setErr('') }} className={`${chip(day === k)} h-11 max-sm:flex-[1_1_40%]`}>{l}</button>)}
              <input type="date" value={day} min={today} max={plusDays(today, 89)} onChange={(e) => { setDay(e.target.value); setErr('') }} aria-label="Day" className="focus-ring h-11 min-w-0 rounded-[14px] border border-line bg-panel px-3 text-[15px] max-sm:flex-[3_1_150px]" />
              <input type="time" value={time} onChange={(e) => { setTime(e.target.value); setErr('') }} aria-label="Time" className="focus-ring h-11 min-w-0 rounded-[14px] border border-line bg-panel px-3 text-[15px] max-sm:flex-[2_1_110px]" />
            </div>
            <p className="min-w-0 flex-1 text-[13px] text-mist max-sm:basis-full" role="status">{due ? `Deadline: ${when(due, today)}, Tashkent time.` : 'Choose a day and a time.'}</p>
            <button type="button" onClick={add} disabled={!picked.length || saving} className="focus-ring ml-auto h-11 rounded-[14px] bg-saffron px-6 text-[15px] font-extrabold text-onsaffron disabled:opacity-60 max-sm:w-full">
              {saving ? 'Adding…' : picked.length > 1 ? `Add ${picked.length} as one task` : 'Add task'}
            </button>
          </div>
        </div>
      </div>
    </dialog>
  )
}
