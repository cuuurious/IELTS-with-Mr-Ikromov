import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { supabase } from '../../lib/supabaseClient'

/*
 * SPEAKING SPINNER (30 Dec 2026, Jasur). The "ielts-speaking-spin" site (D:\IELTS with Mr Ikromov\ielts-speaking-spin)
 * rebuilt inside the main site. Same question bank: the `topics` table (Speaking Part 1 / 2 / 3 and Writing Task 2,
 * read-only here, edited in that site's admin until it moves). Spin for a question nobody has had in this pass
 * (a "shuffle bag": every question comes once before any comes again), then the part's real timing:
 * Part 2 has one minute to prepare, Parts 1 and 3 start at once, Writing has no clock.
 *   board: the teacher's Class screen. Bigger type for the projector, no notes box.
 */

const SECTIONS = {
  speaking_p1: { tab: 'Part 1', card: 'Speaking Part 1', noun: 'question', prep: 0, times: [30, 45, 60], time: 45, how: 'Short questions about you. No time to prepare, answer at once.' },
  speaking_p2: { tab: 'Part 2', card: 'Speaking Part 2, task card', noun: 'cue card', prep: 60, times: [60, 120, 180], time: 120, how: 'One minute to make notes, then speak for up to two minutes.' },
  speaking_p3: { tab: 'Part 3', card: 'Speaking Part 3', noun: 'question', prep: 0, times: [60, 90, 120], time: 90, how: 'Bigger questions. Give a reason and an example.' },
  writing_t2: { tab: 'Writing Task 2', card: 'Writing Task 2', noun: 'essay question', prep: 0, times: [], time: 0, how: 'No clock. Plan, then write at least 250 words.' },
}
const ORDER = ['speaking_p1', 'speaking_p2', 'speaking_p3', 'writing_t2']
const LABELS = {
  people: 'People', places: 'Places', objects: 'Objects', events: 'Events', activities: 'Activities and experiences', media: 'Media and culture',
  opinion: 'Opinion', discussion: 'Discuss both views', 'problem-solution': 'Problems and solutions', 'advantages-disadvantages': 'Advantages and disadvantages', 'two-part': 'Two-part questions',
}
const label = (c) => LABELS[c] || (c ? c.charAt(0).toUpperCase() + c.slice(1) : '')
const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.max(0, s) % 60).padStart(2, '0')}`
const nice = (s) => (s < 60 ? `${s} s` : `${s / 60} min`)

// Wheel slices in the site's own colours: lapis, turquoise, saffron, violet, teal, coral.
// Site colours (30 Dec 2026, Jasur): purple, lapis, saffron and turquoise slices.
const SLICES = ['#7c5cc4', '#2456b0', '#e6a33a', '#1d8f9c']

/* ---------- the shuffle bag, kept for this browser tab ---------- */
const shuffle = (a) => {
  const x = a.slice()
  for (let i = x.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[x[i], x[j]] = [x[j], x[i]]
  }
  return x
}
function draw(ids, scope) {
  const key = `mri-spin:${scope}`
  const pool = [...ids].sort().join('|')
  let st = null
  try { st = JSON.parse(sessionStorage.getItem(key) || 'null') } catch { /* private mode */ }
  let queue = st && st.pool === pool ? st.queue : []
  if (!queue.length) {
    queue = shuffle(ids)
    if (st?.last && queue.length > 1 && queue[0] === st.last) queue.push(queue.shift())
  }
  const [id, ...rest] = queue
  try { sessionStorage.setItem(key, JSON.stringify({ pool, queue: rest, last: id })) } catch { /* private mode */ }
  return id
}

/* ---------- small sounds, no files ---------- */
let audio = null
function tone(freq, at, dur, peak = 0.14) {
  try {
    const A = window.AudioContext || window.webkitAudioContext
    if (!A) return
    audio = audio || new A()
    const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + at
    o.frequency.value = freq
    g.gain.setValueAtTime(0, t)
    g.gain.linearRampToValueAtTime(peak, t + 0.02)
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    o.connect(g).connect(audio.destination)
    o.start(t)
    o.stop(t + dur + 0.05)
  } catch { /* no sound */ }
}
const tick = () => tone(920, 0, 0.045, 0.05)
const goChime = () => { tone(660, 0, 0.16); tone(880, 0.12, 0.22) }
const endChime = () => { tone(520, 0, 0.18); tone(390, 0.2, 0.28) }

/* ---------- a clock that counts from a fixed end time, so it never runs late ---------- */
function useClock(onEnd) {
  const [left, setLeft] = useState(0)
  const [total, setTotal] = useState(0)
  const endRef = useRef(0)
  const timer = useRef(null)
  const done = useRef(onEnd)
  done.current = onEnd
  const stop = useCallback(() => { clearInterval(timer.current); timer.current = null }, [])
  const start = useCallback((secs) => {
    clearInterval(timer.current)
    endRef.current = Date.now() + secs * 1000
    setTotal(secs)
    setLeft(secs)
    timer.current = setInterval(() => {
      const ms = endRef.current - Date.now()
      setLeft(Math.max(0, Math.ceil(ms / 1000)))
      if (ms <= 0) { clearInterval(timer.current); timer.current = null; done.current?.() }
    }, 200)
  }, [])
  useEffect(() => () => clearInterval(timer.current), [])
  return { left, total, start, stop }
}

// The wheel: twelve slices in the site's colours, tick marks on the rim, a saffron pointer. It really turns:
// each spin adds three to four full turns and eases to a stop as the question lands.
function Wheel({ onSpin, disabled, angle, size }) {
  const r = 70
  const slices = Array.from({ length: 12 }, (_, i) => {
    const a0 = ((i * 30 - 90) * Math.PI) / 180, a1 = (((i + 1) * 30 - 90) * Math.PI) / 180
    return <path key={i} d={`M80,80 L${80 + r * Math.cos(a0)},${80 + r * Math.sin(a0)} A${r},${r} 0 0,1 ${80 + r * Math.cos(a1)},${80 + r * Math.sin(a1)} Z`} fill={SLICES[i % SLICES.length]} />
  })
  const ticks = Array.from({ length: 48 }, (_, i) => {
    const a = (i * 7.5 * Math.PI) / 180, r1 = i % 4 ? 75.5 : 74
    return <line key={i} x1={80 + r1 * Math.cos(a)} y1={80 + r1 * Math.sin(a)} x2={80 + 78 * Math.cos(a)} y2={80 + 78 * Math.sin(a)} stroke="#1d2340" strokeOpacity=".35" strokeWidth={i % 4 ? 0.8 : 1.6} />
  })
  return (
    <div className="relative aspect-square shrink-0" style={{ width: `min(${size}px, 72vw)` }}>
      <svg viewBox="0 0 160 160" width="100%" height="100%" aria-hidden="true" className="drop-shadow-[0_18px_30px_rgba(0,0,0,.35)]">
        <circle cx="80" cy="80" r="79" fill="#f3f1fa" />
        {ticks}
        <g style={{ transform: `rotate(${angle}deg)`, transformOrigin: '80px 80px', transition: 'transform 1.15s cubic-bezier(.15,.75,.25,1)' }}>
          {slices}
          {Array.from({ length: 12 }, (_, i) => <circle key={i} cx={80 + 62 * Math.cos(((i * 30 - 75) * Math.PI) / 180)} cy={80 + 62 * Math.sin(((i * 30 - 75) * Math.PI) / 180)} r="2.2" fill="#fff" fillOpacity=".75" />)}
        </g>
        <path d="M80 2 L88 16 L72 16 Z" fill="#e6a33a" stroke="#1d2340" strokeWidth="1.2" strokeLinejoin="round" />
      </svg>
      <button type="button" onClick={onSpin} disabled={disabled} aria-label="Spin for a question"
        className="focus-ring absolute left-1/2 top-1/2 flex h-[34%] w-[34%] -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-[#e6a33a] font-brand text-[clamp(15px,2vw,20px)] font-semibold text-[#1d2340] shadow-[inset_0_0_0_4px_#f3f1fa,0_6px_14px_rgba(0,0,0,.3)] transition-transform hover:scale-105 active:scale-95 disabled:cursor-not-allowed disabled:opacity-60">
        Spin
      </button>
    </div>
  )
}

function Ring({ left, total, label: what, board }) {
  const size = board ? 230 : 180
  const stroke = 11, rad = (size - stroke) / 2, len = 2 * Math.PI * rad
  const p = total ? 1 - left / total : 0
  const colour = p > 0.8 ? '#e6a33a' : p > 0.55 ? '#e6a33a' : '#f3f1fa'
  return (
    <div className="relative flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={rad} strokeWidth={stroke} fill="none" stroke="rgba(255,255,255,.15)" />
        <circle cx={size / 2} cy={size / 2} r={rad} strokeWidth={stroke} fill="none" stroke={colour} strokeLinecap="round" strokeDasharray={len} strokeDashoffset={len * (1 - p)} style={{ transition: 'stroke-dashoffset .25s linear' }} />
      </svg>
      <div className="absolute flex flex-col items-center text-white">
        <b className={`font-brand font-semibold tabular-nums ${board ? 'text-[50px]' : 'text-[40px]'}`}>{fmt(left)}</b>
        <span className="text-[15px] font-bold text-white/75">{what}</span>
      </div>
    </div>
  )
}

// The question on a paper card, like the candidate's card in the real test.
function Card({ t, board, compact, sec }) {
  const [ideas, setIdeas] = useState(false)
  return (
    <div className={`relative w-full rounded-[18px] bg-[#f3f1fa] text-[#1d2340] shadow-[0_14px_30px_rgba(0,0,0,.25)] ${compact ? 'p-4' : board ? 'p-8 sm:p-10' : 'p-6 sm:p-8'}`}>
      <div className="flex items-baseline justify-between gap-3 border-b-2 border-dashed border-[#1d2340]/15 pb-3">
        <b className="text-[14px] font-extrabold text-[#7c5cc4]">{SECTIONS[sec].card}</b>
        {t.category && <span className="text-[14px] font-bold text-[#1d2340]/55">{label(t.category)}</span>}
      </div>
      <h3 className={`mt-4 text-[#1d2340] font-brand font-semibold leading-snug ${compact ? 'text-[17px]' : board ? 'text-[32px] sm:text-[40px]' : 'text-[22px] sm:text-[27px]'}`}>{t.title}</h3>
      {t.bullets?.length > 0 && (
        <>
          <p className={`mt-5 font-bold text-[#1d2340]/60 ${board ? 'text-[20px]' : 'text-[15px]'}`}>You should say:</p>
          <ul className={`mt-2 flex flex-col gap-2 ${board ? 'text-[24px]' : 'text-[17px]'}`}>
            {t.bullets.map((b, i) => <li key={i} className="flex gap-3"><span className="mt-[0.55em] h-2 w-2 shrink-0 rounded-full bg-[#1d2340]" />{b}</li>)}
          </ul>
        </>
      )}
      {t.notes && <p className={`mt-4 ${board ? 'text-[22px]' : 'text-[16px]'}`}>{t.notes}</p>}
      {t.section === 'writing_t2' && t.model_answer && !board && (
        <div className="mt-5 border-t-2 border-dashed border-[#1d2340]/15 pt-4">
          {ideas ? (
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between gap-3">
                <b className="text-[14px] text-[#1d2340]/60">Ideas and structure. Read them, then write your own essay.</b>
                <button type="button" onClick={() => setIdeas(false)} className="focus-ring text-[13px] font-bold text-[#1d2340]/60 hover:text-[#1d2340]">Hide</button>
              </div>
              <div className="max-h-72 overflow-y-auto rounded-[12px] bg-[#ffffff] p-4 text-[15px] leading-relaxed">
                {t.model_answer.split('\n').filter((x) => x.trim()).map((x, i) => <p key={i} className={i ? 'mt-3' : 'font-semibold'}>{x}</p>)}
              </div>
            </div>
          ) : (
            <button type="button" onClick={() => setIdeas(true)} className="focus-ring h-10 rounded-[12px] border-2 border-[#1d2340] px-4 text-[14px] font-extrabold text-[#1d2340]">Show ideas for this essay</button>
          )}
        </div>
      )}
    </div>
  )
}

export default function SpeakingSpinner({ board = false }) {
  const [topics, setTopics] = useState(null)
  const [err, setErr] = useState('')
  const [sec, setSec] = useState('speaking_p2')
  const [cat, setCat] = useState('all')
  const [time, setTime] = useState(SECTIONS.speaking_p2.time)
  const [phase, setPhase] = useState('idle') // idle | spinning | prep | speak | done
  const [cur, setCur] = useState(null)
  const [angle, setAngle] = useState(0)
  const [notes, setNotes] = useState('')
  const [essay, setEssay] = useState('')
  const [writing, setWriting] = useState(false)
  const flick = useRef([])
  const cfg = SECTIONS[sec]

  useEffect(() => {
    supabase.from('topics').select('id, section, category, title, bullets, notes, model_answer, sort_order').eq('is_active', true).order('sort_order')
      .then(({ data, error }) => (error ? setErr(error.message) : setTopics(data || [])))
  }, [])

  const speak = useClock(() => { endChime(); setPhase('done') })
  const prep = useClock(() => { goChime(); setPhase('speak'); speak.start(time) })

  const counts = useMemo(() => Object.fromEntries(ORDER.map((k) => [k, (topics || []).filter((t) => t.section === k).length])), [topics])
  const inSec = useMemo(() => (topics || []).filter((t) => t.section === sec), [topics, sec])
  const cats = useMemo(() => [...new Set(inSec.map((t) => t.category))].sort((a, b) => label(a).localeCompare(label(b))), [inSec])
  const pool = useMemo(() => (cat === 'all' ? inSec : inSec.filter((t) => t.category === cat)), [inSec, cat])

  const clearFlick = () => { flick.current.forEach(clearTimeout); flick.current = [] }
  useEffect(() => clearFlick, [])
  const reset = () => { clearFlick(); prep.stop(); speak.stop(); setCur(null); setNotes(''); setEssay(''); setWriting(false); setPhase('idle') }
  const pickSec = (k) => { if (k === sec) return; reset(); setSec(k); setCat('all'); setTime(SECTIONS[k].time) }

  const land = (t) => {
    setCur(t); setNotes(''); setEssay(''); setWriting(false)
    if (cfg.prep) { setPhase('prep'); prep.start(cfg.prep) }
    else if (cfg.times.length) { setPhase('speak'); speak.start(time) }
    else setPhase('done')
  }
  const spin = () => {
    if (!pool.length) return
    const id = draw(pool.map((t) => t.id), `${sec}:${cat}`)
    const chosen = pool.find((t) => t.id === id) || pool[0]
    clearFlick(); prep.stop(); speak.stop(); setCur(null)
    const calm = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    if (calm) { land(chosen); return }
    setPhase('spinning')
    setAngle((a) => a + 1080 + Math.floor(Math.random() * 360))
    ;[90, 180, 270, 380, 500, 640, 800].forEach((ms) => flick.current.push(setTimeout(tick, ms)))
    flick.current.push(setTimeout(() => land(chosen), 1200))
  }
  const again = () => { speak.stop(); if (cfg.prep) { setPhase('prep'); prep.start(cfg.prep) } else { setPhase('speak'); speak.start(time) } }

  if (err) return <p className="rounded-[16px] bg-urgent-tint p-4 text-sm font-semibold">The spinner could not load: {err}</p>
  if (!topics) return <p className="text-sm font-semibold text-mist">Loading the questions…</p>

  const busy = phase === 'spinning' || phase === 'prep' || phase === 'speak'
  const showCard = cur && (phase === 'prep' || phase === 'speak' || phase === 'done')
  const wheelSize = board ? 340 : 280

  return (
    <div className="flex flex-col gap-5">
      {/* One dark stage, like the board in class: the choices on the left, the wheel or the question on the right. */}
      <section className="relative overflow-hidden rounded-[28px] bg-[#1d2758] text-white">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_85%_15%,rgba(124,92,196,.55),transparent_50%),radial-gradient(circle_at_10%_100%,rgba(29,143,156,.35),transparent_45%)]" aria-hidden="true" />
        <div className={`relative grid gap-6 p-5 sm:p-8 ${showCard ? 'lg:grid-cols-[minmax(0,1fr)_auto]' : 'lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center'}`}>
          {!showCard ? (
            <div className="flex flex-col gap-5">
              <div>
                <h2 className={`font-brand font-semibold leading-tight text-white ${board ? 'text-[44px]' : 'text-[34px]'}`}>{SECTIONS[sec].tab}</h2>
                <p className={`mt-1 max-w-[34rem] font-semibold text-white/75 ${board ? 'text-[19px]' : 'text-[16px]'}`}>{cfg.how}</p>
              </div>
              {/* The parts as a list, the way the test runs: Part 1, Part 2, Part 3, then Writing. */}
              <ol className="flex flex-col gap-1" aria-label="Part">
                {ORDER.map((k) => (
                  <li key={k}>
                    <button type="button" disabled={busy} onClick={() => pickSec(k)} aria-pressed={sec === k}
                      className={`focus-ring flex w-full max-w-[26rem] items-center gap-3 rounded-[14px] px-3 py-2.5 text-left disabled:opacity-50 ${sec === k ? 'bg-[#e6a33a] text-[#1d2340]' : 'text-white/85 hover:bg-white/10'}`}>
                      <span className={`h-3 w-3 shrink-0 rounded-full ${sec === k ? 'bg-[#1d2340]' : 'border-2 border-white/50'}`} />
                      <b className="flex-1 text-[16px]">{SECTIONS[k].tab}</b>
                      <span className={`text-[14px] font-bold ${sec === k ? 'text-[#1d2340]/60' : 'text-white/55'}`}>{counts[k]} {counts[k] === 1 ? SECTIONS[k].noun : `${SECTIONS[k].noun}s`}</span>
                    </button>
                  </li>
                ))}
              </ol>
              <div className="flex flex-wrap items-end gap-4">
                <label className="flex flex-col gap-1">
                  <span className="text-[13px] font-bold text-white/70">Topic</span>
                  <select value={cat} disabled={busy} onChange={(e) => setCat(e.target.value)} style={{ backgroundColor: 'rgba(255,255,255,.12)', color: '#fff' }} className="focus-ring h-11 min-w-[14rem] rounded-[12px] border-0 px-3 text-[15px] font-bold [&>option]:text-[#1d2340]">
                    <option value="all">Every topic ({inSec.length})</option>
                    {cats.map((c) => <option key={c} value={c}>{label(c)} ({inSec.filter((t) => t.category === c).length})</option>)}
                  </select>
                </label>
                {cfg.times.length > 0 && (
                  <div className="flex flex-col gap-1">
                    <span className="text-[13px] font-bold text-white/70">Time to speak</span>
                    <div className="flex h-11 rounded-[12px] bg-white/12 p-1">
                      {cfg.times.map((s) => (
                        <button key={s} type="button" disabled={busy} onClick={() => setTime(s)} className={`focus-ring rounded-[9px] px-3.5 text-[15px] font-extrabold ${time === s ? 'bg-[#e6a33a] text-[#1d2340]' : 'text-white/80 hover:text-white'}`}>{nice(s)}</button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              {sec === 'writing_t2' && writing && !board ? <Card t={cur} compact sec={sec} /> : <Card t={cur} board={board} sec={sec} />}
            </div>
          )}

          <div className="flex flex-col items-center justify-center gap-4 lg:min-w-[300px]">
            {!showCard && (
              <>
                <Wheel onSpin={spin} disabled={!pool.length || phase === 'spinning'} angle={angle} size={wheelSize} />
                <p className="text-center text-[15px] font-bold text-white/80">
                  {phase === 'spinning' ? 'Choosing…' : pool.length ? `${pool.length} in the wheel. Each comes once before any comes again.` : 'No questions here yet.'}
                </p>
              </>
            )}
            {showCard && phase === 'prep' && (
              <>
                <Ring left={prep.left} total={prep.total} label="Make notes" board={board} />
                <button type="button" onClick={() => { prep.stop(); setPhase('speak'); speak.start(time) }} className="focus-ring h-11 rounded-[12px] border-2 border-white/70 px-5 text-[15px] font-extrabold text-white hover:bg-white/10">Start speaking now</button>
              </>
            )}
            {showCard && phase === 'speak' && <Ring left={speak.left} total={speak.total} label="Speak" board={board} />}
            {showCard && phase === 'done' && (
              <div className="flex w-full flex-col gap-3">
                {cfg.times.length > 0 && <p className="text-center font-brand text-[26px] font-semibold">Time is up</p>}
                {sec === 'writing_t2' && !writing && !board && <button type="button" onClick={() => setWriting(true)} className="focus-ring h-12 rounded-[12px] bg-white px-5 text-[16px] font-extrabold text-[#1d2340]">Write your essay</button>}
                <button type="button" onClick={() => { reset(); setTimeout(spin, 0) }} className="focus-ring h-12 rounded-[12px] bg-[#e6a33a] px-5 text-[16px] font-extrabold text-[#1d2340]">Spin the next {cfg.noun}</button>
                {cfg.times.length > 0 && <button type="button" onClick={again} className="focus-ring h-11 rounded-[12px] border-2 border-white/60 px-5 text-[15px] font-extrabold text-white hover:bg-white/10">Do this one again</button>}
                <button type="button" onClick={reset} className="focus-ring text-[14px] font-bold text-white/70 hover:text-white">Back to the wheel</button>
              </div>
            )}
            {showCard && busy && <button type="button" onClick={reset} className="focus-ring text-[14px] font-bold text-white/70 hover:text-white">Stop and go back to the wheel</button>}
          </div>
        </div>
      </section>

      {showCard && !board && (sec === 'writing_t2' && writing ? (
        <div className="flex min-h-[22rem] flex-col rounded-[20px] border border-line bg-panel p-4">
          <div className="flex items-center justify-between">
            <b className="text-[15px] text-paper">Your essay</b>
            <span className="text-[13px] font-bold text-mist">{essay.trim() ? essay.trim().split(/\s+/).length : 0} words</span>
          </div>
          <textarea value={essay} onChange={(e) => setEssay(e.target.value)} placeholder="Write at least 250 words. This is practice only: nothing is saved or marked."
            className="focus-ring mt-3 w-full flex-1 resize-none rounded-[14px] border border-line bg-panel-2 p-4 text-[16px] leading-relaxed text-paper" />
        </div>
      ) : (
        <div className="flex flex-col rounded-[20px] border border-line bg-panel p-4">
          <div className="flex items-baseline justify-between gap-3">
            <b className="text-[15px] text-paper">Your notes</b>
            <span className="text-[12px] font-semibold text-mist">Only you see them. They clear with the next spin.</span>
          </div>
          <textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Words, ideas, an example…"
            className="focus-ring mt-3 min-h-[7rem] w-full resize-y rounded-[14px] border border-line bg-panel-2 p-3 text-[15px] leading-relaxed text-paper" />
        </div>
      ))}
    </div>
  )
}
