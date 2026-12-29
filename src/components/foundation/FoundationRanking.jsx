import { useEffect, useMemo, useState } from 'react'
import { loadBoard, loadProgress, rpc } from '../../lib/fcourse'

/*
 * FOUNDATION: My progress and ranking (29 Dec 2026, Command 8e, design picture 04).
 * Header with the student's place, podium, group ranking (top 12 + own row), My course ring,
 * stars from the last 10 lessons, skills so far and badges. Ranking counts stars EARNED
 * (spending in the Buddy corner never lowers it). Names: first name + first letter of the surname.
 */
const AV = ['#2456b0', '#13877c', '#a8550f', '#7a3fc0', '#b8304f', '#4d6b1a']
const SK = {
  listening: { label: 'Listening', bar: 'bg-listening', text: 'text-listening', parts: ['listen', 'lb_listen'] },
  reading: { label: 'Reading', bar: 'bg-reading', text: 'text-reading', parts: ['read', 'lb_read'] },
  writing: { label: 'Writing', bar: 'bg-writing', text: 'text-writing', parts: ['write', 't1', 't1intro', 't1ov', 'script', 'translation'] },
  speaking: { label: 'Speaking', bar: 'bg-speaking', text: 'text-speaking', parts: ['speak', 'art'] },
}
const MONTHS = ['The Meadow', 'The Forest', 'The Hills']
const pctOf = (p) => (p.pct != null ? Number(p.pct) : p.band != null ? Math.round((Number(p.band) / 9) * 100) : null)

function Avatar({ name, i, size = 40, ring }) {
  return (
    <span className="grid shrink-0 place-items-center rounded-full font-brand font-semibold text-white"
      style={{ width: size, height: size, background: AV[i % AV.length], fontSize: size * 0.42, boxShadow: ring ? `0 0 0 4px ${ring}` : undefined }}>
      {(name || '?').trim().charAt(0).toUpperCase()}
    </span>
  )
}

function Card({ title, right, children, className = '' }) {
  return (
    <section className={`rounded-[20px] border border-line bg-panel p-5 shadow-sm sm:p-7 ${className}`}>
      {(title || right) && (
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
          {title && <h2 className="font-brand text-[19px] font-semibold">{title}</h2>}
          {right && <span className="text-[13px] font-semibold text-mist">{right}</span>}
        </div>
      )}
      {children}
    </section>
  )
}

export default function FoundationRanking({ name = '', onBack }) {
  const [prog, setProg] = useState(null)
  const [board, setBoard] = useState(null)
  const [extra, setExtra] = useState(null)
  const [err, setErr] = useState('')
  useEffect(() => {
    Promise.all([loadProgress(), loadBoard()]).then(([p, b]) => { setProg(p); setBoard(b) }, (e) => setErr(e.message))
    rpc('foundation_rank_extra').then(setExtra, () => setExtra(null))
  }, [])

  const d = useMemo(() => {
    if (!prog || !board) return null
    const lessons = prog.lessons || []
    const join = lessons.find((l) => l.state !== 'catchup')?.lesson || 1
    const mine = lessons.filter((l) => l.lesson >= join)
    const fin = mine.filter((l) => l.finished)
    const me = board.find((r) => r.is_me) || null
    const idx = new Map(board.map((r, i) => [r.student_id, i]))
    const above = me ? board.filter((r) => r.points_all > me.points_all).sort((a, b) => a.points_all - b.points_all)[0] : null
    const before = extra?.week_ago?.find((r) => r.student_id === me?.student_id)?.rank
    const climbed = before && me ? before - me.rank_all : 0
    // lessons on time in a row, counted back from the latest finished lesson
    let streak = 0
    for (const l of [...fin].sort((a, b) => b.lesson - a.lesson)) { if (l.late) break; streak++ }
    // last 10 lessons that are open (finished or not)
    const open = mine.filter((l) => l.state !== 'locked').sort((a, b) => a.lesson - b.lesson).slice(-10)
    // skills
    const parts = prog.parts || []
    const skills = Object.entries(SK).map(([k, s]) => {
      const rows = parts.filter((p) => s.parts.includes(p.part) && pctOf(p) != null)
      const pct = rows.length ? Math.round(rows.reduce((a, p) => a + pctOf(p), 0) / rows.length) : null
      const tries = rows.reduce((a, p) => a + (p.attempts || 0), 0)
      return { k, ...s, pct, tries, n: new Set(rows.map((p) => p.lesson)).size }
    })
    const scored = skills.filter((s) => s.pct != null)
    const best = scored.length ? scored.reduce((a, b) => (b.pct > a.pct ? b : a)) : null
    const weak = scored.length > 1 ? scored.reduce((a, b) => (b.pct < a.pct ? b : a)) : null
    const perfectListen = new Set(parts.filter((p) => p.part === 'listen' && Number(p.pct) >= 100).map((p) => p.lesson)).size
    const months = [1, 2, 3].map((m) => ({ m, done: lessons.filter((l) => l.month === m && l.finished).length, total: lessons.filter((l) => l.month === m).length || 12 }))
    const total = 37 - join
    return { me, idx, above, climbed, streak, open, skills, best, weak, perfectListen, months, fin: fin.length, total, pct: Math.round((fin.length / Math.max(1, total)) * 100), stars: me?.points_all ?? prog.points_total ?? 0 }
  }, [prog, board, extra])

  if (err) return <p className="rounded-[14px] bg-urgent-tint p-3 text-sm font-semibold">{err}</p>
  if (!d) return <p className="text-sm font-semibold text-mist">Loading…</p>

  const top3 = board.slice(0, 3)
  const list = board.slice(0, 12)
  const showMeExtra = d.me && !list.some((r) => r.is_me)
  const maxPts = Math.max(1, ...board.map((r) => r.points_all))
  const gap = d.above && d.me ? d.above.points_all - d.me.points_all + 1 : 0
  const R = 52, C = 2 * Math.PI * R
  const maxBar = Math.max(1, ...d.open.map((l) => l.points || 0))

  return (
    <div className="flex flex-col gap-5 pb-16">
      {/* HEADER */}
      <section className="registan-band rounded-[28px] px-5 pb-6 pt-5 text-white sm:px-8 sm:pb-8">
        {onBack && <button type="button" onClick={onBack} className="focus-ring inline-flex min-h-11 items-center gap-2 text-[15px] font-bold text-white">← Lesson map</button>}
        <div className="mt-1 flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="min-w-0">
            <p className="text-[13px] font-extrabold uppercase tracking-wide text-[#ffd98c]">{extra?.group_name ? `${/^\d+$/.test(extra.group_name) ? 'Group ' : ''}${extra.group_name} · ` : ''}Foundation course</p>
            <h1 className="mt-1 font-brand text-[30px] font-semibold leading-tight text-white sm:text-[40px]">{d.me ? `You are number ${d.me.rank_all}` : 'My progress'}</h1>
            <p className="mt-2 max-w-[560px] text-[16px] font-semibold text-white sm:text-[18px]">
              {d.me && d.me.rank_all === 1 ? <>You are at the top of your group. Keep it up, {name}!</>
                : d.above ? <>Only <b>{gap} stars</b> to pass {d.above.display.split(' ')[0]}. {gap <= 90 ? 'That is about one finished lesson. ' : ''}</> : null}
              {d.climbed > 0 ? <>You climbed <b>{d.climbed} {d.climbed === 1 ? 'place' : 'places'}</b> this week, keep going!</> : d.climbed < 0 ? <>Finish today's lesson to climb back up.</> : null}
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            {[[d.stars.toLocaleString('en-US'), 'stars'], [`${d.fin} / ${d.total}`, 'lessons finished'], [d.streak, 'lessons on time in a row']].map(([v, t]) => (
              <div key={t} className="rounded-[16px] bg-[#0b2a6b]/45 px-4 py-3"><b className="block font-brand text-[22px] font-semibold leading-tight">{v}</b><span className="text-[12.5px] font-bold text-white/90">{t}</span></div>
            ))}
          </div>
        </div>
      </section>

      {/* PODIUM */}
      {top3.length >= 2 && (
        <Card title="Top of the group" right="Updated every time someone finishes a lesson">
          <div className="flex items-end justify-center gap-2 sm:gap-4">
            {[top3[1], top3[0], top3[2]].filter(Boolean).map((r) => {
              const place = r === top3[0] ? 1 : r === top3[1] ? 2 : 3
              const h = { 1: 'h-[150px] sm:h-[200px]', 2: 'h-[110px] sm:h-[160px]', 3: 'h-[90px] sm:h-[130px]' }[place]
              const bg = { 1: 'bg-[linear-gradient(#ebc35a,#dea414)]', 2: 'bg-[linear-gradient(#c3c8d2,#a9b2c2)]', 3: 'bg-[linear-gradient(#d9a072,#c07a3e)]' }[place]
              const ring = { 1: '#e6a33a', 2: '#b7bfcc', 3: '#c98a50' }[place]
              return (
                <div key={r.student_id} className="flex w-[30%] max-w-[210px] flex-col items-center">
                  {place === 1 && <svg viewBox="0 0 40 24" className="mb-1 h-6 w-10" aria-hidden="true"><path d="M2 22 L4 4 L13 13 L20 2 L27 13 L36 4 L38 22Z" fill="#f2b01e" stroke="#b97d0a" strokeWidth="2" strokeLinejoin="round" /></svg>}
                  <Avatar name={r.display} i={d.idx.get(r.student_id)} size={place === 1 ? 60 : 56} ring={ring} />
                  <b className="mt-2 max-w-full truncate text-center text-[14px] sm:text-[15px]">{r.is_me ? `${r.display} (you)` : r.display}</b>
                  <span className="text-[12.5px] font-semibold text-mist">{r.points_all.toLocaleString('en-US')} stars</span>
                  <div className={`mt-2 grid w-full place-items-start justify-center rounded-t-[16px] pt-3 font-brand text-[32px] font-semibold text-white ${h} ${bg}`}>{place}</div>
                </div>
              )
            })}
          </div>
        </Card>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1.35fr_1fr]">
        {/* RANKING */}
        <Card title="Ranking">
          <ol className="flex flex-col gap-1">
            {[...list, ...(showMeExtra ? [d.me] : [])].map((r) => (
              <li key={r.student_id} className={`flex items-center gap-3 rounded-[14px] px-2.5 py-2 ${r.is_me ? 'border-2 border-saffron bg-writing-tint' : ''}`}>
                <span className="w-7 shrink-0 text-center font-brand text-[15px] text-mist">{r.rank_all}</span>
                <Avatar name={r.display} i={d.idx.get(r.student_id)} size={36} />
                <b className="w-[120px] shrink-0 truncate text-[14.5px] sm:w-[150px]">{r.is_me ? `${r.display.split(' ')[0]} (you)` : r.display}</b>
                <span className="hidden h-2.5 flex-1 overflow-hidden rounded-full bg-panel-2 sm:block">
                  <span className={`block h-full rounded-full ${r.is_me ? 'bg-saffron' : r.rank_all <= 3 ? 'bg-brass' : 'bg-brass/45'}`} style={{ width: `${Math.round((r.points_all / maxPts) * 100)}%` }} />
                </span>
                <span className="ml-auto w-14 shrink-0 text-right font-brand text-[13.5px]">{r.points_all.toLocaleString('en-US')}</span>
              </li>
            ))}
          </ol>
          <p className="mt-3 text-[13px] font-semibold text-mist">Students are shown by first name and the first letter of the surname.</p>
        </Card>

        <div className="flex flex-col gap-5">
          {/* MY COURSE */}
          <Card title="My course">
            <div className="flex flex-wrap items-center gap-5">
              <div className="relative h-[130px] w-[130px] shrink-0">
                <svg viewBox="0 0 130 130" className="h-full w-full -rotate-90" aria-hidden="true">
                  <circle cx="65" cy="65" r={R} fill="none" stroke="currentColor" strokeOpacity=".12" strokeWidth="14" />
                  <circle cx="65" cy="65" r={R} fill="none" stroke="#15873f" strokeWidth="14" strokeLinecap="round" strokeDasharray={`${(C * d.pct) / 100} ${C}`} />
                </svg>
                <span className="absolute inset-0 grid place-content-center text-center"><b className="font-brand text-[26px] font-semibold leading-none">{d.pct}%</b><span className="mt-1 text-[12px] font-semibold text-mist">of the course</span></span>
              </div>
              <div className="flex min-w-[180px] flex-1 flex-col gap-3">
                {d.months.map(({ m, done, total }) => (
                  <div key={m}>
                    <div className="flex justify-between text-[13.5px] font-extrabold"><span>Month {m} · {MONTHS[m - 1]}</span><span>{done} / {total}</span></div>
                    <div className="mt-1 h-2.5 overflow-hidden rounded-full bg-panel-2"><div className={`h-full rounded-full ${m === 3 ? 'bg-speaking' : 'bg-[#15873f]'}`} style={{ width: `${Math.max(done ? 4 : 2, Math.round((done / total) * 100))}%` }} /></div>
                  </div>
                ))}
              </div>
            </div>
          </Card>

          {/* LAST 10 LESSONS */}
          <Card title="Stars from my last 10 lessons">
            <div className="flex h-[150px] items-end gap-1.5 sm:gap-2">
              {d.open.map((l) => {
                const notDone = !l.finished
                const v = l.points || 0
                const cls = notDone ? 'bg-coral' : l.late ? 'bg-saffron' : 'bg-[#15873f]'
                return (
                  <div key={l.lesson} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
                    <span className="text-[11.5px] font-extrabold">{notDone ? '–' : v}</span>
                    <span className={`w-full rounded-t-[8px] ${cls}`} style={{ height: notDone ? 6 : `${Math.max(8, Math.round((v / maxBar) * 110))}px` }} />
                    <span className="text-[11.5px] font-bold text-mist">{l.lesson}</span>
                  </div>
                )
              })}
            </div>
            <div className="mt-3 flex flex-wrap gap-4 text-[12.5px] font-bold">
              <span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-full bg-[#15873f]" />On time</span>
              <span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-full bg-saffron" />Late</span>
              <span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-full bg-coral" />Not done yet</span>
            </div>
          </Card>
        </div>
      </div>

      {/* SKILLS */}
      <Card title="My skills so far">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {d.skills.map((s) => (
            <div key={s.k} className="rounded-[16px] bg-panel-2/70 p-4">
              <span className={`text-[14px] font-extrabold ${s.text}`}>{s.label}</span>
              <b className="mt-1 block font-brand text-[28px] font-semibold">{s.pct != null ? `${s.pct}%` : '–'}</b>
              <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-panel"><div className={`h-full rounded-full ${s.bar}`} style={{ width: `${s.pct || 0}%` }} /></div>
              <p className="mt-2 text-[13px] font-semibold text-mist">
                {s.pct == null ? 'Not started yet.' : s === d.best ? `Best skill. ${s.tries} tries over ${s.n} lessons.` : s === d.weak ? `Your next big win: more tries on ${s.label === 'Writing' ? 'Task 1 and the essay' : s.label}.` : `${s.tries} tries over ${s.n} lessons.`}
              </p>
            </div>
          ))}
        </div>
      </Card>

      {/* BADGES */}
      <Card title="Badges">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          {[
            { on: d.fin >= 20, part: false, icon: 'check', t: 'First 20 lessons', s: d.fin >= 20 ? 'Earned' : `${20 - d.fin} lessons to go` },
            { on: d.streak >= 5, part: d.streak > 0 && d.streak < 5, icon: 'bolt', t: 'Five on time in a row', s: d.streak >= 5 ? 'Earned' : d.streak ? `You are on ${d.streak}. ${5 - d.streak} more to earn it` : 'Finish 5 lessons on time in a row' },
            { on: d.perfectListen >= 5, part: d.perfectListen > 0 && d.perfectListen < 5, icon: 'ear', t: 'Perfect Listening', s: `Score 100% in 5 lessons (${Math.min(5, d.perfectListen)} of 5)` },
            { on: d.fin >= d.total, part: false, icon: 'flag', t: 'Finish the course', s: d.fin >= d.total ? 'Earned' : `${d.total - d.fin} lessons to go` },
          ].map((b) => (
            <div key={b.t} className={`flex items-center gap-3.5 rounded-[18px] p-4 ${b.on ? 'bg-reading-tint' : b.part ? 'bg-writing-tint' : 'bg-panel-2/70'}`}>
              <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-full text-white ${b.on ? 'bg-[#15873f]' : b.part ? 'bg-saffron' : 'bg-mist/50'}`}>
                <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  {b.icon === 'check' && <path d="M5 12.5l4.5 4.5L19 7.5" />}
                  {b.icon === 'bolt' && <path d="M13 2L4 14h7l-1 8 9-12h-7z" />}
                  {b.icon === 'ear' && <path d="M4 15v-3a8 8 0 0 1 16 0v3M4 15h3v5H5a1 1 0 0 1-1-1zm16 0h-3v5h2a1 1 0 0 0 1-1z" />}
                  {b.icon === 'flag' && <path d="M5 21V4m0 0h11l-2 4 2 4H5" />}
                </svg>
              </span>
              <span className="min-w-0"><b className="block text-[15px]">{b.t}</b><span className="block text-[13px] font-semibold text-mist">{b.s}</span></span>
            </div>
          ))}
        </div>
      </Card>
    </div>
  )
}
