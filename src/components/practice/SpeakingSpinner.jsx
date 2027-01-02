import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { supabase } from '../../lib/supabaseClient'
import { nextTopic, putBack, readBag, saveBag, topicMap, topicsDue, unseen } from '../../lib/spinnerBag'
import { pullBags, tellAccount } from '../../lib/spinnerAccount'

/*
 * SPEAKING SPINNER (30 Dec 2026, Jasur). The "ielts-speaking-spin" site (D:\IELTS with Mr Ikromov\ielts-speaking-spin)
 * rebuilt inside the main site. Same question bank: the `topics` table (Speaking Part 1 / 2 / 3 and Writing Task 2,
 * read-only here, edited in that site's admin until it moves). Spin for a question nobody has had in this pass
 * (lib/spinnerBag.js: every question and every topic comes once before any comes again), then the part's real timing:
 * Part 2 has one minute to prepare, Parts 1 and 3 start at once, Writing has no clock.
 * 2 Jan 2027 (Jasur): a longer spin. The wheel carries the topic names and stops on the topic of the question.
 *   Look: after the design Jasur had Gemini make (glossy wheel, light bulbs, silver pointer, stage lights).
 *   owner: whose list of shown questions this is, a student id or "group:<id>".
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

// Names short enough for a slice of the wheel.
const SHORT = { activities: 'Activities', media: 'Media', discussion: 'Both views', 'problem-solution': 'Problems', 'advantages-disadvantages': 'Pros and cons', 'two-part': 'Two questions' }
const clean = (c) => label(c).replace(/-/g, ' ')

// Wheel slices, light centre to deep edge: magenta, plum, indigo, lapis.
const SLICES = [['#a04cc0', '#6f2c95'], ['#67339c', '#43206f'], ['#5a4cc4', '#3d3196'], ['#3a80c6', '#2456a0']]
const PRIMARY = 'bg-[linear-gradient(100deg,#3f74e0,#7a4fe0_55%,#a44bd0)] text-[#fdfcff] shadow-[0_0_0_1.5px_rgba(190,200,255,.55),0_6px_22px_rgba(122,79,224,.45)]'
const GLASS = 'bg-[#ffffff12] shadow-[inset_0_0_0_1.5px_rgba(150,145,235,.38)]'
const SPIN_MS = 5200
const LAND_MS = 1300
const QUICK_MS = 2200 // after Skip
const FINISH_AFTER = 20 // seconds of speaking before "I have finished" appears
const COINS = 20 // migration 205

const shuffle = (a) => {
  const x = a.slice()
  for (let i = x.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[x[i], x[j]] = [x[j], x[i]]
  }
  return x
}
// The topics written on the wheel: at most twelve, the ones still to come first, and always the one it will stop on.
function wheelNames(cats, due, must) {
  if (cats.length < 2) return Array(12).fill('')
  if (cats.length <= 12) return Array.from({ length: cats.length * Math.ceil(7 / cats.length) }, (_, i) => cats[i % cats.length])
  const rest = shuffle(cats.filter((c) => c !== must))
  const order = [...rest.filter((c) => due.includes(c)), ...rest.filter((c) => !due.includes(c))]
  return shuffle(must ? [must, ...order.slice(0, 11)] : order.slice(0, 12))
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
const tick = (speed) => tone(620 + 420 * speed, 0, 0.04, 0.05)
const landChime = () => { tone(523, 0, 0.2, 0.1); tone(659, 0.09, 0.22, 0.1); tone(784, 0.18, 0.42, 0.12) }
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

/* ---------- the spin: a small pull back, a quick start, then a long slow-down ---------- */
const PULL = 0.07, RISE = 0.12, FADE = 2.3
function travel(u) { // 0..1 of the time -> 0..1 of the way
  const all = RISE / 2 + (1 - RISE) / (FADE + 1)
  const way = u < RISE ? (u * u) / (2 * RISE) : RISE / 2 + ((1 - RISE) / (FADE + 1)) * (1 - ((1 - u) / (1 - RISE)) ** (FADE + 1))
  return way / all
}
function angleAt(u, from, to) {
  if (u < PULL) return from - 14 * Math.sin((Math.PI / 2) * (u / PULL))
  return from - 14 + (to - from + 14) * travel((u - PULL) / (1 - PULL))
}

// Two lines when a topic name is long.
function lines(text) {
  if (text.length <= 12 || !text.includes(' ')) return [text]
  const words = text.split(' ')
  let best = [text], len = 99
  for (let i = 1; i < words.length; i += 1) {
    const two = [words.slice(0, i).join(' '), words.slice(i).join(' ')]
    const m = Math.max(two[0].length, two[1].length)
    if (m < len) { best = two; len = m }
  }
  return best
}

const WHEEL_CSS = `
@keyframes spin-bulb { 0%, 100% { opacity: .35 } 50% { opacity: 1 } }
@keyframes spin-star { 0%, 100% { opacity: .15 } 50% { opacity: .8 } }
@keyframes spin-win { 0%, 100% { opacity: 0 } 50% { opacity: .28 } }
@keyframes spin-halo { from { opacity: .7; transform: scale(.94) } to { opacity: 0; transform: scale(1.16) } }
@keyframes spin-name { from { opacity: 0; transform: translateY(10px) scale(.92) } to { opacity: 1; transform: none } }
@keyframes spin-card { from { opacity: 0; transform: perspective(1200px) rotateX(-24deg) translateY(-22px) scale(.97) } to { opacity: 1; transform: none } }
.spin-bulb { opacity: .9 }
.spin-star { animation: spin-star 4s ease-in-out infinite }
.spin-on .spin-bulb { animation: spin-bulb .5s linear infinite }
.spin-won .spin-bulb { opacity: 1 }
.spin-win { animation: spin-win .42s ease-in-out 3 }
.spin-halo { animation: spin-halo .9s ease-out both }
.spin-name { animation: spin-name .35s cubic-bezier(.2,.9,.3,1.3) both }
.spin-card { animation: spin-card .55s cubic-bezier(.2,.8,.25,1) both; transform-origin: 50% 0 }
@media (prefers-reduced-motion: reduce) { .spin-bulb, .spin-star, .spin-win, .spin-halo, .spin-name, .spin-card { animation: none !important } .spin-halo { opacity: 0 } }
`

// The stage behind it all: two soft lights from above, a glow behind the wheel, a few floating sparks.
const STARS = [[52, 18, 3], [57, 62, 4], [61, 34, 2], [66, 86, 3], [70, 10, 3], [88, 8, 4], [93, 30, 3], [95, 58, 5], [91, 82, 3], [84, 93, 2], [47, 44, 2], [97, 74, 2]]
function Stage() {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      <style>{WHEEL_CSS}</style>
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_72%_50%,rgba(74,70,200,.55),transparent_48%),radial-gradient(circle_at_100%_100%,rgba(120,40,130,.55),transparent_45%),radial-gradient(circle_at_45%_100%,rgba(36,86,176,.35),transparent_40%)]" />
      <div className="absolute inset-0 blur-[14px]">
        <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(150,95,225,.55),transparent_70%)] [clip-path:polygon(34%_-5%,42%_-5%,72%_85%,48%_85%)]" />
        <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(70,160,220,.55),transparent_70%)] [clip-path:polygon(94%_-5%,103%_-5%,92%_85%,70%_85%)]" />
      </div>
      {STARS.map(([x, y, d], i) => <span key={i} className="spin-star absolute rounded-full bg-[#a9b8ff]" style={{ left: `${x}%`, top: `${y}%`, width: d, height: d, animationDelay: `${i * -0.7}s` }} />)}
    </div>
  )
}

// The wheel. The parent turns it frame by frame through the three refs, so React does not redraw while it spins.
// rest: the angle it stops at, so the names on the left half can be turned to read the right way up.
function Wheel({ onSpin, disabled, names, rest, won, spinning, size, discRef, pointerRef, namesRef, startAngle }) {
  const n = names.length, step = 360 / n, R = 170
  const at = (deg, r) => [200 + r * Math.sin((deg * Math.PI) / 180), 200 - r * Math.cos((deg * Math.PI) / 180)]
  const slice = (i) => {
    const [x0, y0] = at(i * step, R), [x1, y1] = at((i + 1) * step, R)
    return `M200,200 L${x0},${y0} A${R},${R} 0 0,1 ${x1},${y1} Z`
  }
  // The last slice must not match the first.
  const colour = (i) => (i === n - 1 && n % 4 === 1 ? 2 : i % 4)
  const disc = useCallback((el) => {
    discRef.current = el
    if (el) el.setAttribute('transform', `rotate(${startAngle.current} 200 200)`)
  }, [discRef, startAngle])
  return (
    <div className={`relative aspect-square shrink-0 ${spinning ? 'spin-on' : ''} ${won >= 0 ? 'spin-won' : ''}`} style={{ width: `min(${size}px, 78vw, 66vh)` }}>
      {won >= 0 && <div className="spin-halo absolute inset-0 rounded-full border-[10px] border-[#a9b8ff]" aria-hidden="true" />}
      <svg viewBox="0 0 400 400" width="100%" height="100%" aria-hidden="true" className="relative overflow-visible rounded-full shadow-[0_0_70px_rgba(104,92,240,.55),0_22px_40px_rgba(5,5,40,.5)]">
        <defs>
          {SLICES.map(([a, b], i) => <radialGradient key={i} id={`spin-s${i}`} gradientUnits="userSpaceOnUse" cx="200" cy="200" r={R}><stop offset=".35" stopColor={a} /><stop offset="1" stopColor={b} /></radialGradient>)}
          <linearGradient id="spin-rim" x1="0" y1="0" x2=".35" y2="1"><stop offset="0" stopColor="#8a8cf2" /><stop offset=".45" stopColor="#5a50cf" /><stop offset="1" stopColor="#372a94" /></linearGradient>
          <linearGradient id="spin-edge" x1="0" y1="0" x2=".3" y2="1"><stop offset="0" stopColor="#c9d2ff" /><stop offset=".5" stopColor="#7f86f0" /><stop offset="1" stopColor="#6a4fd0" /></linearGradient>
          <radialGradient id="spin-well" gradientUnits="userSpaceOnUse" cx="200" cy="200" r={R}><stop offset=".84" stopColor="#0d0833" stopOpacity="0" /><stop offset="1" stopColor="#0d0833" stopOpacity=".6" /></radialGradient>
          <linearGradient id="spin-gloss" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff" stopOpacity=".2" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></linearGradient>
          <radialGradient id="spin-lw"><stop offset="0" stopColor="#fff" /><stop offset=".3" stopColor="#f4eeff" /><stop offset=".48" stopColor="#d9c8ff" stopOpacity=".55" /><stop offset="1" stopColor="#c9b4ff" stopOpacity="0" /></radialGradient>
          <radialGradient id="spin-lb"><stop offset="0" stopColor="#fff" /><stop offset=".3" stopColor="#bdf0ff" /><stop offset=".48" stopColor="#6fd0ff" stopOpacity=".55" /><stop offset="1" stopColor="#4fb8ff" stopOpacity="0" /></radialGradient>
          <linearGradient id="spin-pl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#f2f5ff" /><stop offset="1" stopColor="#a9b9ee" /></linearGradient>
          <linearGradient id="spin-pr" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#b4c0ee" /><stop offset="1" stopColor="#6475bd" /></linearGradient>
        </defs>
        <circle cx="200" cy="200" r="197" fill="url(#spin-rim)" stroke="url(#spin-edge)" strokeWidth="4" />
        <circle cx="200" cy="200" r={R + 2} fill="#1b1250" stroke="url(#spin-edge)" strokeWidth="2.5" />
        {Array.from({ length: 24 }, (_, i) => {
          const [x, y] = at(i * 15 + 7.5, 184)
          return <circle key={i} className="spin-bulb" cx={x} cy={y} r="11" fill={`url(#spin-l${i % 2 ? 'b' : 'w'})`} style={{ animationDelay: `${(i % 4) * -0.125}s` }} />
        })}
        <g ref={disc}>
          {names.map((_, i) => <path key={i} d={slice(i)} fill={`url(#spin-s${colour(i)})`} stroke="#b7a8f5" strokeOpacity=".55" strokeWidth="1.4" />)}
          {won >= 0 && <path className="spin-win" d={slice(won)} fill="#fff" opacity="0" />}
          <g ref={namesRef}>
            {names.map((c, i) => {
              const mid = (i + 0.5) * step
              if (!c) { const [x, y] = at(mid, 142); return <circle key={i} cx={x} cy={y} r="5" fill="#fff" fillOpacity=".8" /> }
              const two = lines(SHORT[c] || clean(c))
              const fs = Math.min(18, 92 / (Math.max(...two.map((l) => l.length)) * 0.57))
              const left = (((mid + rest) % 360) + 360) % 360 > 181
              return (
                <text key={i} transform={`rotate(${mid + (left ? 90 : -90)} 200 200)`} textAnchor={left ? 'start' : 'end'} fontSize={fs} fontWeight="700" fill="#fff" stroke="#1b0f4d" strokeOpacity=".35" strokeWidth="2.5" strokeLinejoin="round" style={{ paintOrder: 'stroke' }}>
                  {two.map((l, k) => <tspan key={k} x={left ? 47 : 353} y={200 + fs * 0.35 + (k - (two.length - 1) / 2) * fs * 1.08}>{l}</tspan>)}
                </text>
              )
            })}
          </g>
        </g>
        {/* These stay still while the wheel turns: the shade under the rim and the light from above. */}
        <circle cx="200" cy="200" r={R} fill="url(#spin-well)" />
        <path d="M31 182 A170 170 0 0 1 369 182 Q200 112 31 182 Z" fill="url(#spin-gloss)" />
        <g ref={pointerRef}>
          <path d="M176 -4 H224 L200 46 Z" fill="#0d0833" fillOpacity=".35" transform="translate(0 5)" />
          <path d="M176 -5 H200 V44 Z" fill="url(#spin-pl)" />
          <path d="M224 -5 H200 V44 Z" fill="url(#spin-pr)" />
          <path d="M176 -5 H224 L200 9 Z" fill="#dfe6ff" />
          <path d="M176 -5 H224 L200 44 Z" fill="none" stroke="#f4f6ff" strokeWidth="1.6" strokeLinejoin="round" />
        </g>
      </svg>
      <button type="button" onClick={onSpin} disabled={disabled} aria-label="Spin for a question"
        className="focus-ring absolute left-1/2 top-1/2 flex h-[27%] w-[27%] -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-[linear-gradient(155deg,#cdd6ff,#6a6fe0_42%,#3b2f9e_78%,#8f8cf0)] p-[3.2%] shadow-[0_8px_22px_rgba(5,3,45,.6)] transition-transform hover:scale-[1.04] active:scale-90 disabled:cursor-not-allowed">
        <span className="relative flex h-full w-full items-center justify-center overflow-hidden rounded-full bg-[radial-gradient(circle_at_68%_88%,#c65be0,transparent_48%),linear-gradient(160deg,#6fa0f2,#4c49c9_45%,#4a2aa6)] shadow-[inset_0_0_0_2px_#2a1f7c,inset_0_-8px_16px_rgba(20,8,80,.5)]">
          <span className="absolute left-[14%] top-[5%] h-[42%] w-[72%] rounded-[50%] bg-[linear-gradient(180deg,rgba(255,255,255,.55),rgba(255,255,255,.04))]" aria-hidden="true" />
          <b className="relative text-[clamp(16px,2vw,27px)] font-extrabold tracking-[.02em] text-[#fdfcff] [text-shadow:0_2px_5px_rgba(20,8,80,.65)]">SPIN</b>
        </span>
      </button>
    </div>
  )
}

function Ring({ left, total, label: what, board }) {
  const size = board ? 230 : 180
  const stroke = 11, rad = (size - stroke) / 2, len = 2 * Math.PI * rad
  const p = total ? 1 - left / total : 0
  const colour = p > 0.8 ? '#ff7fa8' : p > 0.55 ? '#c08bff' : '#9fd8ff'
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
    <div className={`spin-card relative w-full rounded-[18px] bg-[#f3f1fa] text-[#1d2340] shadow-[0_0_0_2px_rgba(169,184,255,.6),0_0_50px_rgba(104,92,240,.45)] ${compact ? 'p-4' : board ? 'p-8 sm:p-10' : 'p-6 sm:p-8'}`}>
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

// The student's own map of a part: a track that fills up, then every topic with its tick. A tap spins only that topic.
function TopicMap({ map, part, sec, cat, busy, won, onPick }) {
  const done = map.filter((m) => m.finished).length
  const all = map.length > 0 && done === map.length
  return (
    <section className="rounded-[20px] border border-line bg-panel p-4 sm:p-6" aria-label={`${part} topics`}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <h3 className="font-brand text-[20px] font-semibold text-paper">{done} of {map.length} topics done</h3>
        <p className="text-[14px] font-semibold text-mist">
          {won ? `You answered every ${part} topic and earned ${COINS} IkroCoins.` : all ? `You have answered every ${part} topic.` : `Answer ${sec === 'speaking_p1' ? 'one question' : 'up to three questions'} in every topic to earn ${COINS} IkroCoins.`}
        </p>
      </div>
      <div className="mt-3 h-3 overflow-hidden rounded-full bg-panel-2" role="progressbar" aria-valuemin={0} aria-valuemax={map.length} aria-valuenow={done} aria-label="Topics done">
        <div className="h-full rounded-full bg-[linear-gradient(90deg,#3f74e0,#7a4fe0_55%,#a44bd0)] transition-[width] duration-700" style={{ width: `${map.length ? (100 * done) / map.length : 0}%` }} />
      </div>
      <ul className="mt-4 grid grid-cols-1 gap-x-6 min-[420px]:grid-cols-2 lg:grid-cols-4">
        {[...map].sort((a, b) => clean(a.category).localeCompare(clean(b.category))).map((m) => (
          <li key={m.category} className="border-b border-line">
            <button type="button" disabled={busy} onClick={() => onPick(m.category)} aria-pressed={cat === m.category}
              className={`focus-ring flex min-h-11 w-full items-center gap-3 rounded-[10px] px-2 py-2 text-left text-[15px] font-bold disabled:opacity-60 ${cat === m.category ? 'bg-[#7a4fe0]/15 text-paper' : m.finished ? 'text-paper' : 'text-mist hover:text-paper'}`}>
              <svg viewBox="0 0 20 20" className="h-5 w-5 shrink-0" aria-hidden="true">
                <circle cx="10" cy="10" r="8.5" fill={m.finished ? '#7a4fe0' : 'none'} stroke={m.finished || m.got ? '#7a4fe0' : 'currentColor'} strokeOpacity={m.finished || m.got ? 1 : 0.45} strokeWidth="2" />
                {m.finished && <path d="M6 10.4 L9 13.2 L14.2 7.4" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />}
              </svg>
              <span className="min-w-0 flex-1">{clean(m.category)}{m.finished && <span className="sr-only">, done</span>}</span>
              {m.need > 1 && <span className="text-[13px] tabular-nums text-mist">{m.got} of {m.need}</span>}
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}

export default function SpeakingSpinner({ board = false, owner = 'me' }) {
  const [topics, setTopics] = useState(null)
  const [ready, setReady] = useState('') // the owner whose saved progress has been read
  const [stamp, setStamp] = useState(0) // goes up each time the saved progress changes
  const [canSkip, setCanSkip] = useState(false)
  const [early, setEarly] = useState(false)
  const [won20, setWon20] = useState('')
  const [err, setErr] = useState('')
  const [sec, setSec] = useState('speaking_p2')
  const [cat, setCat] = useState('all')
  const [time, setTime] = useState(SECTIONS.speaking_p2.time)
  const [phase, setPhase] = useState('idle') // idle | spinning | landed | prep | speak | done
  const [cur, setCur] = useState(null)
  const [names, setNames] = useState([])
  const [won, setWon] = useState(-1)
  const [rest, setRest] = useState(0)
  const [notes, setNotes] = useState('')
  const [essay, setEssay] = useState('')
  const [writing, setWriting] = useState(false)
  const frame = useRef(0)
  const landing = useRef(null)
  const angle = useRef(0)
  const disc = useRef(null)
  const pointer = useRef(null)
  const nameLayer = useRef(null)
  const cfg = SECTIONS[sec]

  useEffect(() => {
    supabase.from('topics').select('id, section, category, title, bullets, notes, model_answer, sort_order').eq('is_active', true).order('sort_order')
      .then(({ data, error }) => (error ? setErr(error.message) : setTopics(data || [])))
  }, [])

  useEffect(() => {
    if (!topics) return undefined
    let on = true
    // Never keep the class waiting for the network: after 4 seconds the copy on this device is used.
    const late = new Promise((r) => { setTimeout(r, 4000) })
    Promise.race([pullBags(owner, topics).catch(() => {}), late]).then(() => { if (on) { setReady(owner); setStamp((n) => n + 1) } })
    return () => { on = false }
  }, [owner, topics])

  const finish = (soon) => {
    setEarly(soon); setPhase('done')
    if (!cur || board) return
    const bag = readBag(owner, cur.section)
    saveBag(owner, cur.section, { ...bag, done: { ...bag.done, [cur.id]: 1 } })
    setStamp((n) => n + 1)
    tellAccount(owner, cur.id, 'done').then((coins) => { if (coins) { landChime(); setWon20(cur.section) } })
  }
  const speak = useClock(() => { endChime(); finish(false) })
  const prep = useClock(() => { goChime(); setPhase('speak'); speak.start(time) })

  const counts = useMemo(() => Object.fromEntries(ORDER.map((k) => [k, (topics || []).filter((t) => t.section === k).length])), [topics])
  const inSec = useMemo(() => (topics || []).filter((t) => t.section === sec), [topics, sec])
  const cats = useMemo(() => [...new Set(inSec.map((t) => t.category))].sort((a, b) => label(a).localeCompare(label(b))), [inSec])
  const pool = useMemo(() => (cat === 'all' ? inSec : inSec.filter((t) => t.category === cat)), [inSec, cat])

  const wheelCats = useMemo(() => [...new Set(pool.map((t) => t.category))], [pool])
  // stamp: read again each time the saved progress changes.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const bagNow = useMemo(() => readBag(owner, sec), [owner, sec, stamp])
  const left = pool.length ? unseen(pool, bagNow).length : 0
  const map = useMemo(() => topicMap(inSec, bagNow, sec), [inSec, bagNow, sec])
  useEffect(() => {
    const bag = readBag(owner, sec)
    setNames(wheelNames(wheelCats, wheelCats.length > 12 ? topicsDue(pool, bag) : []))
    setRest(angle.current)
  }, [wheelCats, pool, owner, sec, ready])

  const halt = () => { cancelAnimationFrame(frame.current); clearTimeout(landing.current); setWon(-1) }
  useEffect(() => () => { cancelAnimationFrame(frame.current); clearTimeout(landing.current) }, [])
  const reset = () => { halt(); prep.stop(); speak.stop(); setCur(null); setNotes(''); setEssay(''); setWriting(false); setEarly(false); setPhase('idle') }
  const pickSec = (k) => { if (k === sec) return; reset(); setSec(k); setCat('all'); setTime(SECTIONS[k].time) }

  const land = (t) => {
    setCur(t); setNotes(''); setEssay(''); setWriting(false); setEarly(false)
    if (cfg.prep) { setPhase('prep'); prep.start(cfg.prep) }
    else if (cfg.times.length) { setPhase('speak'); speak.start(time) }
    else setPhase('done')
  }
  const spin = (quick = false) => {
    if (!pool.length) return
    const bag = readBag(owner, sec)
    const { topic: chosen, bag: after } = nextTopic(pool, bag, { rotate: cat === 'all' })
    const show = () => {
      saveBag(owner, sec, after); setStamp((n) => n + 1); tellAccount(owner, chosen.id, 'show')
      setCanSkip(unseen(pool, bag).length > 1)
      land(chosen)
    }
    halt(); prep.stop(); speak.stop(); setCur(null)
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) { show(); return }

    const list = wheelNames(wheelCats, wheelCats.length > 12 ? topicsDue(pool, after) : [], chosen.category)
    const spots = list.map((c, i) => (!c || c === chosen.category ? i : -1)).filter((i) => i >= 0)
    const spot = spots[Math.floor(Math.random() * spots.length)]
    const step = 360 / list.length
    const from = angle.current
    // Six or seven full turns (two after Skip), then on to the chosen slice, somewhere in its middle half.
    const stopAt = -(spot + 0.5 + (Math.random() - 0.5) * 0.5) * step
    const to = from + (quick ? 720 : 2160 + Math.floor(Math.random() * 2) * 360) + ((((stopAt - from) % 360) + 360) % 360)
    let t0 = 0, before = from, pinAt = Math.floor(from / step), tickAt = 0, lean = 0, swapped = false
    const ms = quick ? QUICK_MS : SPIN_MS
    setPhase('spinning')

    const turn = (now) => {
      t0 = t0 || now
      const u = Math.min(1, (now - t0) / ms)
      const a = angleAt(u, from, to)
      const speed = Math.min(1, Math.abs(a - before) / 18)
      before = a
      angle.current = a
      disc.current?.setAttribute('transform', `rotate(${a} 200 200)`)
      // The names blur out at full speed. That is when a wheel with more than twelve topics changes its names.
      if (nameLayer.current) nameLayer.current.style.opacity = String(1 - 0.75 * speed)
      if (!swapped && u > 0.22) { swapped = true; setNames(list); setRest(to) }
      // Each pin pushes the pointer aside and lets it spring back, with a click.
      const pin = Math.floor(a / step), past = a / step - pin
      const push = speed > 0.5 ? -17 - 7 * Math.sin(now / 24) : past < 0.2 && u > PULL ? -26 * (past / 0.2) : 0
      lean += (push - lean) * 0.4
      pointer.current?.setAttribute('transform', `rotate(${lean} 200 6)`)
      if (pin !== pinAt && now - tickAt > 55) { tick(speed); tickAt = now }
      pinAt = pin
      if (u < 1) { frame.current = requestAnimationFrame(turn); return }
      angle.current = ((a % 360) + 360) % 360
      pointer.current?.setAttribute('transform', 'rotate(0 200 6)')
      landChime()
      setCur(chosen); setWon(spot); setPhase('landed')
      landing.current = setTimeout(() => { setWon(-1); show() }, quick ? 700 : LAND_MS)
    }
    frame.current = requestAnimationFrame(turn)
  }
  // Skip: the question goes back in the wheel and a short spin brings another.
  const skip = () => {
    saveBag(owner, sec, putBack(readBag(owner, sec), cur.id))
    setStamp((n) => n + 1)
    tellAccount(owner, cur.id, 'skip')
    reset()
    setTimeout(() => spin(true), 0)
  }
  const again = () => {
    setEarly(false); speak.stop()
    if (cfg.prep) { setPhase('prep'); prep.start(cfg.prep) } else { setPhase('speak'); speak.start(time) }
  }

  if (err) return <p className="rounded-[16px] bg-urgent-tint p-4 text-sm font-semibold">The spinner could not load: {err}</p>
  if (!topics || ready !== owner) return <p className="text-sm font-semibold text-mist">Loading the questions…</p>

  const turning = phase === 'spinning' || phase === 'landed'
  const busy = turning || phase === 'prep' || phase === 'speak'
  const showCard = cur && (phase === 'prep' || phase === 'speak' || phase === 'done')
  const wheelSize = board ? 540 : 400

  return (
    <div className="flex flex-col gap-5">
      {/* One dark stage, like the board in class: the choices on the left, the wheel or the question on the right. */}
      <section className="relative overflow-hidden rounded-[28px] bg-[linear-gradient(100deg,#10163f,#1c1b5c_55%,#2b1a5e)] text-white">
        <Stage />
        <div className={`relative grid gap-6 p-5 sm:p-8 ${showCard ? 'lg:grid-cols-[minmax(0,1fr)_auto]' : 'lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:items-center'}`}>
          {!showCard ? (
            <div className="flex flex-col gap-5">
              <div>
                <h2 className={`font-brand font-semibold leading-tight text-white [text-shadow:0_0_26px_rgba(140,150,255,.75)] ${board ? 'text-[44px]' : 'text-[34px]'}`}>{SECTIONS[sec].tab}</h2>
                <p className={`mt-1 max-w-[34rem] font-semibold text-white/75 ${board ? 'text-[19px]' : 'text-[16px]'}`}>{cfg.how}</p>
              </div>
              {/* The parts as a list, the way the test runs: Part 1, Part 2, Part 3, then Writing. */}
              <ol className="flex flex-col gap-2.5" aria-label="Part">
                {ORDER.map((k) => (
                  <li key={k}>
                    <button type="button" disabled={busy} onClick={() => pickSec(k)} aria-pressed={sec === k}
                      className={`focus-ring flex w-full max-w-[26rem] items-center gap-3 rounded-[14px] px-4 py-3 text-left disabled:opacity-60 ${sec === k ? PRIMARY : `${GLASS} text-[#ffffffe0] hover:bg-[#ffffff20]`}`}>
                      <b className={`flex-1 ${board ? 'text-[20px]' : 'text-[17px]'}`}>{SECTIONS[k].tab}</b>
                      <span className={`text-[14px] font-bold ${sec === k ? 'text-[#ffffffd0]' : 'text-[#ffffff8c]'}`}>{counts[k]} {counts[k] === 1 ? SECTIONS[k].noun : `${SECTIONS[k].noun}s`}</span>
                    </button>
                  </li>
                ))}
              </ol>
              <div className="flex flex-wrap items-end gap-4">
                <label className="flex flex-col gap-1">
                  <span className="text-[13px] font-bold text-white/70">Topic</span>
                  <select value={cat} disabled={busy} onChange={(e) => setCat(e.target.value)} style={{ backgroundColor: 'rgba(120,115,225,.28)', color: '#fff' }} className="focus-ring h-11 min-w-[14rem] rounded-[12px] border-0 px-3 text-[15px] font-bold [&>option]:text-[#1d2340]">
                    <option value="all">Every topic ({inSec.length})</option>
                    {cats.map((c) => <option key={c} value={c}>{label(c)} ({inSec.filter((t) => t.category === c).length})</option>)}
                  </select>
                </label>
                {cfg.times.length > 0 && (
                  <div className="flex flex-col gap-1">
                    <span className="text-[13px] font-bold text-white/70">Time to speak</span>
                    <div className="flex h-11 rounded-[12px] bg-[#ffffff12] shadow-[inset_0_0_0_1.5px_rgba(150,145,235,.38)] p-1">
                      {cfg.times.map((s) => (
                        <button key={s} type="button" disabled={busy} onClick={() => setTime(s)} className={`focus-ring rounded-[9px] px-3.5 text-[15px] font-extrabold ${time === s ? 'bg-[linear-gradient(100deg,#3f74e0,#7a4fe0)] text-[#fdfcff]' : 'text-white/80 hover:text-white'}`}>{nice(s)}</button>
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
                <Wheel onSpin={() => spin()} disabled={!pool.length || turning} names={names} rest={rest} won={won} spinning={phase === 'spinning'} size={wheelSize} discRef={disc} pointerRef={pointer} namesRef={nameLayer} startAngle={angle} />
                <div className="flex min-h-[3.25rem] items-center justify-center text-center" style={{ maxWidth: wheelSize }} aria-live="polite">
                  {phase === 'landed' && cur ? (
                    <b className={`spin-name font-brand font-semibold text-white ${board ? 'text-[30px] leading-tight' : 'text-[22px] leading-tight'}`}>{clean(cur.category) || 'Here it comes'}</b>
                  ) : (
                    <p className="max-w-[22rem] text-[15px] font-bold text-white/80">
                      {phase === 'spinning' ? 'Choosing…' : !pool.length ? 'No questions here yet.' : `${left} of ${pool.length} still to come. Nothing repeats until all have been shown.`}
                    </p>
                  )}
                </div>
              </>
            )}
            {showCard && phase === 'prep' && (
              <>
                <Ring left={prep.left} total={prep.total} label="Make notes" board={board} />
                <button type="button" onClick={() => { prep.stop(); setPhase('speak'); speak.start(time) }} className="focus-ring h-11 rounded-[12px] border-2 border-white/70 px-5 text-[15px] font-extrabold text-white hover:bg-white/10">Start speaking now</button>
              </>
            )}
            {showCard && phase === 'speak' && (
              <>
                <Ring left={speak.left} total={speak.total} label="Speak" board={board} />
                {speak.total - speak.left >= FINISH_AFTER
                  ? <button type="button" onClick={() => { speak.stop(); finish(true) }} className={`focus-ring h-11 rounded-[12px] px-5 text-[15px] font-extrabold ${PRIMARY}`}>I have finished</button>
                  : <span className="h-11" aria-hidden="true" />}
              </>
            )}
            {showCard && phase === 'done' && (
              <div className="flex w-full flex-col gap-3">
                {cfg.times.length > 0 && <p className="text-center font-brand text-[26px] font-semibold">{early ? 'Well done' : 'Time is up'}</p>}
                {sec === 'writing_t2' && !writing && !board && <button type="button" onClick={() => setWriting(true)} className="focus-ring h-12 rounded-[12px] bg-white px-5 text-[16px] font-extrabold text-[#1d2340]">Write your essay</button>}
                <button type="button" onClick={() => { reset(); setTimeout(() => spin(), 0) }} className={`focus-ring h-12 rounded-[12px] px-5 text-[16px] font-extrabold ${PRIMARY}`}>Spin the next {cfg.noun}</button>
                {cfg.times.length > 0 && <button type="button" onClick={again} className="focus-ring h-11 rounded-[12px] border-2 border-white/60 px-5 text-[15px] font-extrabold text-white hover:bg-white/10">Do this one again</button>}
                <button type="button" onClick={reset} className="focus-ring text-[14px] font-bold text-white/70 hover:text-white">Back to the wheel</button>
              </div>
            )}
            {showCard && canSkip && (busy || sec === 'writing_t2') && <button type="button" onClick={skip} className={`focus-ring h-11 rounded-[12px] px-5 text-[15px] font-extrabold text-[#fdfcff] hover:bg-[#ffffff20] ${GLASS}`}>Skip, give me another</button>}
            {showCard && busy && <button type="button" onClick={reset} className="focus-ring text-[14px] font-bold text-white/70 hover:text-white">Stop and go back to the wheel</button>}
          </div>
        </div>
      </section>

      {!board && !showCard && sec !== 'writing_t2' && <TopicMap map={map} part={cfg.tab} sec={sec} cat={cat} busy={busy} won={won20 === sec} onPick={(c) => setCat(c === cat ? 'all' : c)} />}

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
