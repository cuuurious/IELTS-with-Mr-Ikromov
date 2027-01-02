import PetPic from '../pets/PetPic'
import { useClothes } from '../pets/pets'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { BUDDY, buddyOf } from './Buddies'

/*
 * FOUNDATION: student lesson map (29 Dec 2026, Command 8 of the 29 Dec command list).
 * 36 round lessons on a winding path in three areas (Meadow, Forest, Hills). The buddy sits on today's lesson and jumps
 * to the next one when a lesson is finished. CSS-only animation; nothing moves when the device asks for reduced motion.
 * The map only shows: opening a lesson still goes through the page's own buttons, so locked lessons stay locked.
 */
export const AREAS = [
  { m: 1, key: 'meadow', name: 'The Meadow', tint: 'rgba(42,164,94,.10)', hill: 'rgba(42,164,94,.16)', text: 'text-reading' },
  { m: 2, key: 'forest', name: 'The Forest', tint: 'rgba(23,150,150,.10)', hill: 'rgba(23,150,150,.17)', text: 'text-reading' },
  { m: 3, key: 'hills', name: 'The Hills', tint: 'rgba(124,92,200,.10)', hill: 'rgba(124,92,200,.16)', text: 'text-speaking' },
]
const SIZE_D = { today: 120, fin: 84, late: 84, catch: 76, bonus: 66, lock: 74 }
const SIZE_P = { today: 104, fin: 70, late: 70, catch: 66, bonus: 58, lock: 64 }

/** One lesson's map state. l = a row of fcourse_my_path; today = the lesson number the student is on. */
export function mapState(l, today) {
  if (l.finished) return l.late ? 'late' : 'fin'
  if (l.lesson === today) return 'today'
  if (l.state === 'locked') return 'lock'
  if (l.state === 'catchup') return 'bonus'
  return 'catch'
}
/** The lesson the student is on: the latest open lesson (not a bonus lesson); if it is finished, the next one. */
export function todayOf(path) {
  const open = (path || []).filter((l) => l.state === 'open')
  const cur = open.length ? open[open.length - 1] : (path || []).find((l) => l.state !== 'catchup') || null
  if (!cur) return null
  return cur.finished ? Math.min(36, cur.lesson + 1) : cur.lesson
}
const usePrefersReducedMotion = () => {
  const [r, setR] = useState(() => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
  useEffect(() => {
    const m = window.matchMedia?.('(prefers-reduced-motion: reduce)')
    if (!m) return undefined
    const f = () => setR(m.matches)
    m.addEventListener?.('change', f)
    return () => m.removeEventListener?.('change', f)
  }, [])
  return r
}

/* Positions: computer = each month two rows of six (snake), phone = one winding column. */
function layout(width) {
  const phone = width < 640
  const pts = []
  const bands = []
  if (!phone) {
    const pad = Math.max(70, width * 0.09), bandH = 500, gap = 20
    const step = (width - 2 * pad) / 5
    for (let m = 0; m < 3; m++) {
      const top = m * (bandH + gap)
      bands.push({ top, height: bandH })
      for (let j = 0; j < 12; j++) {
        const row = Math.floor(j / 6), col = row === 0 ? j : 11 - j
        const wob = [0, 16, 6, -12, -8, 12][col] // a gentle wave, as in the design
        pts.push({ x: pad + col * step, y: top + (row === 0 ? 205 : 405) + wob * (row ? -1 : 1) })
      }
    }
    return { phone, pts, bands, height: 3 * bandH + 2 * gap, sizes: SIZE_D }
  }
  const cx = width / 2, amp = Math.min(95, width * 0.27), stepY = 132, head = 74
  let y = 0
  for (let m = 0; m < 3; m++) {
    const top = y
    y += head + 170 // room for the month name and for the buddy on the first lesson of a month
    for (let j = 0; j < 12; j++) {
      const i = m * 12 + j
      pts.push({ x: cx + amp * Math.sin(i * 0.95), y })
      y += stepY
    }
    bands.push({ top, height: y - top - 40 })
    y += 10
  }
  return { phone, pts, bands, height: y, sizes: SIZE_P }
}
/** Smooth path (Catmull-Rom to Bezier) through points. */
function smooth(p) {
  if (p.length < 2) return ''
  let d = `M${p[0].x},${p[0].y}`
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[i - 1] || p[i], b = p[i], c = p[i + 1], e = p[i + 2] || c
    d += ` C${b.x + (c.x - a.x) / 6},${b.y + (c.y - a.y) / 6} ${c.x - (e.x - b.x) / 6},${c.y - (e.y - b.y) / 6} ${c.x},${c.y}`
  }
  return d
}

const NODE_CLS = {
  fin: 'lm-fin', late: 'lm-late', today: 'lm-today', catch: 'lm-catch', bonus: 'lm-bonus', lock: 'lm-lock',
}
const CSS = `
.lm-node{border:0;border-radius:9999px;display:grid;place-items:center;font-family:Unbounded,var(--font-brand,sans-serif);font-weight:700;position:relative;cursor:pointer;transition:background .5s,box-shadow .5s,transform .15s}
.lm-node:focus-visible{outline:3px solid #e6a33a;outline-offset:4px}
.lm-node:active{transform:translateY(2px)}
.lm-fin{background:radial-gradient(circle at 35% 28%,#2aa45e,#13813f);color:#fff;box-shadow:0 6px 0 #0f6a37,0 0 0 4px #fff,0 6px 0 4px #fff,0 14px 16px rgba(15,60,35,.35)}
.lm-late{background:radial-gradient(circle at 35% 28%,#ffd98c,#e6a33a);color:#3d2700;box-shadow:0 6px 0 #b0760f,0 0 0 4px #fff,0 6px 0 4px #fff,0 14px 16px rgba(90,55,0,.3)}
.lm-today{background:radial-gradient(circle at 35% 28%,#7ea6f2,#2456b0);color:#fff;box-shadow:0 8px 0 #173f86,0 0 0 8px #fff,0 0 0 14px rgba(230,163,58,.92);animation:lm-pulse 2.2s ease-in-out infinite}
.lm-catch{background:#fff0ec;color:#b6452c;box-shadow:0 0 0 3px #e9856c,0 5px 0 rgba(233,133,108,.45)}
.lm-bonus{background:rgba(255,255,255,.88);color:#56627a;border:3px dashed #8d9bb8}
.lm-lock{background:#dde3ef;color:#56627a;box-shadow:0 5px 0 #a9b5cc,0 10px 12px rgba(30,45,60,.25)}
.lm-tick{position:absolute;right:-4px;top:-4px;width:26px;height:26px;border-radius:9999px;background:#fff;display:grid;place-items:center;box-shadow:0 2px 4px rgba(0,0,0,.15)}
.lm-lbl{position:absolute;left:50%;transform:translateX(-50%);white-space:nowrap;font:700 12px/1.2 inherit;color:#2b3752;background:rgba(255,255,255,.9);border-radius:8px;padding:3px 7px;pointer-events:none}
.lm-sel{outline:3px solid rgba(36,86,176,.55);outline-offset:5px}
.lm-buddy{position:absolute;transform:translate(-50%,-100%);pointer-events:none;transition:left .9s cubic-bezier(.3,.7,.4,1),top .9s cubic-bezier(.3,.7,.4,1);z-index:3}
.lm-buddy img{display:block;width:100%;height:auto;transform-origin:50% 100%;animation:lm-breathe 3.4s ease-in-out infinite}
.lm-buddy.lm-luna img{animation:lm-breathe 3.4s ease-in-out infinite,lm-hop 9s ease-in-out 2s infinite}
.lm-buddy.lm-rex img{animation:lm-breathe 3.4s ease-in-out infinite,lm-shake 11s ease-in-out 3s infinite}
.lm-buddy.lm-jump img{animation:lm-jump .9s ease-out 1}
.lm-stars{position:absolute;transform:translate(-50%,-100%);font:800 18px Unbounded,sans-serif;color:#e6a33a;text-shadow:0 2px 0 #fff;animation:lm-float 1.6s ease-out forwards;pointer-events:none;z-index:4}
@keyframes lm-pulse{0%,100%{box-shadow:0 8px 0 #173f86,0 0 0 8px #fff,0 0 0 14px rgba(230,163,58,.92)}50%{box-shadow:0 8px 0 #173f86,0 0 0 8px #fff,0 0 0 20px rgba(230,163,58,.45)}}
@keyframes lm-breathe{0%,100%{transform:scale(1,1)}50%{transform:scale(1.015,.985)}}
@keyframes lm-hop{0%,86%,100%{translate:0 0}89%{translate:0 -16px}92%{translate:0 0}95%{translate:0 -10px}98%{translate:0 0}}
@keyframes lm-shake{0%,90%,100%{rotate:0deg}92%{rotate:-4deg}94%{rotate:4deg}96%{rotate:-3deg}98%{rotate:2deg}}
@keyframes lm-jump{0%{translate:0 0}40%{translate:0 -60px}100%{translate:0 0}}
@keyframes lm-float{0%{opacity:0;translate:0 0}15%{opacity:1}100%{opacity:0;translate:0 -70px}}
@media (prefers-reduced-motion: reduce){.lm-today,.lm-buddy img,.lm-buddy.lm-luna img,.lm-buddy.lm-rex img,.lm-buddy.lm-jump img,.lm-stars{animation:none!important}.lm-buddy{transition:none!important}}
`
/* The ground of one month (made in Gemini, 2 Jan 2027): one wide picture on a computer; on a phone the tall picture again and
   again down the long band, every second one mirrored, each fading into the one above. */
function Ground({ area, phone, width, height }) {
  if (!phone) return <img src={`/map/${area}-wide.webp`} alt="" draggable="false" className="absolute inset-0 h-full w-full object-cover" />
  const h = Math.round(width * 16 / 9), over = Math.round(h * 0.16), fade = `linear-gradient(transparent, #000 ${over}px)`
  return Array.from({ length: Math.ceil((height - over) / (h - over)) }, (_, i) => (
    <img key={i} src={`/map/${area}-tall.webp`} alt="" draggable="false" loading="lazy" className="absolute left-0 w-full max-w-none"
      style={{ top: i * (h - over), height: h, transform: i % 2 ? 'scaleX(-1)' : undefined, maskImage: i ? fade : undefined, WebkitMaskImage: i ? fade : undefined }} />
  ))
}
function Tick() {
  return <span className="lm-tick" aria-hidden="true"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="#13813f" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.2 4.2L19 7" /></svg></span>
}
function Lock() {
  return <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2.5" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>
}

/**
 * path: rows of fcourse_my_path. buddy: 'luna' | 'rex'. selected / onSelect: the lesson shown in the card above.
 * lastSeen: the lesson the map showed last time (for the jump). onSeen(n): save it.
 */
export default function LessonMap({ path, buddy, petName, selected, onSelect, lastSeen, onSeen }) {
  const wrap = useRef(null)
  const [width, setWidth] = useState(0)
  const reduced = usePrefersReducedMotion()
  useLayoutEffect(() => {
    const el = wrap.current
    if (!el) return undefined
    const ro = new ResizeObserver(([e]) => setWidth(Math.round(e.contentRect.width)))
    ro.observe(el)
    setWidth(el.clientWidth)
    return () => ro.disconnect()
  }, [])
  const today = useMemo(() => todayOf(path), [path])
  const join = useMemo(() => (path || []).find((l) => l.state !== 'catchup')?.lesson || 1, [path])
  const L = useMemo(() => (width ? layout(width) : null), [width])
  const B = buddyOf(buddy, petName) || BUDDY.luna
  const clothes = useClothes()

  // the buddy's lesson, and the one-time jump from the last lesson the student saw
  const [at, setAt] = useState(null)
  const [jump, setJump] = useState(null) // { stars, lesson }
  useEffect(() => {
    if (!today) return undefined
    const from = lastSeen && lastSeen < today ? lastSeen : null
    if (!from || reduced) { setAt(today); if (lastSeen !== today) onSeen?.(today); return undefined }
    setAt(from)
    const stars = (path || []).filter((l) => l.lesson >= from && l.lesson < today && l.finished).reduce((s, l) => s + (l.points || 0), 0)
    const t1 = setTimeout(() => { setAt(today); setJump({ stars, lesson: from }) }, 700)
    const t2 = setTimeout(() => { setJump(null); onSeen?.(today) }, 2600)
    return () => { clearTimeout(t1); clearTimeout(t2) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [today, reduced])

  // on a phone, scroll to today's lesson once
  const scrolled = useRef(false)
  useEffect(() => {
    if (!L || !today || scrolled.current || !L.phone) return
    scrolled.current = true
    const p = L.pts[today - 1]
    const top = (wrap.current?.getBoundingClientRect().top || 0) + window.scrollY + p.y - window.innerHeight / 2
    window.scrollTo({ top: Math.max(0, top), behavior: reduced ? 'auto' : 'smooth' })
  }, [L, today, reduced])

  if (!path?.length) return null
  const pts = L?.pts || []
  const solidTo = Math.max(join, Math.min(36, today || join))
  return (
    <div ref={wrap} className="relative w-full select-none" style={{ height: L ? L.height : 600 }}>
      <style>{CSS}</style>
      {L && (
        <>
          {L.bands.map((b, m) => (
            <div key={m} className="absolute inset-x-0 overflow-hidden rounded-[28px]" style={{ top: b.top, height: b.height, background: AREAS[m].tint }}>
              <Ground area={AREAS[m].key} phone={L.phone} width={width} height={b.height} />
            </div>
          ))}
          <svg className="pointer-events-none absolute inset-0" width={width} height={L.height} aria-hidden="true">
            <path d={smooth(pts)} fill="none" stroke="rgba(255,255,255,.95)" strokeWidth="13" strokeLinecap="round" />
            <path d={smooth(pts)} fill="none" stroke="#aebad3" strokeWidth="4" strokeDasharray="1 11" strokeLinecap="round" />
            {solidTo > join && <path d={smooth(pts.slice(join - 1, solidTo))} fill="none" stroke="#15873f" strokeWidth="7" strokeLinecap="round" />}
          </svg>
          {/* above the road, so the road never runs through the words */}
          {L.bands.map((b, m) => <span key={`n${m}`} className={`pointer-events-none absolute left-1/2 z-[1] -translate-x-1/2 whitespace-nowrap rounded-xl bg-panel px-3.5 py-1.5 text-[13px] font-extrabold shadow-sm ${AREAS[m].text}`} style={{ top: b.top + 20 }}>Month {m + 1} · {AREAS[m].name} · lessons {m * 12 + 1}–{m * 12 + 12}</span>)}
          {path.map((l) => {
            const s = mapState(l, today)
            const size = L.sizes[s]
            const p = pts[l.lesson - 1]
            const next = s === 'lock' && l.lesson === (today || 0) + 1
            const label = s === 'fin' || s === 'late' ? `${l.points || 0} stars` : s === 'today' ? 'Today' : s === 'catch' ? 'Catch up' : s === 'bonus' ? 'Bonus' : next ? 'Opens after your next class' : ''
            const word = { fin: 'finished', late: 'finished late', today: 'today', catch: 'catch up', bonus: 'bonus lesson', lock: 'locked' }[s]
            return (
              <div key={l.lesson} className="absolute" style={{ left: p.x, top: p.y, width: size, height: size, transform: 'translate(-50%,-50%)', zIndex: s === 'today' ? 2 : 1 }}>
                <button type="button" onClick={() => onSelect?.(l.lesson)} aria-label={`Lesson ${l.lesson}, ${word}`} aria-pressed={selected === l.lesson}
                  className={`lm-node h-full w-full ${NODE_CLS[s]} ${selected === l.lesson && s !== 'today' ? 'lm-sel' : ''}`} style={{ fontSize: s === 'today' ? size * 0.32 : size * 0.26 }}>
                  {s === 'lock' ? <Lock /> : l.lesson}
                  {(s === 'fin' || s === 'late') && <Tick />}
                </button>
                {/* hide the label that the buddy would sit on (lesson right above today) */}
                {label && !(at && l.lesson !== at && Math.abs(p.x - pts[at - 1].x) < 70 && pts[at - 1].y - p.y > 0 && pts[at - 1].y - p.y < 230) && <span className="lm-lbl" style={{ top: size + 8 }}>{label}</span>}
              </div>
            )
          })}
          {/* 2 Jan 2027 (Jasur): clothes follow the place. In the Hills the pet puts on its mountain jacket, if the student owns it and lets clothes change by themselves. */}
          {at && (
            <div className={`lm-buddy lm-${buddy === 'rex' ? 'rex' : 'luna'} ${jump ? 'lm-jump' : ''}`}
              style={{ left: pts[at - 1].x, top: pts[at - 1].y - L.sizes.today * 0.42, width: L.phone ? 104 : 122 }}>
              <PetPic pet={buddy} outfit={AREAS[Math.ceil(at / 12) - 1]?.key === 'hills' && clothes?.suit === 'auto' && clothes.own?.includes('mountain') ? 'mountain' : undefined} label={`${B.name} the ${B.animal}`} className="block h-auto w-full" />
            </div>
          )}
          {jump && jump.stars > 0 && <span className="lm-stars" style={{ left: pts[today - 1].x, top: pts[today - 1].y - L.sizes.today * 1.3 }}>+{jump.stars} stars</span>}
        </>
      )}
    </div>
  )
}
