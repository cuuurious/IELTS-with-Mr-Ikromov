import { useCallback, useEffect, useMemo, useState } from 'react'
import { supabase } from '../../lib/supabaseClient'
import { groupDisplayName } from '../../lib/groupLook'
import { tashkentDay } from '../../lib/pcourse'
import { downloadCsv, readAll } from '../../lib/pcourseGame'
import { EXTRA_COLS, extraLate, extraResult, isOverdue } from '../../lib/pcourseExtras'
import { getSubmissionStatus } from '../StampBadge'
import { HomeworkResults } from '../homework/Gradebook'
import { groupNames, useCoursePeople } from './GameAdmin'
import { ExtraDetail } from './ExtrasAdmin'

/*
 * Intensive IELTS, teacher side: who did the normal homework and the extras (2026-12-19).
 * Students of the course down the side, homework of their groups and extras across the top. It only reads:
 * homework itself is still given and checked on the group pages.
 */
const field = 'focus-ring h-10 rounded-[14px] border border-line bg-panel-2 px-3 text-sm font-semibold text-paper'
const LOOK = {
  done: ['✓', 'Done', 'bg-brass text-onbrass'],
  late: ['✓', 'Late', 'bg-saffron text-[#17213a]'],
  pending: ['', 'Not yet', 'bg-panel-2 text-mist ring-1 ring-inset ring-line'],
  overdue: ['✗', 'Not done', 'bg-urgent-tint text-coral'],
}
const shortDay = (d) => (d ? new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'Asia/Tashkent' }) : 'no date')

export default function CourseHomework({ course }) {
  const info = useCoursePeople(course.id)
  const [days, setDays] = useState(14)
  const [group, setGroup] = useState('')
  const [q, setQ] = useState('')
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [sel, setSel] = useState(null) // { p, c }

  const load = useCallback(async () => {
    if (!info) return
    const gids = [...new Set(info.people.flatMap((p) => p.groups))]
    const from = new Date(Date.now() - days * 864e5).toISOString()
    const hw = gids.length ? await readAll(() => supabase.from('homeworks').select('id, title, group_id, due_date, created_at').in('group_id', gids).gte('created_at', from).order('created_at', { ascending: false }).order('id')) : { data: [] }
    const ids = (hw.data || []).map((h) => h.id)
    const subs = []
    for (let i = 0; i < ids.length; i += 100) {
      const part = ids.slice(i, i + 100)
      const r = await readAll(() => supabase.from('submissions').select('id, homework_id, student_id, submitted_at, status').in('homework_id', part).order('id'))
      if (r.error) return setError('The homework could not be loaded. Check your connection.')
      subs.push(...r.data)
    }
    const x = await readAll(() => supabase.from('pcourse_extras').select(EXTRA_COLS).gte('created_at', from).order('created_at', { ascending: false }).order('id'))
    if (hw.error) return setError('The homework could not be loaded. Check your connection.')
    setError('')
    setData({ homeworks: hw.data || [], subs: Object.fromEntries(subs.map((s) => [`${s.homework_id}:${s.student_id}`, s])), extras: x.error ? [] : x.data })
  }, [info, days])
  useEffect(() => {
    setData(null)
    setSel(null)
    load()
  }, [load])

  const people = (info?.people || []).filter((p) => (!group || p.groups.includes(group)) && p.name.toLowerCase().includes(q.trim().toLowerCase()))
  const cols = useMemo(() => {
    if (!data) return []
    const ids = new Set(people.map((p) => p.id))
    const gids = new Set(people.flatMap((p) => p.groups))
    const hw = data.homeworks
      .filter((h) => gids.has(h.group_id) && (!group || h.group_id === group))
      .map((h) => ({ key: h.id, kind: 'homework', title: h.title || 'Homework', due: h.due_date, at: h.created_at, h }))
    const ex = new Map()
    data.extras.filter((r) => ids.has(r.student_id)).forEach((r) => {
      const k = `${r.batch_id}|${r.page_url}`
      if (!ex.has(k)) ex.set(k, { key: k, kind: 'extra', title: r.title, due: r.due_on, at: r.created_at, rows: {} })
      ex.get(k).rows[r.student_id] = r
    })
    return [...hw, ...ex.values()].sort((a, b) => b.at.localeCompare(a.at))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, group, q, info])

  // null = this homework was not given to this student
  const stateOf = (p, c) => {
    if (c.kind === 'homework') return p.groups.includes(c.h.group_id) ? getSubmissionStatus(data.subs[`${c.h.id}:${p.id}`], c.h.due_date) : null
    const r = c.rows[p.id]
    if (!r) return null
    if (r.submitted_at) return extraLate(r) ? 'late' : 'done'
    return isOverdue(r) ? 'overdue' : 'pending'
  }

  if (!info || (!data && !error)) return <p className="text-sm font-semibold text-mist">Loading…</p>
  if (error) return <p className="rounded-[14px] bg-urgent-tint px-4 py-3 text-sm font-bold text-coral">{error}</p>
  const missed = people.map((p) => ({ p, n: cols.filter((c) => stateOf(p, c) === 'overdue').length })).filter((x) => x.n).sort((a, b) => b.n - a.n)
  const csv = () =>
    downloadCsv(`course-homework-${tashkentDay(new Date())}.csv`, [
      ['Student', 'Group', ...cols.map((c) => `${c.title} (${c.kind === 'extra' ? 'extra, ' : ''}${shortDay(c.due || c.at)})`)],
      ...people.map((p) => [p.name, groupNames(p, info.groups), ...cols.map((c) => { const s = stateOf(p, c); return s ? LOOK[s][1] : '' })]),
    ])
  const selState = sel && stateOf(sel.p, sel.c)

  return (
    <section className="rounded-[20px] border border-line bg-panel p-4 sm:p-5">
      <h2 className="text-[18px] font-extrabold text-paper">Homework</h2>
      <p className="mt-1 text-sm font-semibold text-paper-dim">Normal homework of the course students, and their extras. ✓ done · yellow ✓ late · ✗ not done in time · empty box = there is still time. Press a box to see the work.</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <select value={days} onChange={(e) => setDays(Number(e.target.value))} aria-label="Given in" className={field}>
          <option value={7}>Last 7 days</option>
          <option value={14}>Last 14 days</option>
          <option value={30}>Last 30 days</option>
          <option value={90}>Last 90 days</option>
        </select>
        <select value={group} onChange={(e) => setGroup(e.target.value)} aria-label="Group" className={field}>
          <option value="">All groups</option>
          {info.groups.map((g) => (
            <option key={g.id} value={g.id}>{groupDisplayName(g.name)}</option>
          ))}
        </select>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name" aria-label="Search students" className={`${field} min-w-[160px] flex-1`} />
        <button type="button" onClick={csv} disabled={!cols.length} className="focus-ring h-10 rounded-[12px] bg-panel-2 px-4 text-sm font-extrabold text-paper ring-1 ring-inset ring-line disabled:opacity-50">Download for Excel</button>
      </div>
      {cols.length > 0 && (
        <p className="mt-3 rounded-[12px] bg-panel-2 px-3 py-2 text-sm font-bold text-paper">
          {missed.length ? `Not done in time: ${missed.map((x) => `${x.p.name} (${x.n})`).join(', ')}.` : 'Nobody has missed homework in this time.'}
        </p>
      )}
      {!cols.length && <p className="mt-3 text-sm font-semibold text-paper-dim">No homework or extras in this time.</p>}
      {cols.length > 0 && (
        <div className="mt-3 overflow-x-auto rounded-[16px] border border-line">
          <table className="border-collapse text-sm">
            <thead>
              <tr className="bg-panel-2 text-left text-xs font-extrabold text-paper-dim">
                <th className="sticky left-0 z-[1] bg-panel-2 px-3 py-2">Student</th>
                {cols.map((c) => (
                  <th key={c.key} title={c.title} className="w-[104px] min-w-[104px] px-2 py-2 align-bottom">
                    <span className="line-clamp-2 text-paper">{c.title}</span>
                    <span className="font-bold">{c.kind === 'extra' ? 'Extra · ' : ''}{shortDay(c.due || c.at)}</span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {people.map((p) => (
                <tr key={p.id} className="border-t border-line">
                  <td className="sticky left-0 z-[1] max-w-[150px] truncate bg-panel px-3 py-2 font-extrabold text-paper">{p.name}</td>
                  {cols.map((c) => {
                    const s = stateOf(p, c)
                    if (!s) return <td key={c.key} className="px-2 text-center text-mist">–</td>
                    const on = sel && sel.p.id === p.id && sel.c.key === c.key
                    return (
                      <td key={c.key} className="px-2 py-1">
                        <button type="button" onClick={() => setSel({ p, c })} aria-label={`${p.name}, ${c.title}: ${LOOK[s][1]}`} title={LOOK[s][1]} className={`focus-ring h-8 w-full rounded-[8px] text-xs font-extrabold ${LOOK[s][2]} ${on ? 'outline outline-2 outline-offset-1 outline-brass' : ''}`}>
                          {c.kind === 'extra' && c.rows[p.id].submitted_at ? extraResult(c.rows[p.id]) : LOOK[s][0]}
                        </button>
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {sel && (
        <div className="mt-3 rounded-[16px] bg-panel-2 p-4">
          <div className="flex items-start gap-2">
            <p className="flex-1 text-sm font-extrabold text-paper">{sel.p.name} · {sel.c.title} · {LOOK[selState]?.[1]}</p>
            <button type="button" onClick={() => setSel(null)} className="focus-ring h-8 rounded-[10px] px-2 text-xs font-extrabold text-paper-dim">Close</button>
          </div>
          {sel.c.kind === 'homework' ? (
            <div className="mt-2">
              <HomeworkResults key={`${sel.c.h.id}${sel.p.id}`} homeworkId={sel.c.h.id} studentId={sel.p.id} />
              <p className="mt-2 text-xs font-bold text-paper-dim">Photos and files are on the group page, under Homework.</p>
            </div>
          ) : sel.c.rows[sel.p.id].submitted_at ? (
            <ExtraDetail key={sel.c.rows[sel.p.id].id} row={sel.c.rows[sel.p.id]} onChanged={load} />
          ) : (
            <p className="mt-2 text-sm font-semibold text-paper-dim">Nothing was handed in yet.</p>
          )}
        </div>
      )}
    </section>
  )
}
