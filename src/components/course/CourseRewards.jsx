import { useCallback, useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { supabase } from '../../lib/supabaseClient'
import { BADGES, REASON, letterSeen, loadBoard } from '../../lib/pcourseGame'

/*
 * Intensive IELTS, student side: points, streak, badges, stars, letters and the leaderboard (2026-12-19).
 * Other students are shown only through pcourse_board(): name, points, rank, streak, badges and stars.
 */
export function Flame({ className = 'h-5 w-5' }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
      <path d="M12.6 2.2c.5 3.2-1 4.9-2.6 6.6C8.300 10.600 6.500 12.400 6.500 15.300a5.700 5.700 0 0 0 11.400.1c0-2.200-.9-3.700-1.900-5-.2 1.200-.7 2-1.600 2.500.5-3.800-.6-8-1.800-10.700z" />
    </svg>
  )
}
export function Star({ className = 'h-5 w-5', hollow = false }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill={hollow ? 'none' : 'currentColor'} stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 3l2.700 5.700 6.200.8-4.500 4.300 1.100 6.200L12 17l-5.500 3 1.100-6.200L3.100 9.500l6.200-.8z" />
    </svg>
  )
}

const VIEWS = [
  ['all', 'Whole course'],
  ['group', 'My group'],
  ['today', 'Today'],
  ['week', 'This week'],
]
const pill = (on) => `focus-ring h-10 shrink-0 rounded-[12px] px-4 text-sm font-extrabold ${on ? 'bg-brass text-onbrass' : 'bg-panel-2 text-paper ring-1 ring-inset ring-line'}`

export default function CourseRewards({ studentId, rewards }) {
  const [open, setOpen] = useState('')
  const [letter, setLetter] = useState(null)
  const fresh = (rewards?.letters || []).find((l) => !l.seen)
  // A new letter opens by itself, once.
  useEffect(() => {
    if (fresh) setLetter(fresh)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fresh?.key])
  if (!rewards) return null
  const stars = rewards.stars || []
  const letters = rewards.letters || []
  const confirmed = stars.filter((s) => s.status === 'confirmed').length
  const toggle = (k) => setOpen((o) => (o === k ? '' : k))

  return (
    <section className="rounded-[20px] border border-line bg-panel p-4 sm:p-5" aria-label="My points">
      <dl className="grid grid-cols-3 gap-2 text-center">
        <div className="rounded-[16px] bg-panel-2 px-2 py-3">
          <dd className="font-brand text-[22px] font-semibold text-paper">{rewards.points}</dd>
          <dt className="text-xs font-extrabold text-paper-dim">points</dt>
        </div>
        <div className="rounded-[16px] bg-panel-2 px-2 py-3">
          <dd className="flex items-center justify-center gap-1 font-brand text-[22px] font-semibold text-paper">
            <Flame className={`h-6 w-6 ${rewards.streak ? 'text-saffron' : 'text-mist'}`} />
            {rewards.streak}
          </dd>
          <dt className="text-xs font-extrabold text-paper-dim">{rewards.streak === 1 ? 'day' : 'days'} in a row</dt>
        </div>
        <div className="rounded-[16px] bg-panel-2 px-2 py-3">
          <dd className="flex items-center justify-center gap-1 font-brand text-[22px] font-semibold text-paper">
            <Star className={`h-6 w-6 ${stars.length ? 'text-saffron' : 'text-mist'}`} />
            {stars.length}
          </dd>
          <dt className="text-xs font-extrabold text-paper-dim">{stars.length === 1 ? 'star' : 'stars'}</dt>
        </div>
      </dl>
      {(rewards.badges || []).length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-1.5" aria-label="My badges">
          {rewards.badges.map((b) => (
            <li key={b} title={BADGES[b]?.[1]} className="rounded-[10px] bg-vocab-tint px-2 py-1 text-xs font-extrabold text-vocab">
              {BADGES[b]?.[0] || b}
            </li>
          ))}
        </ul>
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" aria-expanded={open === 'board'} className={pill(open === 'board')} onClick={() => toggle('board')}>Leaderboard</button>
        <button type="button" aria-expanded={open === 'points'} className={pill(open === 'points')} onClick={() => toggle('points')}>My points</button>
        <button type="button" aria-expanded={open === 'stars'} className={pill(open === 'stars')} onClick={() => toggle('stars')}>{letters.length ? 'Stars and letters' : 'Stars'}</button>
      </div>
      {open === 'board' && <Board />}
      {open === 'points' && <PointsList studentId={studentId} />}
      {open === 'stars' && (
        <div className="mt-3">
          <p className="text-sm font-semibold text-paper-dim">
            You get a star when the average of the four parts of a lesson is band 7.5 or higher on your first try. A star is confirmed after Mr Ikromov checks your Writing and Speaking.
          </p>
          {stars.length > 0 && <p className="mt-2 text-sm font-extrabold text-paper">{confirmed} of {stars.length} confirmed</p>}
          <ul className="mt-2 grid gap-1.5 sm:grid-cols-2">
            {stars.map((s) => (
              <li key={s.step_id} className="flex items-center gap-2 rounded-[12px] bg-panel-2 px-3 py-2 text-sm font-extrabold text-paper">
                <Star hollow={s.status !== 'confirmed'} className="h-5 w-5 shrink-0 text-saffron" />
                <span className="min-w-0 flex-1 truncate">{s.title} · band {Number(s.band).toFixed(1)}</span>
                <span className="text-xs font-bold text-paper-dim">{s.status === 'confirmed' ? 'Confirmed' : 'Waiting for the teacher'}</span>
              </li>
            ))}
          </ul>
          {letters.length > 0 && (
            <ul className="mt-3 flex flex-wrap gap-2">
              {letters.map((l) => (
                <li key={l.key}>
                  <button type="button" onClick={() => setLetter(l)} className={pill(false)}>Letter: {l.title || 'From Mr Ikromov'}</button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      {letter && (
        <LetterCard
          letter={letter}
          onClose={() => {
            letterSeen(letter.key)
            setLetter(null)
          }}
        />
      )}
    </section>
  )
}

function Move({ r }) {
  if (r.was == null || r.was === r.rank) return <span className="w-8 text-center text-xs font-bold text-mist" aria-label="same place as yesterday">=</span>
  const up = r.was > r.rank
  return (
    <span className={`w-8 text-center text-xs font-extrabold ${up ? 'text-reading' : 'text-coral'}`} aria-label={`${up ? 'up' : 'down'} ${Math.abs(r.was - r.rank)} since yesterday`}>
      {up ? '▲' : '▼'}{Math.abs(r.was - r.rank)}
    </span>
  )
}

function Board() {
  const [view, setView] = useState('all')
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const load = useCallback(() => {
    setError('')
    loadBoard(view).then(setData, () => setError('The leaderboard could not be loaded. Try again in a minute.'))
  }, [view])
  useEffect(() => {
    setData(null)
    load()
  }, [load])
  if (data && !data.on) return <p className="mt-3 text-sm font-semibold text-paper-dim">The leaderboard is switched off for your group.</p>
  const rows = data?.rows || []
  const at = rows.findIndex((r) => r.me)
  const me = rows[at]
  const above = at > 0 ? rows[at - 1] : null
  const gap = above ? above.points - me.points + (above.points === me.points ? 1 : 0) : 0
  // The podium, then the list. With many students: the first 20 and always the student's own row.
  const top = rows.slice(0, 3).filter((r) => r.points > 0)
  const rest = rows.slice(top.length).filter((r) => r.rank <= 20 || r.me)
  return (
    <div className="mt-3">
      <div className="flex flex-wrap gap-1.5">
        {VIEWS.map(([k, l]) => (
          <button key={k} type="button" aria-pressed={view === k} onClick={() => setView(k)} className={`focus-ring h-9 shrink-0 rounded-[12px] px-3 text-xs font-extrabold ${view === k ? 'bg-paper text-ink' : 'text-paper-dim ring-1 ring-inset ring-line'}`}>
            {l}
          </button>
        ))}
      </div>
      {error && <p className="mt-2 text-sm font-bold text-coral">{error}</p>}
      {!data && !error && <p className="mt-3 text-sm font-semibold text-mist">Loading…</p>}
      {data && (
        <>
          <p className="mt-2 text-sm font-extrabold text-paper">
            {me ? `You are number ${me.rank} with ${me.points} points.` : ''} {above && gap > 0 ? `${gap} ${gap === 1 ? 'point' : 'points'} to pass ${above.name}.` : ''}
          </p>
          <p className="text-xs font-bold text-paper-dim">{data.final ? 'Final ranking.' : 'Provisional: the teacher may still change Writing and Speaking bands.'}</p>
          {top.length > 0 && (
            <ol className="mt-3 grid grid-cols-3 items-end gap-2">
              {[top[1], top[0], top[2]].map((r, i) =>
                r ? (
                  <li key={r.rank} className={`flex min-w-0 flex-col items-center gap-1 rounded-[16px] px-2 pb-3 text-center ${r.rank === 1 ? 'bg-saffron pt-6 text-[#17213a]' : 'bg-panel-2 pt-3 text-paper'} ${r.me ? 'outline outline-2 outline-brass' : ''}`}>
                    <span className="font-brand text-[20px] font-semibold">{r.rank}</span>
                    <span className="line-clamp-3 w-full break-words text-[12px] sm:text-[14px] font-extrabold leading-tight">{r.name}</span>
                    <span className="text-xs font-extrabold opacity-90">{r.points} points</span>
                    <Extras r={r} />
                  </li>
                ) : (
                  <li key={`e${i}`} aria-hidden="true" />
                )
              )}
            </ol>
          )}
          {(rest.length > 0 || !rows.length) && <ol className="mt-3 divide-y divide-line overflow-hidden rounded-[16px] border border-line">
            {rest.map((r) => (
              <li key={r.rank} className={`flex items-center gap-2 px-3 py-2.5 text-sm ${r.me ? 'bg-[color-mix(in_srgb,var(--color-brass)_12%,var(--color-panel))]' : ''}`}>
                <span className="w-7 shrink-0 text-right font-extrabold text-paper-dim">{r.rank}</span>
                {view !== 'today' && view !== 'week' && <Move r={r} />}
                <span className="min-w-0 flex-1 truncate font-extrabold text-paper">{r.name}{r.me ? ' (you)' : ''}</span>
                <Extras r={r} />
                <span className="shrink-0 font-extrabold text-paper">{r.points}</span>
              </li>
            ))}
            {!rows.length && <li className="px-3 py-5 text-center text-sm font-semibold text-paper-dim">Nobody is here yet.</li>}
          </ol>}
        </>
      )}
    </div>
  )
}

function Extras({ r }) {
  const b = r.badges || []
  return (
    <span className="flex shrink-0 items-center gap-2 text-xs font-extrabold">
      {r.streak > 1 && <span className="flex items-center" title={`${r.streak} days in a row`}><Flame className="h-4 w-4" />{r.streak}</span>}
      {r.stars > 0 && <span className="flex items-center" title={`${r.stars} stars`}><Star className="h-4 w-4" />{r.stars}</span>}
      {b.length > 0 && <span className="hidden sm:inline" title={b.map((x) => BADGES[x]?.[0] || x).join(', ')}>{b.length} {b.length === 1 ? 'badge' : 'badges'}</span>}
    </span>
  )
}

export function PointsList({ studentId }) {
  const [rows, setRows] = useState(null)
  useEffect(() => {
    let cancelled = false
    supabase
      .from('pcourse_points')
      .select('id, reason, points, note, created_at, step_id')
      .eq('student_id', studentId)
      .order('created_at', { ascending: false })
      .limit(300)
      .then(async ({ data }) => {
        const { data: steps } = await supabase.from('pcourse_steps').select('id, title')
        const title = Object.fromEntries((steps || []).map((s) => [s.id, s.title]))
        if (!cancelled) setRows((data || []).map((r) => ({ ...r, step: title[r.step_id] })))
      })
    return () => {
      cancelled = true
    }
  }, [studentId])
  if (!rows) return <p className="mt-3 text-sm font-semibold text-mist">Loading…</p>
  if (!rows.length) return <p className="mt-3 text-sm font-semibold text-paper-dim">No points yet. They come when a part of a lesson is handed in.</p>
  return (
    <ul className="mt-3 max-h-[340px] divide-y divide-line overflow-y-auto rounded-[16px] border border-line">
      {rows.map((r) => (
        <li key={r.id} className="flex items-center gap-3 px-3 py-2 text-sm">
          <span className="min-w-0 flex-1">
            <span className="block font-extrabold text-paper">{REASON[r.reason] || r.reason}{r.reason === 'manual' && r.note ? `: ${r.note}` : ''}</span>
            <span className="text-xs font-bold text-paper-dim">
              {r.step ? `${r.step} · ` : ''}
              {new Date(r.created_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'Asia/Tashkent' })}
            </span>
          </span>
          <span className={`font-extrabold ${r.points < 0 ? 'text-coral' : 'text-paper'}`}>{r.points > 0 ? '+' : ''}{r.points}</span>
        </li>
      ))}
    </ul>
  )
}

function LetterCard({ letter, onClose }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  return createPortal(
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/60 p-4" onClick={onClose}>
      <style>{'@keyframes pc-letter{from{opacity:0;transform:translateY(40px) scale(.94)}to{opacity:1;transform:none}}@media (prefers-reduced-motion:reduce){.pc-letter{animation:none!important}}'}</style>
      <div role="dialog" aria-modal="true" aria-label={letter.title || 'A letter'} onClick={(e) => e.stopPropagation()} style={{ animation: 'pc-letter .5s ease-out' }} className="pc-letter max-h-[88vh] w-full max-w-lg overflow-y-auto rounded-[24px] bg-panel p-6 sm:p-8">
        <Star className="h-10 w-10 text-saffron" />
        {letter.title && <h3 className="mt-3 font-brand text-[22px] font-semibold text-paper">{letter.title}</h3>}
        <p className="mt-3 whitespace-pre-wrap text-[16px] leading-relaxed text-paper">{letter.body}</p>
        <button type="button" autoFocus onClick={onClose} className="focus-ring mt-6 h-11 rounded-[14px] bg-saffron px-6 text-sm font-extrabold text-[#17213a]">Close the letter</button>
      </div>
    </div>,
    document.body
  )
}
