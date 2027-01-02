import { useSyncExternalStore } from 'react'
import { flyCoins } from '../components/coins/coinFlight'
import { supabase } from './supabaseClient'

/*
 * THE STUDENT'S IKROCOINS ON EVERY PAGE (2 Jan 2027): one number for the whole site.
 * CoinPurse.jsx draws it; coinFlight.js throws the coins.
 *
 * The database pays (migration_208), so the page finds out by asking my_coins again:
 *   - a moment after anything is saved ('ielts-saved', sent by supabaseClient.js),
 *   - when the student comes back to the tab, and once a minute (AI marks arrive later).
 * It asks only while a purse is on the screen, so never inside the Mock Center. What was earned there, or while
 * the student was away, flies in the next time a purse is shown: the last number seen is kept on the device.
 */
const QUIET_MS = 6000 // at most one question to the server in this time
const MINUTE = 60000

let owner = null
let real = null // what the server said last
let shown = null // what the purse shows; runs behind `real` while coins are flying
let flying = false
let purses = [] // elements on the screen, the newest last
let askedAt = 0
let timer = null
let tick = null
const ears = new Set()

const seenKey = () => `ikro_seen:${owner}`
function show(n) {
  shown = n
  try { localStorage.setItem(seenKey(), String(n)) } catch { /* private window */ }
  ears.forEach((f) => f())
}
const hear = (f) => { ears.add(f); return () => ears.delete(f) }
export const useCoinPurse = () => useSyncExternalStore(hear, () => shown)

/** How many coins fly for an amount, and what each one is worth. The parts always add up to the amount. */
export function splitCoins(amount, most = 12) {
  const n = Math.min(most, Math.max(1, amount))
  return Array.from({ length: n }, (_, i) => Math.floor(((i + 1) * amount) / n) - Math.floor((i * amount) / n))
}

const target = () => [...purses].reverse().find((el) => el.getClientRects().length > 0) || null

async function settle() {
  if (flying || real == null || real === shown) return
  if (shown == null || real < shown) return show(real) // first time here, or something was bought
  const to = target()
  if (!to || document.visibilityState === 'hidden') return // flies when the student is looking
  flying = true
  const who = owner
  const goal = real
  const parts = splitCoins(goal - shown)
  try {
    await flyCoins({ parts, to, onLand: (n) => { if (who === owner) show(shown + n) } })
  } catch { /* the number below is still right */ }
  flying = false
  if (who !== owner) return
  if (shown !== goal) show(goal)
  settle() // more may have come in meanwhile
}

async function ask() {
  clearTimeout(timer)
  timer = null
  if (!owner || !purses.length || document.visibilityState === 'hidden') return
  askedAt = Date.now()
  const who = owner
  const { data, error } = await supabase.rpc('my_coins')
  if (error || who !== owner || typeof data !== 'number') return
  real = data
  settle()
}

/** Look again soon. Many calls close together make one question. */
export function checkCoins(wait = 700) {
  if (timer || !purses.length) return
  timer = setTimeout(ask, Math.max(wait, askedAt + QUIET_MS - Date.now()))
}
const onSaved = () => checkCoins()
const onBack = () => { if (document.visibilityState === 'visible') { settle(); checkCoins(200) } }

/** A purse is on the screen. Returns the function that takes it away. */
export function addPurse(el, userId) {
  if (owner !== userId) {
    owner = userId
    real = null
    askedAt = 0
    let seen = null
    try { seen = localStorage.getItem(seenKey()) } catch { /* private window */ }
    shown = seen != null && Number.isFinite(Number(seen)) ? Number(seen) : null
    ears.forEach((f) => f())
  }
  if (!purses.length) {
    window.addEventListener('ielts-saved', onSaved)
    document.addEventListener('visibilitychange', onBack)
    tick = setInterval(() => checkCoins(0), MINUTE)
  }
  purses = [...purses, el]
  checkCoins(500)
  return () => {
    purses = purses.filter((x) => x !== el)
    if (purses.length) return
    window.removeEventListener('ielts-saved', onSaved)
    document.removeEventListener('visibilitychange', onBack)
    clearInterval(tick)
    clearTimeout(timer)
    timer = null
  }
}
