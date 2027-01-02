import { COIN } from '../../lib/ikrocoin'

/*
 * Coins fly into the purse (2 Jan 2027). They jump out of the place the student last tapped
 * (or the dancing pet, or the middle of the screen), then go to the purse one after another.
 * Taps go through them. With "less motion" on, only the number and "+12" change.
 */
let tap = null
if (typeof window !== 'undefined') {
  window.addEventListener('pointerdown', (e) => { tap = { x: e.clientX, y: e.clientY, at: Date.now() } }, { capture: true, passive: true })
}

const SIZE = 52
const wait = (ms) => new Promise((done) => setTimeout(done, ms))
const middle = (r) => ({ x: r.left + r.width / 2, y: r.top + r.height / 2 })

function startPoint() {
  const pet = document.querySelector('[aria-label="Your buddy is dancing"]')?.getBoundingClientRect()
  if (pet?.width) return middle(pet)
  if (tap && Date.now() - tap.at < 6000) return tap
  return { x: window.innerWidth / 2, y: window.innerHeight / 2 }
}

function face(src, turned) {
  const img = new Image()
  img.src = src
  img.alt = ''
  img.style.cssText = `position:absolute;inset:0;width:100%;height:100%;backface-visibility:hidden;${turned ? 'transform:rotateY(180deg);' : ''}`
  return img
}

function plus(layer, to, amount) {
  const r = to.getBoundingClientRect()
  const el = document.createElement('div')
  el.textContent = `+${amount}`
  el.style.cssText = `position:absolute;left:${r.left + r.width / 2}px;top:${r.bottom + 6}px;padding:3px 11px;border-radius:12px;background:#e6a33a;color:#17213a;font-weight:800;font-size:17px;line-height:24px;box-shadow:0 6px 18px -6px rgba(20,22,45,.5)`
  layer.append(el)
  return el.animate([
    { transform: 'translate(-50%,-8px) scale(.6)', opacity: 0 },
    { transform: 'translate(-50%,0) scale(1)', opacity: 1, offset: 0.12 },
    { transform: 'translate(-50%,0) scale(1)', opacity: 1, offset: 0.8 },
    { transform: 'translate(-50%,-6px) scale(1)', opacity: 0 },
  ], { duration: 2600, easing: 'ease-out', fill: 'both' }).finished
}

export async function flyCoins({ parts, to, onLand }) {
  const amount = parts.reduce((a, b) => a + b, 0)
  const layer = document.createElement('div')
  layer.setAttribute('aria-hidden', 'true')
  layer.style.cssText = 'position:fixed;inset:0;z-index:99990;pointer-events:none;overflow:hidden'
  // In full screen only what is inside that element can be seen.
  ;(document.fullscreenElement || document.body).append(layer)
  try {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      onLand(amount)
      await plus(layer, to, amount)
      return
    }
    const from = startPoint()
    const end = middle((to.querySelector('img') || to).getBoundingClientRect())
    const landed = parts.map(async (worth, i) => {
      const around = (i / parts.length) * Math.PI * 2 + Math.random() * 0.5
      const far = parts.length === 1 ? 0 : 46 + Math.random() * 44
      const at = (x, y, size) => `translate(${x - SIZE / 2}px,${y - SIZE / 2}px) scale(${size})`
      const out = { x: from.x + Math.cos(around) * far, y: from.y + Math.sin(around) * far * 0.8 - 46 }
      // The path bends: across first, then up into the purse.
      const bend = { x: out.x + (end.x - out.x) * 0.62, y: out.y + (end.y - out.y) * 0.34 }
      const coin = document.createElement('div')
      coin.style.cssText = `position:absolute;left:0;top:0;width:${SIZE}px;height:${SIZE}px;perspective:300px;filter:drop-shadow(0 5px 6px rgba(20,22,45,.3))`
      const body = document.createElement('div')
      body.style.cssText = 'position:absolute;inset:0;transform-style:preserve-3d'
      body.append(face(COIN.front128), face(COIN.back128, true))
      coin.append(body)
      layer.append(coin)
      const delay = i * 75
      const duration = 1250
      body.animate([{ transform: 'rotateY(0deg)' }, { transform: `rotateY(${i % 2 ? -720 : 720}deg)` }], { duration, delay, easing: 'ease-in-out', fill: 'both' })
      await coin.animate([
        { transform: at(from.x, from.y, 0.2), opacity: 0, easing: 'cubic-bezier(.2,.9,.3,1)' },
        { transform: at(out.x, out.y, 1), opacity: 1, offset: 0.34, easing: 'ease-in' },
        { transform: at(bend.x, bend.y, 0.9), opacity: 1, offset: 0.72, easing: 'linear' },
        { transform: at(end.x, end.y, 0.6), opacity: 1 },
      ], { duration, delay, fill: 'both' }).finished
      coin.remove()
      onLand(worth)
      to.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.1)' }, { transform: 'scale(1)' }], { duration: 170, easing: 'ease-out' })
      if (i === 0) plus(layer, to, amount)
    })
    await Promise.all(landed)
    await wait(1900) // the "+12" stays a little longer
  } finally {
    layer.remove()
  }
}
