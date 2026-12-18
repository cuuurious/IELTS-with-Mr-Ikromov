import { useCallback, useEffect, useMemo, useState } from 'react'
import { supabase } from '../../lib/supabaseClient'
import { groupDisplayName } from '../../lib/groupLook'
import { niceDate } from '../../lib/pcourse'
import { shortTitle } from '../../lib/pageBank'
import { EXTRA_COLS, canBeExtra, extraLate, extraResult, giveExtras, isOverdue, isWritingExtra, skillLabel } from '../../lib/pcourseExtras'
import BankPicker from '../bank/BankPicker'
import TeacherBand from '../homework/TeacherBand'
import WritingFeedback from '../homework/WritingFeedback'

/*
 * Intensive IELTS, teacher side: the Extras tab (2026-12-19, migration_149).
 * Pick students of the course, pick pages from the practice bank, add a due date and a note. Below: every
 * extra that was given, who has done it, with scores and essays.
 */
const card = 'rounded-[20px] border border-line bg-panel'
const btn = 'focus-ring h-10 shrink-0 rounded-[12px] px-4 text-sm font-extrabold transition disabled:opacity-50'
const btnMain = `${btn} bg-brass text-onbrass hover:brightness-105`
const btnSoft = `${btn} bg-panel-2 text-paper ring-1 ring-inset ring-line hover:brightness-95`
const field = 'focus-ring h-10 rounded-[14px] border border-line bg-panel-2 px-3 text-sm font-semibold text-paper'

export default function ExtrasAdmin({ course }) {
  const [people, setPeople] = useState(null)
  const [groups, setGroups] = useState([])
  const [members, setMembers] = useState([])
  const [extras, setExtras] = useState([])
  const [daysOff, setDaysOff] = useState(new Set())
  const [missing, setMissing] = useState(false)

  const load = useCallback(async () => {
    const [e, g, m, x, d] = await Promise.all([
      supabase.from('pcourse_enrolments').select('student_id, profiles:student_id(full_name)').eq('course_id', course.id),
      supabase.from('groups').select('id, name, created_at').order('created_at'),
      supabase.from('group_members').select('group_id, student_id'),
      supabase.from('pcourse_extras').select(EXTRA_COLS).order('created_at', { ascending: false }).limit(1000),
      supabase.from('pcourse_days_off').select('day'),
    ])
    setMissing(Boolean(x.error))
    setPeople((e.data || []).map((r) => ({ id: r.student_id, name: r.profiles?.full_name || 'Student' })).sort((a, b) => a.name.localeCompare(b.name)))
    setGroups(g.data || [])
    setMembers(m.data || [])
    setExtras(x.data || [])
    setDaysOff(new Set((d.data || []).map((r) => r.day)))
  }, [course.id])
  useEffect(() => {
    load()
  }, [load])

  if (people === null) return <p className="text-sm font-semibold text-mist">Loading…</p>
  if (missing) {
    return <p className="rounded-[14px] bg-urgent-tint px-4 py-3 text-sm font-bold text-coral">Extras are not installed yet. Run migration_149_intensive_ielts.sql in the Supabase SQL editor first.</p>
  }
  return (
    <>
      <GiveForm people={people} groups={groups} members={members} daysOff={daysOff} onGiven={load} />
      <GivenList people={people} extras={extras} reload={load} />
    </>
  )
}

function GiveForm({ people, groups, members, daysOff, onGiven }) {
  const [q, setQ] = useState('')
  const [groupId, setGroupId] = useState('')
  const [picked, setPicked] = useState(new Set())
  const [pages, setPages] = useState([])
  const [bankOpen, setBankOpen] = useState(false)
  const [due, setDue] = useState('')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')

  const inGroup = useMemo(() => new Set(members.filter((m) => m.group_id === groupId).map((m) => m.student_id)), [members, groupId])
  const courseGroups = useMemo(() => {
    const ids = new Set(people.map((p) => p.id))
    const used = new Set(members.filter((m) => ids.has(m.student_id)).map((m) => m.group_id))
    return groups.filter((g) => used.has(g.id))
  }, [people, members, groups])
  const shown = people.filter((p) => (!groupId || inGroup.has(p.id)) && p.name.toLowerCase().includes(q.trim().toLowerCase()))
  const allPicked = shown.length > 0 && shown.every((p) => picked.has(p.id))

  const toggle = (id) =>
    setPicked((prev) => {
      const n = new Set(prev)
      if (n.has(id)) n.delete(id)
      else n.add(id)
      return n
    })
  const toggleAll = () =>
    setPicked((prev) => {
      const n = new Set(prev)
      shown.forEach((p) => (allPicked ? n.delete(p.id) : n.add(p.id)))
      return n
    })
  const onPick = (list) => {
    setBankOpen(false)
    const good = list.filter(canBeExtra)
    setMsg(good.length < list.length ? 'Speaking tests and the course’s own lessons cannot be given as extras.' : '')
    setPages((prev) => [...prev, ...good.filter((p) => !prev.some((x) => x.url === p.url))])
  }
  const give = async () => {
    setBusy(true)
    setMsg('')
    try {
      const students = picked.size
      await giveExtras({ studentIds: [...picked], pages, note: note.trim(), dueOn: due })
      setMsg(`Given: ${pages.length} ${pages.length === 1 ? 'task' : 'tasks'} to ${students} ${students === 1 ? 'student' : 'students'}. They see it now.`)
      setPicked(new Set())
      setPages([])
      setNote('')
      setDue('')
      onGiven()
    } catch (e) {
      setMsg(`Could not give the extra: ${e.message}`)
    }
    setBusy(false)
  }
  const dueIsOff = due && (new Date(`${due}T12:00:00`).getDay() === 0 || daysOff.has(due))

  return (
    <section className={`${card} p-4 sm:p-5`}>
      <h2 className="text-[18px] font-extrabold text-paper">Give an extra</h2>
      <p className="mt-1 text-sm font-semibold text-paper-dim">Extra work for the students you choose. Extras do not open or lock lessons, and other students do not see them.</p>

      <h3 className="mt-4 text-sm font-extrabold text-paper">1. Students {picked.size ? `(${picked.size})` : ''}</h3>
      {people.length ? (
        <>
          <div className="mt-2 flex flex-wrap gap-2">
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name" aria-label="Search students" className={`${field} min-w-[180px] flex-1`} />
            <select value={groupId} onChange={(e) => setGroupId(e.target.value)} aria-label="Filter by group" className={field}>
              <option value="">All groups</option>
              {courseGroups.map((g) => (
                <option key={g.id} value={g.id}>
                  {groupDisplayName(g.name)}
                </option>
              ))}
            </select>
            <label className="flex h-10 items-center gap-2 rounded-[12px] bg-panel-2 px-3 text-sm font-extrabold text-paper ring-1 ring-inset ring-line">
              <input type="checkbox" checked={allPicked} onChange={toggleAll} className="h-4 w-4" />
              Select all shown ({shown.length})
            </label>
          </div>
          <ul className="mt-2 grid max-h-[260px] gap-1 overflow-y-auto sm:grid-cols-2 lg:grid-cols-3">
            {shown.map((p) => (
              <li key={p.id}>
                <label className="flex cursor-pointer items-center gap-2 rounded-[12px] px-3 py-2 text-sm font-extrabold text-paper hover:bg-panel-2">
                  <input type="checkbox" checked={picked.has(p.id)} onChange={() => toggle(p.id)} className="h-4 w-4 shrink-0" />
                  <span className="truncate">{p.name}</span>
                </label>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p className="mt-1 text-sm font-semibold text-paper-dim">Nobody is enrolled yet. Enrol students in the Students tab.</p>
      )}

      <h3 className="mt-4 text-sm font-extrabold text-paper">2. Tasks {pages.length ? `(${pages.length})` : ''}</h3>
      <ul className="mt-2 flex flex-col gap-1.5">
        {pages.map((p) => (
          <li key={p.url} className="flex items-center gap-2 rounded-[12px] bg-panel-2 px-3 py-2 text-sm font-extrabold text-paper">
            <span className="min-w-0 flex-1 truncate">
              {p.title} <span className="font-bold text-paper-dim">· {skillLabel(p.skill)}</span>
            </span>
            <button type="button" aria-label={`Remove ${p.title}`} onClick={() => setPages((l) => l.filter((x) => x.url !== p.url))} className="focus-ring rounded-[8px] px-2 text-xs font-extrabold text-coral">
              Remove
            </button>
          </li>
        ))}
      </ul>
      <button type="button" className={`${btnSoft} mt-2`} onClick={() => setBankOpen(true)}>
        {pages.length ? 'Add more tasks' : 'Choose tasks'}
      </button>

      <h3 className="mt-4 text-sm font-extrabold text-paper">3. Due date and note (optional)</h3>
      <div className="mt-2 flex flex-wrap gap-2">
        <input type="date" value={due} onChange={(e) => setDue(e.target.value)} aria-label="Due date" className={field} />
        <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} placeholder="A short note for the students" aria-label="Note" className={`${field} min-w-[220px] flex-1`} />
      </div>
      {dueIsOff && <p className="mt-2 text-xs font-bold text-coral">This date is a day off in the course calendar.</p>}

      <button type="button" className={`${btnMain} mt-4`} disabled={busy || !picked.size || !pages.length} onClick={give}>
        {busy ? 'Giving…' : 'Give to the selected students'}
      </button>
      {msg && <p className="mt-3 rounded-[12px] bg-panel-2 px-3 py-2 text-sm font-bold text-paper">{msg}</p>}

      {bankOpen && <BankPicker open notBook="Intensive IELTS" initialSkill="reading" heading="Extras" onClose={() => setBankOpen(false)} onPick={(list) => onPick(list.map((p) => ({ ...p, title: shortTitle(p.title) || p.title })))} />}
    </section>
  )
}

function GivenList({ people, extras, reload }) {
  const [openId, setOpenId] = useState(null)
  const [only, setOnly] = useState('')
  const [asking, setAsking] = useState(null) // key of the extra to take back
  const [msg, setMsg] = useState('')
  const name = useMemo(() => Object.fromEntries(people.map((p) => [p.id, p.name])), [people])

  // One card per page of one batch.
  const cards = useMemo(() => {
    const m = new Map()
    extras
      .filter((r) => !only || r.student_id === only)
      .forEach((r) => {
        const k = `${r.batch_id}|${r.page_url}`
        if (!m.has(k)) m.set(k, { key: k, first: r, rows: [] })
        m.get(k).rows.push(r)
      })
    return [...m.values()]
  }, [extras, only])

  const takeBack = async (c) => {
    const { error } = await supabase.from('pcourse_extras').delete().in('id', c.rows.map((r) => r.id))
    setAsking(null)
    setMsg(error ? `Could not take it back: ${error.message}` : 'Taken back.')
    reload()
  }

  return (
    <section className={`${card} p-4 sm:p-5`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-[18px] font-extrabold text-paper">Extras given</h2>
        <select value={only} onChange={(e) => setOnly(e.target.value)} aria-label="Show one student" className={field}>
          <option value="">All students</option>
          {people.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </div>
      {msg && <p className="mt-2 text-sm font-bold text-paper">{msg}</p>}
      {!cards.length && <p className="mt-2 text-sm font-semibold text-paper-dim">No extras yet.</p>}
      <ul className="mt-3 flex flex-col gap-3">
        {cards.map((c) => {
          const done = c.rows.filter((r) => r.submitted_at).length
          const openRow = c.rows.find((r) => r.id === openId)
          return (
            <li key={c.key} className="rounded-[16px] border border-line p-3">
              <div className="flex flex-wrap items-center gap-2">
                <div className="min-w-[200px] flex-1">
                  <p className="text-[15px] font-extrabold text-paper">{c.first.title}</p>
                  <p className="text-xs font-bold text-paper-dim">
                    {skillLabel(c.first.skill)} · {done} of {c.rows.length} done
                    {c.first.due_on ? ` · due ${niceDate(c.first.due_on)}` : ''}
                    {c.first.note ? ` · “${c.first.note}”` : ''}
                  </p>
                </div>
                {asking === c.key ? (
                  <>
                    <button type="button" className={`${btn} bg-coral text-white`} onClick={() => takeBack(c)}>
                      {done ? `Yes, delete it with ${done} hand-in${done === 1 ? '' : 's'}` : 'Yes, take it back'}
                    </button>
                    <button type="button" className={btnSoft} onClick={() => setAsking(null)}>
                      Keep it
                    </button>
                  </>
                ) : (
                  <button type="button" className={btnSoft} onClick={() => setAsking(c.key)}>
                    Take back
                  </button>
                )}
              </div>
              <ul className="mt-2 flex flex-wrap gap-1.5">
                {c.rows.map((r) => (
                  <li key={r.id}>
                    <button
                      type="button"
                      disabled={!r.submitted_at}
                      aria-pressed={openId === r.id}
                      onClick={() => setOpenId(openId === r.id ? null : r.id)}
                      className={`focus-ring rounded-[10px] px-2 py-1 text-xs font-extrabold ${r.submitted_at ? 'bg-brass text-onbrass' : `bg-panel-2 ring-1 ring-inset ring-line ${isOverdue(r) ? 'text-coral' : 'text-paper-dim'}`}`}
                    >
                      {name[r.student_id] || 'Not in the course now'}: {extraResult(r)}
                      {extraLate(r) ? ' (late)' : ''}
                    </button>
                  </li>
                ))}
              </ul>
              {openRow && <ExtraDetail key={openRow.id} row={openRow} onChanged={reload} />}
            </li>
          )
        })}
      </ul>
    </section>
  )
}

export function ExtraDetail({ row, onChanged }) {
  const [full, setFull] = useState(null)
  useEffect(() => {
    let cancelled = false
    supabase
      .from('pcourse_extras')
      .select('id, results, tries, submitted_at')
      .eq('id', row.id)
      .maybeSingle()
      .then(({ data }) => !cancelled && setFull(data || {}))
    return () => {
      cancelled = true
    }
  }, [row.id])
  if (!full) return <p className="mt-2 text-sm font-semibold text-mist">Loading…</p>
  const ai = full.results?.ai
  const wrong = (full.results?.qs || []).filter((q) => q && (q.ok === false || q.ok === 0))
  return (
    <div className="mt-3 flex flex-col gap-3 rounded-[14px] bg-panel-2 p-3">
      <p className="text-sm font-extrabold text-paper">
        {extraResult(row)} · first handed in {new Date(full.submitted_at).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Tashkent' })} · {full.tries} {full.tries === 1 ? 'try' : 'tries'}
      </p>
      {isWritingExtra(row) ? (
        <>
          <TeacherBand
            attemptId={row.id}
            table="pcourse_extras"
            results={full.results}
            aiBand={ai?.overall_band}
            onSaved={(next) => {
              setFull((f) => ({ ...f, results: next }))
              onChanged()
            }}
          />
          {ai?.status ? <WritingFeedback results={full.results} teacher /> : <p className="text-sm font-semibold text-paper-dim">No AI feedback for this essay.</p>}
          {ai?.status !== 'done' && <p className="whitespace-pre-wrap rounded-[16px] bg-panel p-4 text-[14px] leading-relaxed text-paper">{full.results?.texts?.[0]?.text}</p>}
        </>
      ) : (
        <p className="text-sm font-semibold text-paper-dim">
          {wrong.length ? `Questions with mistakes on the first try: ${wrong.length}.` : 'The score is from the first try.'}
        </p>
      )}
    </div>
  )
}
