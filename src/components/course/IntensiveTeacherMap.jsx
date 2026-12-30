import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../../lib/supabaseClient'
import { PARTS } from './IntensiveHome'

/*
 * INTENSIVE IELTS — teacher "Course map" (design of 29 Dec 2026). Read-only: pcourse_teacher_map() from migration_184.
 * One group at a time: today's lesson part by part, how many are behind, and every student's 20 lessons as squares.
 */

const bandText = (b) => (b == null ? '' : Number(b).toFixed(1))
const cellLook = (c) => {
  if (c.state === 'finished') return Number(c.band) >= 7.5 ? { bg: '#e6a33a', fg: '#17213a', t: bandText(c.band) } : { bg: '#2456b0', fg: '#fff', t: c.band != null ? bandText(c.band) : '✓' }
  if (c.state === 'started') return { bg: '#dbe7f7', fg: '#1b3b73', t: '…' }
  if (c.state === 'missed') return { bg: '#b23a48', fg: '#fff', t: '×' }
  if (c.state === 'today') return { bg: '#fff', fg: '#2456b0', t: '•', ring: true }
  return { bg: '#e6e2d6', fg: '#55607a', t: '' }
}
const TITLE = { finished: 'finished', started: 'started, not finished', missed: 'not started', today: 'today', later: 'not open yet' }

export default function IntensiveTeacherMap() {
  const [groups, setGroups] = useState([])
  const [group, setGroup] = useState('')
  const [map, setMap] = useState(null)
  const [error, setError] = useState('')
  const load = useCallback(async () => {
    setMap(null)
    const { data, error: e } = await supabase.rpc('pcourse_teacher_map', { p_group: group || null })
    if (e) {
      setError(/does not exist|schema cache/i.test(e.message) ? 'Run migration_184_intensive_home_and_teacher_map.sql in the Supabase SQL editor first.' : e.message)
      setMap(false)
      return
    }
    setError('')
    setMap(data || false)
  }, [group])
  useEffect(() => {
    supabase
      .from('groups')
      .select('id, name, created_at')
      .order('created_at')
      .then(({ data }) => setGroups(data || []))
  }, [])
  useEffect(() => {
    load()
  }, [load])

  const students = map?.students || []
  const behind = students.filter((s) => s.behind).length
  const todayNo = students.length ? Math.max(...students.map((s) => s.expected)) : null
  const pt = map?.parts_today || {}

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center gap-3">
        <label className="text-sm font-extrabold text-paper" htmlFor="imap-group">Group</label>
        <select id="imap-group" value={group} onChange={(e) => setGroup(e.target.value)} className="focus-ring h-11 rounded-[14px] border border-line bg-panel px-3 text-sm font-bold text-paper">
          <option value="">All enrolled students</option>
          {groups.map((g) => (
            <option key={g.id} value={g.id}>{g.name}</option>
          ))}
        </select>
        <button type="button" onClick={load} className="focus-ring h-11 rounded-[14px] bg-panel-2 px-4 text-sm font-extrabold text-paper ring-1 ring-inset ring-line">Refresh</button>
      </div>

      {error && <p className="rounded-[14px] bg-urgent-tint px-4 py-3 text-sm font-bold text-coral">{error}</p>}
      {map === null && <p className="text-sm font-semibold text-mist">Loading…</p>}

      {map && (
        <>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <section className="registan-band rounded-[28px] px-6 py-6">
              <p className="text-sm font-extrabold uppercase tracking-wide text-onband-dim">{map.working_day ? 'Teach today' : 'Rest day today'}</p>
              <h3 className="mt-1 font-brand text-[28px] font-semibold leading-tight text-onband">{todayNo ? `Lesson ${todayNo}` : 'No students'}</h3>
              <div className="mt-4 flex flex-wrap gap-6 text-onband">
                <div><p className="font-brand text-[28px] font-semibold leading-none">{students.length}</p><p className="mt-1 text-xs font-bold text-onband-dim">students</p></div>
                <div><p className="font-brand text-[28px] font-semibold leading-none">{students.length - behind}</p><p className="mt-1 text-xs font-bold text-onband-dim">on time</p></div>
                <div><p className="font-brand text-[28px] font-semibold leading-none text-saffron">{behind}</p><p className="mt-1 text-xs font-bold text-onband-dim">behind</p></div>
              </div>
              <p className="mt-3 text-xs font-semibold text-onband-dim">“Behind” means yesterday’s lesson is not finished.</p>
            </section>
            <section className="rounded-[28px] border border-line bg-panel p-6">
              <p className="font-brand text-[17px] font-semibold text-accent">Today, part by part</p>
              <ul className="mt-3 flex flex-col gap-2.5">
                {PARTS.map((p) => {
                  const n = Number(pt[p.key] || 0)
                  const all = Number(pt.students || 0) || 1
                  return (
                    <li key={p.key} className="flex items-center gap-3">
                      <span className="w-44 shrink-0 text-[13px] font-extrabold" style={{ color: p.color }}>{p.name}</span>
                      <span className="h-3 flex-1 overflow-hidden rounded-full bg-panel-2"><span className="block h-full rounded-full" style={{ width: `${(n / all) * 100}%`, background: p.color }} /></span>
                      <span className="w-14 text-right text-[13px] font-extrabold text-paper">{n}/{pt.students || 0}</span>
                    </li>
                  )
                })}
              </ul>
            </section>
          </div>

          <section className="rounded-[24px] border border-line bg-panel p-4 sm:p-5">
            <p className="font-brand text-[18px] font-semibold text-accent">Whole course map</p>
            <p className="text-sm font-semibold text-paper-dim">Each square is one lesson. Colour shows the overall band.</p>
            <div className="mt-3 overflow-x-auto">
              <table className="min-w-[900px] table-fixed border-separate border-spacing-y-1 text-sm">
                <thead>
                  <tr>
                    <th scope="col" className="w-44 text-left text-xs font-extrabold text-paper-dim">Student</th>
                    {Array.from({ length: 20 }, (_, i) => (
                      <th key={i} scope="col" className="w-9 text-center text-[11px] font-extrabold text-paper-dim">{i + 1}</th>
                    ))}
                    <th scope="col" className="w-14 text-center text-xs font-extrabold text-paper-dim">Stars</th>
                  </tr>
                </thead>
                <tbody>
                  {students.map((s) => (
                    <tr key={s.student_id}>
                      <th scope="row" className="text-left font-extrabold text-paper">
                        <span className="mr-2 inline-block h-2.5 w-2.5 rounded-full align-middle" style={{ background: s.behind ? '#b23a48' : '#1e9e9a' }} />
                        {s.name || 'Student'}
                      </th>
                      {(s.cells || []).map((c) => {
                        const l = cellLook(c)
                        return (
                          <td key={c.no} className="px-[1.5px]">
                            <span
                              title={`${s.name}, lesson ${c.no}: ${TITLE[c.state]}${c.band != null ? `, band ${bandText(c.band)}` : ''}`}
                              className="flex h-7 items-center justify-center rounded-[7px] text-[10.5px] font-extrabold"
                              style={{ background: l.bg, color: l.fg, boxShadow: l.ring ? 'inset 0 0 0 2px #2456b0' : 'none' }}
                            >
                              {l.t}
                            </span>
                          </td>
                        )
                      })}
                      <td className="text-center font-extrabold text-amber">{s.stars}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs font-bold text-paper-dim">
              <span>Gold: band 7.5 or higher</span><span>Blue: finished</span><span>Light blue: started</span><span>Red ×: not started</span><span>Grey: not open yet</span>
            </p>
          </section>
        </>
      )}
    </div>
  )
}
