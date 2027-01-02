import { useEffect, useRef, useState } from 'react'
import { Pet } from './petEngine'
import data from './petData.json'
import { outfitOf, petKey, petPic, useClothes } from './pets'

/*
 * The living Luna / Rex: breathes, blinks, looks around and dances.
 * pose: 'stand' | 'read' | 'medal'. dance: a number; every time it goes up the pet dances once. onDanced: after each dance.
 * When the device asks for reduced motion, or has no WebGL, the same picture is shown without moving.
 */
const BEAT = 250
const SIZE = 0.86, FLOOR = 0.985, FEET = 0.932 // the pet fills 86% of the box, so a jump is never cut off; FEET = where the feet are in the picture
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const REST = { headR: 0, turnX: 0, turnY: 0, headY: 0, armL: 0, armR: 0, tail: 0, bend: 0, rot: 0, sq: 0, earL: 0, earR: 0, gazeX: 0, gazeY: 0, lid: 0, smile: 0, x: 0 }

// the same steps as in the pets' own game: side steps, hops, hips round, waving to the music
const MOVES = [
  (p, k) => { Object.assign(p.to, { x: 0.07 * k, bend: 0.3 * k, headR: -0.08 * k, armL: k > 0 ? 0.3 : -0.06, armR: k < 0 ? -0.3 : 0.06, turnX: k * 0.7, rot: 0.025 * k, sq: -0.035 }); setTimeout(() => { p.to.sq = 0.02 }, 120) },
  (p, k, i) => { Object.assign(p.to, { x: 0, rot: 0, turnX: 0, headY: i % 2 ? 0.6 : -0.5, bend: 0.12 * k, armL: i % 2 ? 0.34 : 0.05, armR: i % 2 ? -0.34 : -0.05, sq: 0 }); p.jump(i % 2 ? 0.45 : 0.2) },
  (p, k, i) => { const a = ((i % 8) * Math.PI) / 4; Object.assign(p.to, { x: Math.sin(a) * 0.05, bend: Math.cos(a) * 0.42, headR: -Math.cos(a) * 0.09, headY: Math.sin(a) * 0.5, armL: 0.2 * Math.cos(a), armR: 0.2 * Math.cos(a), turnX: Math.sin(a) * 0.8, tail: k * 0.4, sq: 0 }) },
]
async function danceOnce(p, alive) {
  p.to.smile = 0.6
  for (let i = 0; i < 24 && alive(); i++) {
    MOVES[Math.floor(i / 8) % 3](p, i % 2 ? 1 : -1, i)
    p.to.lid = i % 16 > 12 ? 1 : 0
    if (i % 8 === 7) p.jump(0.8)
    await wait(BEAT)
  }
  Object.assign(p.to, REST)
  if (alive()) { p.jump(1); await wait(700) }
}

export default function LivingPet({ pet, pose = 'stand', dance = 0, onDanced, label = '', className = '' }) {
  const canvas = useRef(null)
  const engine = useRef(null)
  const [live, setLive] = useState(false)
  const poseRef = useRef(pose)
  const danced = useRef(dance)
  const doneRef = useRef(onDanced)
  const key = petKey(pet)
  const wear = outfitOf(useClothes()) // only what the student bought
  const pics = { stand: wear, read: `${wear}-read`, medal: `${wear}-medal` }

  useEffect(() => { poseRef.current = pose; doneRef.current = onDanced })

  useEffect(() => {
    const c = canvas.current
    if (!c || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return undefined
    let on = true
    let raf = 0
    let p
    const d = data[key]
    const load = async (n) => {
      const r = await fetch(petPic(key, n))
      if (!r.ok) throw Error(`${n}: ${r.status}`)
      return createImageBitmap(await r.blob(), { premultiplyAlpha: 'premultiply' })
    }
    const fit = () => {
      const k = Math.min(2, window.devicePixelRatio || 1)
      c.width = Math.max(1, Math.round(c.clientWidth * k))
      c.height = Math.max(1, Math.round(c.clientHeight * k))
    }
    const lost = (e) => { e.preventDefault(); on = false; setLive(false) }
    const ro = new ResizeObserver(fit)
    try {
      fit()
      p = Pet(c, { face: d.face, load, info: { [wear]: d.stand, [`${wear}-medal`]: d.stand, [`${wear}-read`]: wear === 'plain' ? d.plainRead : d.read } })
      p.size = SIZE
      p.floor = FLOOR
      ro.observe(c)
      c.addEventListener('webglcontextlost', lost)
      p.pose({ stand: wear, read: `${wear}-read`, medal: `${wear}-medal` }[poseRef.current]).then(() => {
        if (!on) return
        engine.current = p
        setLive(true)
        let last = performance.now()
        const loop = (now) => {
          if (!on) return
          p.render(Math.min(0.1, (now - last) / 1000), now / 1000)
          last = now
          raf = requestAnimationFrame(loop)
        }
        raf = requestAnimationFrame(loop)
      }, () => {})
    } catch { /* no WebGL: the still picture stays */ }
    // now and then the pet looks round or tilts its head
    const idle = setInterval(() => {
      if (!engine.current || engine.current.busy || document.hidden) return
      const t = engine.current.to
      const k = Math.random() < 0.5 ? -1 : 1
      if (poseRef.current === 'read') Object.assign(t, { gazeY: 0.5, headY: 0.35 })
      else if (Math.random() < 0.5) Object.assign(t, { gazeX: 0.8 * k, turnX: 0.6 * k, headR: 0.04 * k })
      else Object.assign(t, { headR: 0.12 * k, earL: -0.1 })
      setTimeout(() => { if (engine.current && !engine.current.busy) Object.assign(engine.current.to, REST) }, 1300)
    }, 4200)
    return () => {
      on = false
      engine.current = null
      clearInterval(idle)
      cancelAnimationFrame(raf)
      ro.disconnect()
      c.removeEventListener('webglcontextlost', lost)
      setLive(false)
    }
  }, [key, wear])

  // pose changes and dances, one after the other
  useEffect(() => {
    const p = engine.current
    if (!live || !p) {
      if (dance > danced.current) { danced.current = dance; const t = setTimeout(() => doneRef.current?.(), 2500); return () => clearTimeout(t) }
      return undefined
    }
    if (dance > danced.current && !p.busy) {
      danced.current = dance
      const alive = () => engine.current === p
      p.busy = true
      ;(async () => {
        await p.pose(wear, 0.06)
        await danceOnce(p, alive)
        if (!alive()) return
        p.busy = false
        await p.pose({ stand: wear, read: `${wear}-read`, medal: `${wear}-medal` }[poseRef.current], 0.12)
        doneRef.current?.()
      })()
    } else if (!p.busy) p.pose({ stand: wear, read: `${wear}-read`, medal: `${wear}-medal` }[pose], 0.12)
    return undefined
  }, [live, pose, dance, wear])

  return (
    <div className={`${/(^|\s)absolute(\s|$)/.test(className) ? '' : 'relative'} ${className}`} role="img" aria-label={label}>
      {!live && <img src={petPic(key, pics[pose])} alt="" className="absolute left-1/2 aspect-square max-w-none -translate-x-1/2" style={{ height: `${SIZE * 100}%`, top: `${(FLOOR - FEET * SIZE) * 100}%` }} />}
      <canvas key={`${key}-${wear}`} ref={canvas} aria-hidden="true" className={`absolute inset-0 h-full w-full ${live ? '' : 'opacity-0'}`} />
    </div>
  )
}
