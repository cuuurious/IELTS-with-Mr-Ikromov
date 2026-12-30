import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabaseClient'
import BackButton from '../BackButton'

/*
 * PRACTICE RANKING (2026-12-29). Points, levels, badges and the ranking list. Reads gym_my() and gym_board()
 * (migration_182). Only work the server checked earns points: Reading and Listening pages marked and saved by the
 * server, and Writing / Speaking checked by the AI. A score sent from the browser earns nothing.
 * Before migration_182 runs, gym_my() is missing: the card simply does not show.
 */
export const LEVELS = {
  Bronze: { ink: '#8a5a12', tint: '#f6e7cf', bar: '#c58a2f' },
  Silver: { ink: '#4a5568', tint: '#e8ecf1', bar: '#8d99a8' },
  Gold: { ink: '#8a5a00', tint: '#fff0c4', bar: '#e6a33a' },
  Platinum: { ink: '#0f6f6c', tint: '#d9f2f0', bar: '#1e9e9a' },
}
const PREV = { Bronze: 0, Silver: 300, Gold: 1000, Platinum: 2500 }

export function useGymMy(studentId, refresh = 0) {
  const [my, setMy] = useState(undefined) // undefined = loading, null = not available
  useEffect(() => {
    let off = false
    supabase.rpc('gym_my').then(({ data, error }) => !off && setMy(error ? null : data))
    return () => { off = true }
  }, [studentId, refresh])
  return my
}

export function LevelPill({ level }) {
  const l = LEVELS[level] || LEVELS.Bronze
  return <span className="inline-flex items-center rounded-xl px-2.5 py-1 text-xs font-extrabold" style={{ background: l.tint, color: l.ink }}>{level}</span>
}

const Stat = ({ label, value, sub }) => (
  <div>
    <div className="text-xs font-extrabold uppercase tracking-wide text-mist">{label}</div>
    <div className="mt-1 font-brand text-xl font-bold text-paper">{value} {sub && <span className="text-xs font-bold text-mist">{sub}</span>}</div>
  </div>
)

/** The card at the top of the Practice Bank. */
export function RankCard({ my, onOpen }) {
  if (!my) return null
  const l = LEVELS[my.level] || LEVELS.Bronze
  const from = PREV[my.level] || 0
  const pct = my.next_at ? Math.min(100, Math.round((100 * (my.total - from)) / (my.next_at - from))) : 100
  const g = (my.groups || [])[0]
  // On the ranking page itself the card is only a summary: no button. With 0 points there is no real rank yet.
  const Box = onOpen ? 'button' : 'div'
  const none = !my.total
  return (
    <Box {...(onOpen ? { type: 'button', onClick: onOpen } : {})} className={`relative w-full overflow-hidden rounded-[20px] border border-line bg-panel p-5 text-left shadow-sm ${onOpen ? 'focus-ring transition hover:-translate-y-0.5 hover:shadow-md' : ''}`}>
      <span className="absolute inset-x-0 top-0 h-1.5" style={{ background: l.bar }} aria-hidden="true" />
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <div className="min-w-[150px]">
          <div className="text-xs font-extrabold uppercase tracking-wide text-mist">Your level</div>
          <div className="mt-1 flex items-center gap-2"><LevelPill level={my.level} /><span className="font-brand text-2xl font-bold text-paper">{my.total}</span><span className="text-xs font-bold text-mist">points</span></div>
          <div className="mt-2 h-2 w-40 overflow-hidden rounded-full bg-panel-2"><i className="block h-full rounded-full" style={{ width: `${pct}%`, background: l.bar }} /></div>
          <div className="mt-1 text-[11px] font-bold text-mist">{my.next_at ? `${my.next_at - my.total} points to the next level` : 'Top level reached'}</div>
        </div>
        <Stat label="This week" value={my.week} />
        <Stat label={g ? `Rank in ${g.name}` : 'Rank in school'} value={none ? '–' : g ? `#${g.rank}` : `#${my.school?.rank ?? '–'}`} sub={none ? 'earn points to join' : g ? `of ${g.of}` : `of ${my.school?.of ?? ''}`} />
        <Stat label="Streak" value={`${my.streak} ${my.streak === 1 ? 'day' : 'days'}`} />
        {onOpen && <span className="ml-auto inline-flex h-10 items-center rounded-[14px] bg-[#e6a33a] px-4 text-sm font-extrabold text-[#17213a]">See ranking</span>}
      </div>
    </Box>
  )
}

const Tabs = ({ items, value, onChange, label }) => (
  <div className="inline-flex gap-1 rounded-[14px] bg-panel-2 p-1" role="group" aria-label={label}>
    {items.map(([k, t]) => (
      <button type="button" key={k} onClick={() => onChange(k)} aria-pressed={value === k} className={`h-9 rounded-[12px] px-4 text-sm font-extrabold transition ${value === k ? 'bg-brass text-white shadow-sm' : 'text-mist hover:text-paper'}`}>{t}</button>
    ))}
  </div>
)

const MEDAL = ['bg-[#fff0c4] text-[#8a5a00]', 'bg-[#e8ecf1] text-[#4a5568]', 'bg-[#f6e7cf] text-[#8a5a12]']

/** The ranking page inside the Practice Bank. */
export default function RankingPage({ my, onBack }) {
  const groups = my?.groups || []
  const [period, setPeriod] = useState('week')
  const [scope, setScope] = useState(groups.length ? 'group' : 'school')
  const [gid, setGid] = useState(groups[0]?.group_id || null)
  const [rows, setRows] = useState(null)
  const [err, setErr] = useState('')
  const firstGroup = groups[0]?.group_id || null
  useEffect(() => { // the card may still be loading when the page opens: start on "My group" once it is known
    if (firstGroup && !gid) { setGid(firstGroup); setScope('group') }
  }, [firstGroup]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    let off = false
    setRows(null)
    setErr('')
    supabase.rpc('gym_board', { p_period: period, p_scope: scope, p_group: scope === 'group' ? gid : null }).then(({ data, error }) => {
      if (off) return
      if (error) setErr('The ranking could not load. Try again in a minute.')
      else setRows(data || [])
    })
    return () => { off = true }
  }, [period, scope, gid])

  const maxDay = Math.max(10, ...(my?.days || []).map((d) => d.points))
  return (
    <div className="flex flex-col gap-5 pb-16">
      <div className="flex flex-wrap items-center gap-3">
        <BackButton onClick={onBack} />
        <div className="min-w-0 flex-1">
          <h2 className="font-brand text-xl font-bold text-paper">Practice ranking</h2>
          <p className="text-xs font-semibold text-mist">Points for Reading, Listening, Grammar and Vocabulary pages, and for Writing and Speaking checked by the AI.</p>
        </div>
      </div>

      <RankCard my={my} />
      <SkillSplit period={period} />

      <div className="flex flex-wrap items-center gap-3">
        <Tabs label="Period" items={[['week', 'This week'], ['month', 'This month'], ['all', 'All time']]} value={period} onChange={setPeriod} />
        <Tabs label="Who" items={[...(groups.length ? [['group', 'My group']] : []), ['school', 'Whole school']]} value={scope} onChange={setScope} />
        {scope === 'group' && groups.length > 1 && (
          <select value={gid || ''} onChange={(e) => setGid(e.target.value)} aria-label="Group" className="h-10 rounded-[14px] border border-line bg-panel px-3 text-sm font-bold text-paper">
            {groups.map((g) => <option key={g.group_id} value={g.group_id}>{g.name}</option>)}
          </select>
        )}
      </div>

      <div className="overflow-hidden rounded-[20px] border border-line bg-panel shadow-sm">
        {err && <p className="p-5 text-sm font-bold text-urgent">{err}</p>}
        {!err && !rows && <p className="p-5 text-sm font-bold text-mist">Loading…</p>}
        {rows && rows.length === 0 && <p className="p-5 text-sm font-bold text-mist">Nobody has points yet. Be the first.</p>}
        {rows && rows.map((r, i) => {
          const gap = i > 0 && r.rank > rows[i - 1].rank + 1
          return (
            <div key={`${r.rank}-${r.name}-${i}`}>
              {gap && <div className="border-t border-dashed border-line py-1 text-center text-xs font-bold text-mist">…</div>}
              <div className={`flex items-center gap-3 border-t border-line px-4 py-3 ${i === 0 ? 'border-t-0' : ''} ${r.is_me ? 'bg-brass/10' : ''}`}>
                <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-sm font-black ${MEDAL[r.rank - 1] || 'bg-panel-2 text-mist'}`}>{r.rank}</span>
                <span className="min-w-0 flex-1 truncate text-sm font-extrabold text-paper">{r.name}{r.is_me && <span className="ml-2 text-xs font-bold text-brass">you</span>}</span>
                <LevelPill level={r.level} />
                {r.streak > 1 && <span className="hidden text-xs font-extrabold text-[#8a5a00] sm:inline">{r.streak} days</span>}
                <span className="w-16 text-right font-brand text-lg font-bold text-paper">{r.points}</span>
              </div>
            </div>
          )
        })}
      </div>

      {my && (
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="rounded-[20px] border border-line bg-panel p-5 shadow-sm">
            <h3 className="text-sm font-extrabold text-paper">Your last 14 days</h3>
            <div className="mt-3 flex h-32 gap-1.5" role="img" aria-label="Points per day, last 14 days">
              {(my.days || []).map((d) => (
                <div key={d.day} className="flex h-full flex-1 flex-col" title={`${d.day}: ${d.points} points`}>
                  <div className="flex flex-1 items-end"><i className={`block w-full rounded-t-md ${d.points ? 'bg-brass' : 'bg-panel-2'}`} style={{ height: `${Math.max(4, (100 * d.points) / maxDay)}%` }} /></div>
                  <span className="mt-1 text-center text-[10px] font-bold text-mist">{Number(String(d.day).slice(8, 10))}</span>
                </div>
              ))}
            </div>
          </div>
          <div className="rounded-[20px] border border-line bg-panel p-5 shadow-sm">
            <h3 className="text-sm font-extrabold text-paper">Badges <span className="font-bold text-mist">{(my.badges || []).filter((b) => b.earned).length} / {(my.badges || []).length}</span></h3>
            <div className="mt-3 flex flex-wrap gap-2">
              {(my.badges || []).map((b) => (
                <span key={b.key} title={b.hint} className={`rounded-xl px-3 py-1.5 text-xs font-extrabold ${b.earned ? 'bg-[#fff0c4] text-[#8a5a00]' : 'bg-panel-2 text-mist'}`}>{b.earned ? '★ ' : ''}{b.title}</span>
              ))}
            </div>
          </div>
        </div>
      )}

      <div className="rounded-[20px] bg-panel-2 p-5 text-sm font-semibold leading-relaxed text-paper">
        <b>How points work.</b> A Reading, Listening, Grammar or Vocabulary page gives up to 10 points the first time you check it: 10 for every answer right,
        5 for half. At most 120 page points a day. Writing or Speaking checked by the AI: 9 points for band 5, 12 for band 6, 15 for band 7,
        18 for band 8. Levels: Silver 300, Gold 1000, Platinum 2500 points. The week starts on Monday.
      </div>
    </div>
  )
}

// Where the points come from, by skill (migration_201). Hidden until it is run or while there are no points.
const SPLIT = [['reading', 'Reading', 'bg-reading'], ['listening', 'Listening', 'bg-listening'], ['grammar', 'Grammar', 'bg-brass'], ['vocabulary', 'Vocabulary', 'bg-vocab'], ['writing', 'Writing', 'bg-writing'], ['speaking', 'Speaking', 'bg-speaking']]
function SkillSplit({ period }) {
  const [split, setSplit] = useState(null)
  useEffect(() => {
    let off = false
    supabase.rpc('gym_my_split', { p_period: period }).then(({ data, error }) => !off && setSplit(error ? null : data || {}))
    return () => { off = true }
  }, [period])
  const total = split ? SPLIT.reduce((n, [k]) => n + (split[k] || 0), 0) : 0
  if (!total) return null
  return (
    <div className="rounded-[20px] border border-line bg-panel p-5 shadow-sm">
      <h3 className="text-sm font-extrabold text-paper">Where your points come from</h3>
      <div className="mt-3 flex h-3 overflow-hidden rounded-full bg-panel-2" role="img" aria-label={SPLIT.map(([k, l]) => `${l} ${split[k] || 0}`).join(', ')}>
        {SPLIT.filter(([k]) => split[k]).map(([k, , c]) => <i key={k} className={`block h-full ${c}`} style={{ width: `${(100 * split[k]) / total}%` }} />)}
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {SPLIT.map(([k, l, c]) => (
          <span key={k} className={`inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1 text-xs font-extrabold ${split[k] ? 'bg-panel-2 text-paper' : 'bg-panel-2 text-mist'}`}>
            <i className={`h-2 w-2 rounded-full ${c}`} />{l} <b>{split[k] || 0}</b>
          </span>
        ))}
      </div>
    </div>
  )
}