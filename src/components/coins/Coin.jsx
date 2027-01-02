import { useEffect, useRef } from 'react'
import { COIN } from '../../lib/ikrocoin'

/*
 * IkroCoin (2027-01-02): the coin pictures, the amount chip and YouTube
 * helpers shared by the student Coins page and the teacher admin.
 * Pictures live in public/coins. The face is unreadable below about
 * 40px, so small places use CoinIcon (crown only).
 */
export function CoinIcon({ className = 'h-5 w-5' }) {
  return <img src={COIN.small} alt="" aria-hidden="true" className={`inline-block shrink-0 ${className}`} />
}

export function CoinAmount({ value, className = '' }) {
  return (
    <span className={`inline-flex items-center gap-1 font-extrabold tabular-nums ${className}`}>
      <CoinIcon className="h-[1.15em] w-[1.15em]" />
      {value}
    </span>
  )
}

const LAYERS = 10
const FACE = { position: 'absolute', inset: 0, width: '100%', height: '100%', borderRadius: '50%' }

/** The two-sided coin, turning slowly. A tap gives it a quick spin. Still when the device asks for less motion. */
export function CoinSpin({ size = 140, className = '' }) {
  const body = useRef(null)
  const anim = useRef(null)
  const timers = useRef([])
  const thick = size * 0.06

  useEffect(() => {
    const el = body.current
    if (!el?.animate || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return undefined
    // Rests on each face and turns quickly between them, so the face is seen most of the time.
    const at = (deg, offset) => ({ transform: `rotateX(-7deg) rotateY(${deg}deg)`, offset, easing: 'ease-in-out' })
    const a = el.animate([at(-16, 0), at(16, 0.38), at(164, 0.5), at(196, 0.88), at(344, 1)], { duration: 9000, iterations: Infinity })
    anim.current = a
    return () => {
      timers.current.forEach(clearTimeout)
      a.cancel()
    }
  }, [])

  const spin = () => {
    const a = anim.current
    if (!a) return
    timers.current.forEach(clearTimeout)
    timers.current = [12, 9, 6, 4, 2.5, 1.5, 1].map((rate, i) => setTimeout(() => a.updatePlaybackRate(rate), i * 220))
  }

  return (
    <button
      type="button"
      onClick={spin}
      aria-label="Spin the IkroCoin"
      className={`rounded-full border-0 bg-transparent p-0 ${className}`}
      style={{ width: size, height: size, perspective: size * 4 }}
    >
      <span ref={body} style={{ display: 'block', position: 'relative', width: '100%', height: '100%', transformStyle: 'preserve-3d', transform: 'rotateX(-7deg) rotateY(-16deg)' }}>
        {Array.from({ length: LAYERS }, (_, i) => (
          <span key={i} style={{ ...FACE, background: 'repeating-conic-gradient(#8f5503 0 1.5deg, #f6bb38 1.5deg 3deg)', transform: `translateZ(${(i / (LAYERS - 1) - 0.5) * thick}px)` }} />
        ))}
        <img src={COIN.front} alt="" draggable="false" style={{ ...FACE, backfaceVisibility: 'hidden', transform: `translateZ(${thick / 2 + 0.6}px)` }} />
        <img src={COIN.back} alt="" draggable="false" style={{ ...FACE, backfaceVisibility: 'hidden', transform: `rotateY(180deg) translateZ(${thick / 2 + 0.6}px)` }} />
      </span>
    </button>
  )
}

// "https://youtu.be/ID", "watch?v=ID", "/shorts/ID", "/embed/ID" -> ID
export function youtubeId(url) {
  const s = String(url || '').trim()
  const m =
    s.match(/youtu\.be\/([\w-]{6,})/) ||
    s.match(/[?&]v=([\w-]{6,})/) ||
    s.match(/youtube(?:-nocookie)?\.com\/(?:embed|shorts|live)\/([\w-]{6,})/)
  return m ? m[1] : null
}

export const SKILL_TONES = {
  listening: 'bg-listening-tint text-listening',
  reading: 'bg-reading-tint text-reading',
  writing: 'bg-writing-tint text-writing',
  speaking: 'bg-speaking-tint text-speaking',
  vocab: 'bg-vocab-tint text-vocab',
  general: 'bg-[color-mix(in_srgb,var(--color-brass)_12%,var(--color-panel))] text-brass',
}

export const SKILL_GRADIENT = {
  listening: 'linear-gradient(135deg,#1f4e8c,#3f86d6)',
  reading: 'linear-gradient(135deg,#0f6e63,#22a596)',
  writing: 'linear-gradient(135deg,#7a4a1c,#c47a36)',
  speaking: 'linear-gradient(135deg,#5a3487,#9365c9)',
  vocab: 'linear-gradient(135deg,#8a6100,#d2a12c)',
  general: 'linear-gradient(135deg,#2456b0,#1a9bb5)',
}
