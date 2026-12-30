import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../../lib/supabaseClient'
import { SkillIcon } from '../../components/SkillArt'
import WeakSpots from '../../components/WeakSpots'
import { tashkentDay } from '../../lib/homeworkTasks'
import { RankCard, useGymMy } from '../../components/practice/Ranking'
import { cleanTitle } from '../../lib/practiceBank'

/*
 * MY PROGRESS — student (2026-11-02).
 * Every scored task done on the site (homework tasks: tests, practice pages,
 * word lists, shadowing; plus Books shelf practice and released mock
 * bands): the last 30 days at a glance, a 10-week chart per skill, weak
 * spots and the latest results.
 */
const SKILLS = {
  reading: { label: 'Reading', color: '#13807c', tint: 'bg-reading-tint', text: 'text-reading', icon: 'reading' },
  listening: { label: 'Listening', color: '#1f4e8c', tint: 'bg-listening-tint', text: 'text-listening', icon: 'listening' },
  writing: { label: 'Writing', color: '#9a5b12', tint: 'bg-writing-tint', text: 'text-writing', icon: 'writing' },
  vocab: { label: 'Words', color: '#8a6100', tint: 'bg-vocab-tint', text: 'text-vocab', icon: 'vocab' },
  speaking: { label: 'Speaking', color: '#6a3f99', tint: 'bg-speaking-tint', text: 'text-speaking', icon: 'speaking' },
}
const DAY = 86400000

function skillOfTask(t) {
  if (!t) return 'reading'
  if (t.kind === 'reading' || t.kind === 'listening') return t.kind
  if (t.kind === 'wordlist') return 'vocab'
  if (t.kind === 'shadowing') return 'speaking'
  if (t.skill === 'listening' || t.skill === 'writing') return t.skill
  return 'reading'
}

export default function MyProgress({ studentId }) {
  const [items, setItems] = useState(null)
  const [mocks, setMocks] = useState([])
  const my = useGymMy(studentId)

  useEffect(() => {
    if (!studentId) return undefined
    let cancelled = false
    ;(async () => {
      const since = new Date(Date.now() - 180 * DAY).toISOString()
      const [att, book, mk, ai] = await Promise.all([
        supabase
          .from('homework_attempts')
          .select('id, task_id, homework_id, attempt_no, submitted_at, score, max_score, band, late')
          .eq('user_id', studentId)
          .not('submitted_at', 'is', null)
          .gte('submitted_at', since)
          .order('submitted_at', { ascending: false })
          .limit(500),
        supabase.from('book_practice').select('material_id, score, max_score, created_at').eq('user_id', studentId).gte('created_at', since).limit(500),
        supabase.from('mock_attempts').select('id, band, submitted_at, released_at, exam_id').eq('user_id', studentId).not('released_at', 'is', null).order('submitted_at', { ascending: false }).limit(20),
        // Practice Bank AI checks of Writing and Speaking (migration_175): one band per task
        supabase.from('practice_ai_checks').select('id, kind, part, band, done_at').eq('student_id', studentId).eq('status', 'done').gte('done_at', since).order('done_at', { ascending: false }).limit(200),
      ])
      const rows = att.data || []
      const taskIds = [...new Set(rows.map((r) => r.task_id).filter(Boolean))]
      const hwIds = [...new Set(rows.map((r) => r.homework_id).filter(Boolean))]
      const matIds = [...new Set((book.data || []).map((b) => b.material_id))]
      const [tasks, hws, mats, bank] = await Promise.all([
        taskIds.length ? supabase.from('homework_tasks').select('*').in('id', taskIds) : { data: [] },
        hwIds.length ? supabase.from('homeworks').select('id, title').in('id', hwIds) : { data: [] },
        matIds.length ? supabase.from('materials').select('id, title, skill').in('id', matIds) : { data: [] },
        matIds.length ? supabase.from('practice_items').select('id, title, box').in('id', matIds) : { data: [] },
      ])
      if (cancelled) return
      const taskById = Object.fromEntries((tasks.data || []).map((t) => [t.id, t]))
      const hwById = Object.fromEntries((hws.data || []).map((h) => [h.id, h]))
      const matById = Object.fromEntries((mats.data || []).map((m) => [m.id, m]))
      const bankById = Object.fromEntries((bank.data || []).map((m) => [m.id, m]))
      const BOX_SKILL = { reading: 'reading', listening: 'listening', writing: 'writing', speaking: 'speaking', vocabulary: 'vocab', grammar: 'vocab' }
      const list = [
        ...rows.map((r) => {
          const t = taskById[r.task_id]
          return {
            id: r.id,
            at: r.submitted_at,
            skill: skillOfTask(t),
            title: t?.title || hwById[r.homework_id]?.title || 'Homework test',
            where: hwById[r.homework_id]?.title || 'Homework',
            score: r.score,
            max: r.max_score,
            band: r.band,
            retake: (r.attempt_no || 1) > 1,
          }
        }),
        ...(book.data || []).map((b, i) => {
          const p = bankById[b.material_id]
          return {
            id: `b${i}`,
            at: b.created_at,
            skill: p ? BOX_SKILL[p.box] || 'reading' : matById[b.material_id]?.skill === 'listening' ? 'listening' : 'reading',
            title: p ? cleanTitle(p.title) : matById[b.material_id]?.title || 'Books shelf',
            where: p ? 'Practice Bank' : 'Books shelf',
            score: b.score,
            max: b.max_score,
          }
        }),
        ...(ai.data || []).map((c) => ({
          id: `ai${c.id}`,
          at: c.done_at,
          skill: c.kind === 'speaking' ? 'speaking' : 'writing',
          title: c.kind === 'speaking' ? `Speaking Part ${c.part || ''}`.trim() : c.kind === 'task1' ? 'Writing Task 1' : 'Writing Task 2',
          where: 'Practice Bank · AI check',
          score: c.band != null ? Number(c.band) : null,
          max: c.band != null ? 9 : null,
          band: c.band,
        })),
      ].sort((a, b) => new Date(b.at) - new Date(a.at))
      setItems(list)
      setMocks((mk.data || []).filter((m) => m.band != null))
    })()
    return () => {
      cancelled = true
    }
  }, [studentId])

  const view = useMemo(() => {
    if (!items) return null
    const now = Date.now()
    const scored = items.filter((i) => i.score != null && i.max > 0)
    const pct = (i) => (100 * i.score) / i.max
    const avg = (arr) => (arr.length ? Math.round(arr.reduce((s, i) => s + pct(i), 0) / arr.length) : null)
    const last30 = scored.filter((i) => now - new Date(i.at) < 30 * DAY)
    const prev30 = scored.filter((i) => now - new Date(i.at) >= 30 * DAY && now - new Date(i.at) < 60 * DAY)
    // Days in a row with at least one task (today or yesterday to count).
    const days = new Set(items.map((i) => tashkentDay(new Date(i.at))))
    let streak = 0
    const d = new Date()
    if (!days.has(tashkentDay(d))) d.setDate(d.getDate() - 1)
    while (days.has(tashkentDay(d))) {
      streak += 1
      d.setDate(d.getDate() - 1)
    }
    // 10 weeks, Monday-based, oldest first.
    const monday = new Date()
    monday.setHours(0, 0, 0, 0)
    monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7))
    const weeks = Array.from({ length: 10 }, (_, k) => new Date(monday.getTime() - (9 - k) * 7 * DAY))
    const series = Object.keys(SKILLS)
      .map((k) => {
        const pts = weeks.map((w) => {
          const inWeek = scored.filter((i) => i.skill === k && new Date(i.at) >= w && new Date(i.at) < new Date(w.getTime() + 7 * DAY))
          return avg(inWeek)
        })
        return { k, pts }
      })
      .filter((s) => s.pts.some((p) => p != null))
    const bySkill = Object.keys(SKILLS)
      .map((k) => {
        const mine = scored.filter((i) => i.skill === k)
        return { k, n: mine.length, avg: avg(mine), recent: avg(mine.slice(0, 5)) }
      })
      .filter((s) => s.n > 0)
    return { done30: items.filter((i) => now - new Date(i.at) < 30 * DAY).length, avg30: avg(last30), avgPrev: avg(prev30), streak, weeks, series, bySkill, best: [...bySkill].sort((a, b) => (b.avg ?? 0) - (a.avg ?? 0))[0] }
  }, [items])

  if (!view) return <p className="text-sm font-semibold text-mist">Loading…</p>

  const trend = view.avg30 != null && view.avgPrev != null ? view.avg30 - view.avgPrev : null

  return (
    <div className="flex flex-col gap-5">
      {/* Practice points (30 Dec): the same level, week points, rank and streak as the Practice Bank */}
      <RankCard my={my} />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Tile label="Tasks in 30 days" value={view.done30} />
        <Tile
          label="Average score · 30 days"
          value={view.avg30 != null ? `${view.avg30}%` : '—'}
          sub={trend == null ? null : trend === 0 ? 'same as the month before' : `${trend > 0 ? '▲' : '▼'} ${Math.abs(trend)}% vs the month before`}
          subTone={trend > 0 ? 'text-sage' : trend < 0 ? 'text-coral' : 'text-mist'}
        />
        <Tile label="Days in a row" value={view.streak} sub={view.streak ? 'keep it going' : 'do one task today'} />
        <Tile label="Strongest" value={view.best ? SKILLS[view.best.k].label : '—'} sub={view.best ? `${view.best.avg}% average` : 'no scores yet'} />
      </div>

      <BandProgress studentId={studentId} />

      <section className="flex flex-col gap-3 rounded-[20px] border border-line bg-panel p-5">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="mr-auto font-brand text-[18px] font-semibold text-paper">Last 10 weeks</h2>
          {view.series.map((s) => (
            <span key={s.k} className="flex items-center gap-1.5 text-[12px] font-extrabold text-paper-dim">
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: SKILLS[s.k].color }} />
              {SKILLS[s.k].label}
            </span>
          ))}
        </div>
        {view.series.length ? <Chart weeks={view.weeks} series={view.series} /> : <p className="rounded-[14px] bg-panel-2/60 px-4 py-6 text-center text-sm font-semibold text-mist">Your scores will appear here after your first tasks.</p>}
      </section>

      {view.bySkill.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {view.bySkill.map((s) => {
            const look = SKILLS[s.k]
            return (
              <div key={s.k} className={`flex items-center gap-4 rounded-[20px] px-4 py-4 ${look.tint}`}>
                <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-white/70 ${look.text}`}>
                  <SkillIcon skill={look.icon} className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <p className={`text-[13px] font-extrabold ${look.text}`}>{look.label}</p>
                  <p className="font-brand text-[24px] font-semibold leading-none text-paper">{s.avg}%</p>
                  <p className="text-[12px] font-bold text-paper-dim">{s.n} tasks · last 5: {s.recent}%</p>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {mocks.length > 0 && (
        <section className="flex flex-wrap items-center gap-2 rounded-[20px] border border-line bg-panel p-4">
          <span className="text-sm font-extrabold text-paper-dim">Mock test bands:</span>
          {mocks.map((m) => (
            <span key={m.id} className="rounded-xl bg-panel-2 px-2.5 py-1 text-[13px] font-extrabold text-paper">
              {Number(m.band).toFixed(1)} · {new Date(m.submitted_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}
            </span>
          ))}
        </section>
      )}

      <WeakSpots userId={studentId} title="My weak spots" compact />

      <section className="flex flex-col gap-2 rounded-[20px] border border-line bg-panel p-5">
        <h2 className="font-brand text-[18px] font-semibold text-paper">Latest results</h2>
        {items.length === 0 ? (
          <p className="text-sm font-semibold text-mist">Nothing yet. Your practice and homework will show up here.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-line">
            {items.slice(0, 25).map((i) => {
              const look = SKILLS[i.skill]
              const p = i.score != null && i.max > 0 ? Math.round((100 * i.score) / i.max) : null
              return (
                <li key={i.id} className="flex items-center gap-3 py-2.5">
                  <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ${look.tint} ${look.text}`}>
                    <SkillIcon skill={look.icon} className="h-4 w-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-extrabold text-paper">{i.title}</span>
                    <span className="block truncate text-[12px] font-bold text-mist">
                      {new Date(i.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })} · {i.where}
                      {i.retake ? ' · retake' : ''}
                    </span>
                  </span>
                  <span className={`shrink-0 rounded-xl px-2.5 py-1 text-[13px] font-extrabold ${p == null ? 'bg-panel-2 text-mist' : p >= 75 ? 'bg-sage/15 text-sage' : p >= 55 ? 'bg-saffron/20 text-brass' : 'bg-urgent-tint text-coral'}`}>
                    {p == null ? 'Done' : String(i.id).startsWith('ai') ? `Band ${Number(i.band).toFixed(1)}` : `${i.score}/${i.max}${i.band ? ` · ${Number(i.band).toFixed(1)}` : ''}`}
                  </span>
                </li>
              )
            })}
          </ul>
        )}
      </section>
    </div>
  )
}

function Tile({ label, value, sub, subTone = 'text-mist' }) {
  return (
    <div className="flex flex-col gap-1 rounded-[20px] border border-line bg-panel px-4 py-4">
      <span className="text-[12px] font-extrabold text-mist">{label}</span>
      <span className="font-brand text-[28px] font-semibold leading-none text-paper">{value}</span>
      {sub && <span className={`text-[12px] font-bold ${subTone}`}>{sub}</span>}
    </div>
  )
}

// Weekly average per skill: one line each, 0–100%.
function Chart({ weeks, series }) {
  const W = 520, H = 210, L = 30, R = 12, T = 10, B = 26
  const x = (k) => L + (k * (W - L - R)) / (weeks.length - 1)
  const y = (v) => T + ((100 - v) * (H - T - B)) / 100
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="mx-auto h-auto w-full max-w-2xl" role="img" aria-label="Weekly average score by skill">
      {[0, 25, 50, 75, 100].map((v) => (
        <g key={v}>
          <line x1={L} x2={W - R} y1={y(v)} y2={y(v)} stroke="currentColor" className="text-line" strokeWidth="1" />
          <text x={L - 6} y={y(v) + 4} textAnchor="end" fontSize="12" fill="currentColor" className="text-mist">{v}</text>
        </g>
      ))}
      {weeks.map((w, k) =>
        k % 2 === 1 || k === weeks.length - 1 ? (
          <text key={k} x={x(k)} y={H - 6} textAnchor={k === weeks.length - 1 ? "end" : "middle"} fontSize="12" fill="currentColor" className="text-mist">
            {w.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}
          </text>
        ) : null
      )}
      {series.map((s) => {
        const color = SKILLS[s.k].color
        const segs = []
        let cur = []
        s.pts.forEach((v, k) => {
          if (v == null) {
            if (cur.length) segs.push(cur)
            cur = []
          } else cur.push([x(k), y(v)])
        })
        if (cur.length) segs.push(cur)
        return (
          <g key={s.k}>
            {segs.map((seg, i) => (
              <polyline key={i} points={seg.map((p) => p.join(',')).join(' ')} fill="none" stroke={color} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
            ))}
            {s.pts.map((v, k) => (v == null ? null : <circle key={k} cx={x(k)} cy={y(v)} r="3.5" fill={color} />))}
          </g>
        )
      })}
    </svg>
  )
}

/*
 * Writing and Speaking bands over time (2026-11-05): every marked
 * Writing page / Speaking test homework (Mr Ikromov's band if he gave
 * one, otherwise the AI's), the latest band, the trend and the criterion
 * to work on (lowest average over the last five).
 */
const BAND_SKILLS = [
  { k: 'writing', label: 'Writing', color: '#9a5b12', tint: 'bg-writing-tint', text: 'text-writing' },
  { k: 'speaking', label: 'Speaking', color: '#6a3f99', tint: 'bg-speaking-tint', text: 'text-speaking' },
]

function BandProgress({ studentId }) {
  const [rows, setRows] = useState(null)
  useEffect(() => {
    if (!studentId) return undefined
    let cancelled = false
    ;(async () => {
      const { data, error } = await supabase
        .from('homework_attempts')
        .select('id, task_id, attempt_no, submitted_at, band, criteria:results->ai->criteria')
        .eq('user_id', studentId)
        .not('submitted_at', 'is', null)
        .not('band', 'is', null)
        .is('score', null)
        .order('submitted_at', { ascending: true })
        .limit(200)
      if (cancelled || error || !data?.length) return setRows([])
      const ids = [...new Set(data.map((r) => r.task_id))]
      const { data: tasks } = await supabase.from('homework_tasks').select('id, kind, html_url, title').in('id', ids)
      if (cancelled) return
      const byId = Object.fromEntries((tasks || []).map((t) => [t.id, t]))
      setRows(
        data
          .map((r) => {
            const t = byId[r.task_id]
            const url = t?.html_url || ''
            const k = /^speaking:/.test(url) ? 'speaking' : /\/writing\//.test(url) ? 'writing' : null
            return k ? { ...r, k, title: t?.title || '' } : null
          })
          .filter(Boolean)
      )
    })()
    return () => {
      cancelled = true
    }
  }, [studentId])

  if (!rows || !rows.length) return null

  return (
    <section className="grid gap-3 md:grid-cols-2">
      {BAND_SKILLS.map((sk) => {
        const list = rows.filter((r) => r.k === sk.k)
        if (!list.length) {
          return (
            <div key={sk.k} className="flex flex-col justify-center gap-1 rounded-[20px] border border-dashed border-line bg-panel p-5">
              <p className={`font-brand text-[17px] font-semibold ${sk.text}`}>{sk.label} band</p>
              <p className="text-sm font-semibold text-mist">No marked {sk.label.toLowerCase()} homework yet.</p>
            </div>
          )
        }
        const bands = list.map((r) => Number(r.band))
        const latest = bands[bands.length - 1]
        const last5 = list.slice(-5)
        const avg5 = Math.round((last5.reduce((n, r) => n + Number(r.band), 0) / last5.length) * 2) / 2
        const prev = bands.length > 1 ? bands[bands.length - 2] : null
        // Lowest criterion over the last five marked tries.
        const crit = {}
        last5.forEach((r) => (Array.isArray(r.criteria) ? r.criteria : []).forEach((c) => {
          if (!c?.name || !Number.isFinite(Number(c.band))) return
          ;(crit[c.name] = crit[c.name] || []).push(Number(c.band))
        }))
        const weakest = Object.entries(crit)
          .map(([name, b]) => ({ name, avg: b.reduce((x, y) => x + y, 0) / b.length }))
          .sort((a, b) => a.avg - b.avg)[0]
        // Sparkline 0..9.
        const pts = bands.slice(-12)
        const W = 480
        const H = 64
        const lo = Math.max(0, Math.min(...pts) - 0.5)
        const hi = Math.min(9, Math.max(...pts) + 0.5)
        const xy = pts.map((b, i) => [pts.length === 1 ? W / 2 : (i * W) / (pts.length - 1), H - ((b - lo) / Math.max(0.5, hi - lo)) * (H - 8) - 4])
        return (
          <div key={sk.k} className="flex flex-col gap-3 rounded-[20px] border border-line bg-panel p-5">
            <div className="flex items-start gap-3">
              <div className="min-w-0 flex-1">
                <p className={`font-brand text-[17px] font-semibold ${sk.text}`}>{sk.label} band</p>
                <p className="text-[12px] font-bold text-mist">{list.length} marked · average of the last {last5.length}: {avg5.toFixed(1)}</p>
              </div>
              <div className="text-right">
                <p className="font-brand text-[32px] font-semibold leading-none text-paper">{latest.toFixed(1)}</p>
                {prev != null && latest !== prev && (
                  <p className={`text-[12px] font-extrabold ${latest > prev ? 'text-reading' : 'text-coral'}`}>{latest > prev ? '▲' : '▼'} {Math.abs(latest - prev).toFixed(1)} since last</p>
                )}
              </div>
            </div>
            <svg viewBox={`-6 0 ${W + 12} ${H}`} className="h-auto w-full max-h-20" role="img" aria-label={`${sk.label} bands: ${pts.map((b) => b.toFixed(1)).join(', ')}`}>
              <polyline points={xy.map((p) => p.join(',')).join(' ')} fill="none" stroke={sk.color} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
              {xy.map((p, i) => (
                <circle key={i} cx={p[0]} cy={p[1]} r="3.5" fill={sk.color} />
              ))}
            </svg>
            {weakest && (
              <p className={`rounded-[12px] px-3 py-2 text-[13px] font-bold ${sk.tint} text-paper`}>
                Work on: <span className={sk.text}>{weakest.name}</span> <span className="text-mist">(about {(Math.round(weakest.avg * 2) / 2).toFixed(1)})</span>
              </p>
            )}
          </div>
        )
      })}
    </section>
  )
}
