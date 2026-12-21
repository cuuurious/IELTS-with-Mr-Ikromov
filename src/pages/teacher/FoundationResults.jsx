import { useCallback, useEffect, useMemo, useState } from 'react'
import { supabase } from '../../lib/supabaseClient'
import {
  LABELS, PARTS_OF, announceDayOff, courseState, markAttempt, startCourse, stopCourse, fmtWhen, isBandPart, partLabel, setupGroup, suggestEnd,
  teach, teacherAttempts, teacherCourse, teacherDay, unlockRetake,
} from '../../lib/fcourse'

/*
 * FOUNDATION: teacher results, group setup, Teach, retake unlock (2026-12-20).
 * Design: boards "Teacher day" and "Teacher course" in the Foundation design artifact.
 * Tabs: Day (one lesson, 9+9 part columns), Course (36 boxes per student), Setup (schedule, end date, days off), Decks (teacher-only PowerPoint decks).
 * A retake unlock gives practice only: no new points.
 */
const SHORT = { listen: 'Listen', read: 'Read', lb_listen: 'LB listen', lb_read: 'LB read', translation: 'Transl.', script: 'Script', art: 'Ideas', lab: 'Lab', write: 'Write', speak: 'Speak' }
const DOW = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const cellText = (kind, part, c) => {
  if (!c) return ''
  const v = isBandPart(kind, part) ? (c.band != null ? Number(c.band).toFixed(1) : '') : c.pct != null ? `${Math.round(c.pct)}%` : ''
  return v
}
const tone = (c) => (!c ? 'bg-panel-2 text-mist' : c.passed ? 'bg-reading-tint text-reading' : 'bg-urgent-tint text-coral')

function Attempts({ row, lesson, kind, part, onClose }) {
  const [list, setList] = useState(null)
  const [msg, setMsg] = useState('')
  useEffect(() => { teacherAttempts(row.student_id, lesson, kind, part).then(setList, (e) => setMsg(e.message)) }, [row, lesson, kind, part])
  const [busy, setBusy] = useState('')
  // the AI could not mark it (no credits, no connection): the teacher can send the same work again
  const remark = async (a) => {
    setBusy(a.id); setMsg('Marking… up to two minutes.')
    const r = await markAttempt(a.id)
    setBusy('')
    setMsg(r?.error ? `Not marked: ${r.error}` : 'Marked.')
    teacherAttempts(row.student_id, lesson, kind, part).then(setList, (e) => setMsg(e.message))
  }
  const unlock = async () => {
    try { await unlockRetake(row.student_id, lesson, kind, part); setMsg('Retake unlocked. It is practice only: no new points.') } catch (e) { setMsg(e.message) }
  }
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4" role="dialog" aria-modal="true">
      <div className="max-h-[85vh] w-full max-w-lg overflow-auto rounded-[20px] bg-panel p-5">
        <h3 className="font-brand text-[17px] font-semibold">{row.name} · L{lesson} {kind} · {partLabel(kind, part)}</h3>
        {!list && !msg && <p className="mt-3 text-sm font-semibold text-mist">Loading…</p>}
        <ul className="mt-3 grid gap-2">
          {(list || []).map((a) => (
            <li key={a.id} className="rounded-[14px] border border-line p-3 text-sm font-semibold">
              <b>#{a.attempt_no ?? ''}</b> {fmtWhen(a.created_at)} · {a.status === 'failed_check' ? 'could not be marked' : a.status}{a.practice ? ' · practice' : ''}{a.is_first ? ' · first' : ''}
              <br />{a.band != null ? `Band ${Number(a.band).toFixed(1)}` : a.pct != null ? `${Math.round(a.pct)}%` : ''}{a.status !== 'marked' ? '' : a.passed == null ? ' · not marked (practice)' : a.passed ? ' · passed' : ' · not passed'}
              {a.status === 'failed_check' && a.detail?.error && <><br /><span className="text-coral">{a.detail.error}</span></>}
              {(a.status === 'failed_check' || a.status === 'pending') && <><br /><button type="button" disabled={!!busy} onClick={() => remark(a)} className="focus-ring mt-2 h-10 rounded-[14px] bg-brass px-4 text-sm font-extrabold text-onbrass disabled:opacity-60">{busy === a.id ? 'Marking…' : 'Mark again'}</button></>}
            </li>
          ))}
        </ul>
        {msg && <p className="mt-3 text-sm font-extrabold">{msg}</p>}
        <div className="mt-4 flex gap-2">
          <button type="button" onClick={unlock} className="focus-ring h-11 rounded-[14px] bg-saffron px-4 text-sm font-extrabold text-onsaffron">Unlock a retake</button>
          <button type="button" onClick={onClose} className="focus-ring h-11 rounded-[14px] border border-line px-4 text-sm font-extrabold">Close</button>
        </div>
      </div>
    </div>
  )
}

function Day({ group }) {
  const [lesson, setLesson] = useState(1)
  const [rows, setRows] = useState(null)
  const [err, setErr] = useState('')
  const [open, setOpen] = useState(null)
  const load = useCallback(() => teacherDay(group, lesson).then((r) => { setRows(r); setErr('') }, (e) => setErr(e.message)), [group, lesson])
  useEffect(() => { setRows(null); load() }, [load])
  const doTeach = async () => { try { const n = await teach(group); if (n) setLesson(n); load() } catch (e) { setErr(e.message) } }
  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <label className="text-sm font-extrabold">Lesson <input type="number" min="1" max="36" value={lesson} onChange={(e) => setLesson(Math.min(36, Math.max(1, +e.target.value || 1)))} className="ml-1 h-10 w-20 rounded-[14px] border border-line bg-transparent px-3" /></label>
        <button type="button" onClick={doTeach} className="focus-ring h-10 rounded-[14px] bg-saffron px-4 text-sm font-extrabold text-onsaffron">Teach</button>
      </div>
      {err && <p className="mb-2 text-sm font-semibold text-coral">{err}</p>}
      {!rows ? <p className="text-sm font-semibold text-mist">Loading…</p> : (
        <div className="overflow-x-auto rounded-[20px] border border-line">
          <table className="w-full min-w-[900px] text-left text-[12px] font-semibold">
            <thead>
              <tr><th rowSpan={2} className="p-2 align-bottom">Student</th><th colSpan={9} className="border-l border-line p-1 text-center">Class page</th><th colSpan={9} className="border-l border-line p-1 text-center">Workbook</th><th rowSpan={2} className="p-2 align-bottom">%</th><th rowSpan={2} className="p-2 align-bottom">Status</th></tr>
              <tr className="border-b border-line">
                {['class', 'workbook'].flatMap((k) => PARTS_OF[k].map((p, i) => <th key={k + p} className={`p-1 text-center ${i === 0 ? 'border-l border-line' : ''}`} title={partLabel(k, p)}>{k === 'workbook' && p === 'write' ? 'Essay' : SHORT[p]}</th>))}
              </tr>
            </thead>
            <tbody>{rows.map((r) => (
              <tr key={r.student_id} className="border-b border-line last:border-0">
                <td className="p-2 text-[13px] font-extrabold">{r.name}{r.late && <span className="ml-1 rounded-xl bg-urgent-tint px-1.5 text-coral">Late</span>}</td>
                {['class', 'workbook'].flatMap((k) => PARTS_OF[k].map((p) => {
                  const c = r.cells?.[`${k}.${p}`]
                  return <td key={k + p} className="p-0.5 text-center"><button type="button" onClick={() => setOpen({ r, k, p })} className={`h-8 w-full min-w-[34px] rounded-xl ${tone(c)}`}>{cellText(k, p, c) || '·'}</button></td>
                }))}
                <td className="p-2">{r.lesson_pct != null ? `${Math.round(r.lesson_pct)}%` : ''}</td>
                <td className="p-2">{r.status}</td>
              </tr>))}</tbody>
          </table>
        </div>
      )}
      {open && <Attempts row={open.r} lesson={lesson} kind={open.k} part={open.p} onClose={() => { setOpen(null); load() }} />}
    </div>
  )
}

function Course({ group }) {
  const [rows, setRows] = useState(null)
  const [err, setErr] = useState('')
  useEffect(() => { teacherCourse(group).then(setRows, (e) => setErr(e.message)) }, [group])
  if (err) return <p className="text-sm font-semibold text-coral">{err}</p>
  if (!rows) return <p className="text-sm font-semibold text-mist">Loading…</p>
  const needs = rows.filter((r) => (r.labels || []).some((l) => l === 'needs_attention' || l === 'behind'))
  const box = (b) => b.status === 'locked' ? 'bg-panel-2 text-mist' : b.late ? 'bg-urgent-tint text-coral' : b.finished ? 'bg-reading-tint text-reading' : 'bg-panel-2 text-brass'
  return (
    <div>
      {needs.length > 0 && <p className="mb-3 rounded-[14px] bg-urgent-tint p-3 text-sm font-extrabold">Needs attention: {needs.map((r) => r.name).join(', ')}</p>}
      <div className="grid gap-3">
        {rows.map((r) => (
          <div key={r.student_id} className="rounded-[20px] border border-line bg-panel p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <b className="text-sm">{r.name}</b>
              <span className="text-xs font-semibold">{(r.labels || []).map((l, i) => <span key={i} className="mr-2">M{i + 1}: {LABELS[l]?.text || '–'}</span>)}· {r.points} pts</span>
            </div>
            <div className="mt-2 grid grid-cols-12 gap-1">{(r.boxes || []).map((b) => <div key={b.lesson} title={`L${b.lesson} · ${b.finished ? 'finished' : b.status}${b.pct != null ? ` · ${Math.round(b.pct)}%` : ''}`} className={`grid h-7 place-items-center rounded-lg text-[10px] font-extrabold ${box(b)}`}>{b.lesson}</div>)}</div>
          </div>
        ))}
      </div>
    </div>
  )
}

function Setup({ group }) {
  const [slots, setSlots] = useState([{ dow: 1, time: '14:00' }, { dow: 3, time: '14:00' }, { dow: 5, time: '14:00' }])
  const [start, setStart] = useState('')
  const [first, setFirst] = useState(1)
  const [end, setEnd] = useState('')
  const [off, setOff] = useState({ from: '', to: '', reason: '' })
  const [msg, setMsg] = useState('')
  const [st, setSt] = useState(null)
  const [ask, setAsk] = useState(false)
  const load = useCallback(() => courseState(group).then((r) => {
    setSt(r)
    if (r.saved) { setSlots(r.slots); setStart(String(r.course_start).slice(0, 10)); setFirst(r.first_lesson); setEnd(String(r.course_end).slice(0, 10)) }
  }, (e) => setMsg(e.message)), [group])
  useEffect(() => { setAsk(false); load() }, [load])
  const valid = start && slots.length > 0
  const doStart = async () => { try { const r = await startCourse(group, start || null, first); setMsg(`Started. ${r.students} students can open lesson ${r.first_lesson} from ${String(r.course_start).slice(0, 10)}. Course end: ${String(r.course_end).slice(0, 10)}.`); setAsk(false); load() } catch (e) { setMsg(e.message) } }
  const doStop = async () => { try { await stopCourse(group); setMsg('Paused. Students see "not started yet". Their progress is kept.'); load() } catch (e) { setMsg(e.message) } }
  const suggest = async () => { try { const e = await suggestEnd(slots, start, first); setEnd(String(e).slice(0, 10)) } catch (e) { setMsg(e.message) } }
  const save = async () => { try { await setupGroup(group, slots, start, first, end || null); setMsg(st && st.started ? 'Saved. The course is running.' : 'Saved. The course has NOT started yet: press "Start the course" when the group begins.'); load() } catch (e) { setMsg(e.message) } }
  const dayOff = async () => { try { await announceDayOff(group, off.from, off.to || off.from, off.reason); setMsg('Day off saved. The end date moved.') } catch (e) { setMsg(e.message) } }
  return (
    <div className="grid max-w-xl gap-5">
      <section className={`rounded-[20px] border border-line p-4 ${st && st.started ? 'bg-reading-tint text-reading' : 'bg-writing-tint text-writing'}`}>
        <h3 className="font-brand text-[16px] font-semibold">{!st ? 'Loading…' : st.started ? 'The course is running' : 'The course has not started'}</h3>
        {st && st.started && <p className="mt-1 text-sm font-semibold">Started {String(st.started_at).slice(0, 10)} · lesson {st.lesson_now} today · {st.students} students · ends {String(st.course_end).slice(0, 10)}</p>}
        {st && !st.started && <p className="mt-1 text-sm font-semibold">{st.saved ? 'Students see "not started yet" and nothing is open. Check the days and the first lesson below, then press Start.' : 'Save the class days and times below first, then press Start.'}</p>}
        {st && st.saved && !st.started && !ask && <button type="button" disabled={!valid} onClick={() => setAsk(true)} className="focus-ring mt-3 h-11 rounded-[14px] bg-saffron px-5 text-sm font-extrabold text-onsaffron disabled:opacity-50">Start the course</button>}
        {st && st.saved && !st.started && ask && (
          <div className="mt-3 text-sm font-extrabold">
            <p>Start now? The first class is on <b>{start || 'today'}</b> with lesson <b>{first}</b>. Every student in the group can open it at that time.</p>
            <div className="mt-2 flex gap-2">
              <button type="button" onClick={doStart} className="focus-ring h-11 rounded-[14px] bg-saffron px-5 text-onsaffron">Yes, start</button>
              <button type="button" onClick={() => setAsk(false)} className="h-11 rounded-[14px] border border-line px-5">Not yet</button>
            </div>
          </div>)}
        {st && st.started && <button type="button" onClick={doStop} className="mt-3 h-11 rounded-[14px] border border-line px-5 text-sm font-extrabold">Pause the course</button>}
      </section>
      <section className="rounded-[20px] border border-line bg-panel p-4">
        <h3 className="font-brand text-[16px] font-semibold">Class days and times</h3>
        {slots.map((s, i) => (
          <div key={i} className="mt-2 flex gap-2">
            <select value={s.dow} onChange={(e) => setSlots(slots.map((x, j) => j === i ? { ...x, dow: +e.target.value } : x))} className="h-10 rounded-[14px] border border-line bg-transparent px-2">{DOW.map((d, k) => <option key={d} value={k + 1}>{d}</option>)}</select>
            <input type="time" value={s.time} onChange={(e) => setSlots(slots.map((x, j) => j === i ? { ...x, time: e.target.value } : x))} className="h-10 rounded-[14px] border border-line bg-transparent px-2" />
            <button type="button" onClick={() => setSlots(slots.filter((_, j) => j !== i))} className="h-10 rounded-[14px] border border-line px-3 text-sm font-extrabold">Remove</button>
          </div>))}
        <button type="button" onClick={() => setSlots([...slots, { dow: 2, time: '14:00' }])} className="mt-2 h-10 rounded-[14px] border border-line px-3 text-sm font-extrabold">Add a day</button>
        <div className="mt-3 flex flex-wrap gap-3 text-sm font-extrabold">
          <label>Start date <input type="date" value={start} onChange={(e) => setStart(e.target.value)} className="ml-1 h-10 rounded-[14px] border border-line bg-transparent px-2" /></label>
          <label>First lesson <input type="number" min="1" max="36" value={first} onChange={(e) => setFirst(+e.target.value || 1)} className="ml-1 h-10 w-20 rounded-[14px] border border-line bg-transparent px-2" /></label>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2 text-sm font-extrabold">
          <label>End date <input type="date" value={end} onChange={(e) => setEnd(e.target.value)} className="ml-1 h-10 rounded-[14px] border border-line bg-transparent px-2" /></label>
          <button type="button" disabled={!valid} onClick={suggest} className="h-10 rounded-[14px] border border-line px-3 disabled:opacity-50">Suggest the end date</button>
        </div>
        <button type="button" disabled={!valid} onClick={save} className="focus-ring mt-4 h-11 rounded-[14px] bg-saffron px-5 text-sm font-extrabold text-onsaffron disabled:opacity-50">Save days and dates</button>
      </section>
      <section className="rounded-[20px] border border-line bg-panel p-4">
        <h3 className="font-brand text-[16px] font-semibold">Day off</h3>
        <div className="mt-2 flex flex-wrap gap-2 text-sm font-extrabold">
          <input type="date" value={off.from} onChange={(e) => setOff({ ...off, from: e.target.value })} className="h-10 rounded-[14px] border border-line bg-transparent px-2" aria-label="From" />
          <input type="date" value={off.to} onChange={(e) => setOff({ ...off, to: e.target.value })} className="h-10 rounded-[14px] border border-line bg-transparent px-2" aria-label="To (optional)" />
          <input value={off.reason} onChange={(e) => setOff({ ...off, reason: e.target.value })} placeholder="Reason (optional)" className="h-10 rounded-[14px] border border-line bg-transparent px-3" />
        </div>
        <button type="button" disabled={!off.from} onClick={dayOff} className="mt-3 h-11 rounded-[14px] border border-line px-5 text-sm font-extrabold disabled:opacity-50">Announce day off</button>
      </section>
      {msg && <p className="text-sm font-extrabold">{msg}</p>}
    </div>
  )
}

/* ---------- Decks (teacher only): the 36 + 36 PowerPoint decks. Students can never read them (storage rule: names starting "deck"). ---------- */
const deckPath = (n, kind) => `lesson-${String(n).padStart(2, '0')}/deck-${kind}.pptx`
function Decks() {
  const [month, setMonth] = useState(1)
  const [have, setHave] = useState({}) // 'n:kind' -> size in MB
  const [busy, setBusy] = useState('')
  const [msg, setMsg] = useState('')
  useEffect(() => {
    let off = false
    setHave({})
    const lessons = Array.from({ length: 12 }, (_, i) => (month - 1) * 12 + i + 1)
    Promise.all(
      lessons.map((n) =>
        supabase.storage.from('fcourse').list(`lesson-${String(n).padStart(2, '0')}`, { limit: 100 }).then(({ data }) => [n, data || []]),
      ),
    ).then((all) => {
      if (off) return
      const h = {}
      all.forEach(([n, files]) =>
        files.forEach((f) => {
          const m = /^deck-(class|workbook)\.pptx$/.exec(f.name)
          if (m) h[`${n}:${m[1]}`] = Math.round(((f.metadata?.size || 0) / 1048576) * 10) / 10
        }),
      )
      setHave(h)
    })
    return () => { off = true }
  }, [month])
  const open = async (n, kind) => {
    setBusy(`${n}:${kind}`); setMsg('')
    const name = `IELTS Foundation ${kind === 'class' ? '' : 'Workbook '}Month ${Math.ceil(n / 12)} Lesson ${n}.pptx`
    const { data, error } = await supabase.storage.from('fcourse').createSignedUrl(deckPath(n, kind), 900, { download: name })
    setBusy('')
    if (error || !data?.signedUrl) { setMsg(`Could not open the deck of lesson ${n}: ${error?.message || 'try again'}`); return }
    const a = document.createElement('a'); a.href = data.signedUrl; a.download = name; document.body.appendChild(a); a.click(); a.remove()
    setMsg(`Lesson ${n} (${kind === 'class' ? 'class' : 'Workbook'}) is downloading. Open the file in PowerPoint and press F5 to show it on the screen.`)
  }
  const Btn = ({ n, kind, label }) => {
    const size = have[`${n}:${kind}`]
    return size === undefined
      ? <span className="flex h-10 items-center rounded-[14px] border border-dashed border-line px-3 text-xs font-bold text-mist">{label}: not uploaded</span>
      : <button type="button" disabled={busy === `${n}:${kind}`} onClick={() => open(n, kind)} className="h-10 rounded-[14px] bg-brass px-4 text-sm font-extrabold text-onbrass disabled:opacity-60">{busy === `${n}:${kind}` ? 'Preparing…' : `${label} · ${size} MB`}</button>
  }
  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm font-semibold text-mist">Teacher only. A deck downloads to your computer (videos and audio inside the deck keep working). Open it in PowerPoint and press F5 to show it on the screen. The link stops working after 15 minutes.</p>
      <div className="flex gap-2">
        {[1, 2, 3].map((m) => <button key={m} type="button" onClick={() => setMonth(m)} className={`h-10 rounded-[14px] px-4 text-sm font-extrabold ${month === m ? 'bg-brass text-onbrass' : 'border border-line'}`}>Month {m}</button>)}
      </div>
      <div className="flex flex-col gap-2">
        {Array.from({ length: 12 }, (_, i) => (month - 1) * 12 + i + 1).map((n) => (
          <div key={n} className="flex flex-wrap items-center gap-3 rounded-[20px] border border-line bg-panel px-4 py-3">
            <span className="w-24 font-brand text-[15px] font-semibold text-paper">Lesson {n}</span>
            <Btn n={n} kind="class" label="Class deck" />
            <Btn n={n} kind="workbook" label="Workbook deck" />
          </div>
        ))}
      </div>
      {msg && <p className="text-sm font-extrabold text-paper">{msg}</p>}
    </div>
  )
}

export default function FoundationResults() {
  const [groups, setGroups] = useState([])
  const [group, setGroup] = useState('')
  const [tab, setTab] = useState('day')
  useEffect(() => { supabase.from('groups').select('id,name').order('created_at').then(({ data }) => { setGroups(data || []); if (data?.[0]) setGroup(data[0].id) }) }, [])
  const tabs = useMemo(() => [['day', 'Day'], ['course', 'Course'], ['setup', 'Setup'], ['decks', 'Decks']], [])
  return (
    <div className="flex flex-col gap-5 pb-16">
      <section className="registan-band rounded-[28px] px-5 py-6 sm:px-8 sm:py-7">
        <h1 className="font-brand text-[24px] font-semibold leading-tight text-onband sm:text-[30px]">Foundation results</h1>
        <p className="mt-1 text-sm font-semibold text-onband-dim">Day view, whole course, group schedule</p>
      </section>
      <div>
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <select value={group} onChange={(e) => setGroup(e.target.value)} className="h-10 rounded-[14px] border border-line bg-transparent px-3 text-sm font-extrabold" aria-label="Group">{groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</select>
          {tabs.map(([k, t]) => <button key={k} type="button" onClick={() => setTab(k)} className={`h-10 rounded-[14px] px-4 text-sm font-extrabold ${tab === k ? 'bg-brass text-onbrass' : 'border border-line'}`}>{t}</button>)}
        </div>
        {group && tab === 'day' && <Day group={group} />}
        {group && tab === 'course' && <Course group={group} />}
        {group && tab === 'setup' && <Setup group={group} />}
        {tab === 'decks' && <Decks />}
      </div>
    </div>
  )
}
