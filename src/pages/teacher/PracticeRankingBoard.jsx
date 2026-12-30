import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabaseClient'
import { LevelPill } from '../../components/practice/Ranking'

/* Teacher: who practises hard in the Practice Bank (migration_182). Server-checked work only. */
export default function PracticeRankingBoard() {
  const [period, setPeriod] = useState('week')
  const [group, setGroup] = useState('')
  const [groups, setGroups] = useState([])
  const [rows, setRows] = useState(null)
  const [err, setErr] = useState('')

  useEffect(() => {
    supabase.from('groups').select('id, name').order('name').then(({ data }) => setGroups(data || []))
  }, [])
  useEffect(() => {
    let off = false
    setRows(null)
    setErr('')
    supabase.rpc('gym_teacher_board', { p_period: period, p_group: group || null }).then(({ data, error }) => {
      if (off) return
      if (error) setErr(/does not exist|schema cache/i.test(error.message) ? 'The ranking needs migration_182 first.' : error.message)
      else setRows(data || [])
    })
    return () => { off = true }
  }, [period, group])

  const sel = 'h-10 rounded-[14px] border border-line bg-panel px-3 text-sm font-bold text-paper'
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <select className={sel} value={period} onChange={(e) => setPeriod(e.target.value)} aria-label="Period">
          <option value="week">This week</option><option value="month">This month</option><option value="all">All time</option>
        </select>
        <select className={sel} value={group} onChange={(e) => setGroup(e.target.value)} aria-label="Group">
          <option value="">All students</option>
          {groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
        </select>
        <p className="min-w-[240px] flex-1 text-xs font-semibold text-paper-dim">
          Practice Bank points: Reading, Listening, Grammar and Vocabulary pages marked by the server (up to 10 the first time, 120 a day at most) and Writing or Speaking checked by the AI.
        </p>
      </div>
      {err && <p className="rounded-[14px] bg-urgent-tint p-4 text-sm font-bold">{err}</p>}
      {!err && !rows && <p className="text-sm font-bold text-paper-dim">Loading…</p>}
      {rows && (
        <div className="overflow-x-auto rounded-[20px] border border-line bg-panel">
          <table className="w-full min-w-[680px] text-left text-sm">
            <thead><tr className="text-xs font-extrabold uppercase tracking-wide text-paper-dim">
              {['#', 'Student', 'Points', 'Pages', 'AI checks', 'Active days', 'Streak', 'Last practice', 'Level'].map((h) => <th key={h} className="px-3 py-3">{h}</th>)}
            </tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.student_id} className="border-t border-line">
                  <td className="px-3 py-2.5 font-black text-paper-dim">{r.rank}</td>
                  <td className="px-3 py-2.5 font-extrabold text-paper">{r.name}</td>
                  <td className="px-3 py-2.5 font-brand text-base font-bold text-paper">{r.points}</td>
                  <td className="px-3 py-2.5">{r.pages}</td>
                  <td className="px-3 py-2.5">{r.checks}</td>
                  <td className="px-3 py-2.5">{r.active_days}</td>
                  <td className="px-3 py-2.5">{r.streak ? `${r.streak} ${r.streak === 1 ? 'day' : 'days'}` : '–'}</td>
                  <td className="px-3 py-2.5 text-paper-dim">{r.last_day || '–'}</td>
                  <td className="px-3 py-2.5"><LevelPill level={r.level} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
