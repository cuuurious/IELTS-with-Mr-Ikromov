import { Suspense, lazy, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { supabase } from '../../lib/supabaseClient'
import { nameBuddy, rpc } from '../../lib/fcourse'
import { withCoinName } from '../../lib/coinName'
import CoinPurse from '../coins/CoinPurse'
import { petLearn } from './petLearn'
import { SUITS, buyClothes, clothesNow, petKey, refreshClothes, wearClothes } from './pets'

const NotebookPlayer = lazy(() => import('../notebook/MistakeNotebook').then((m) => ({ default: m.NotebookPlayer })))

/*
 * THE PET'S HOUSE (2 Jan 2027, migration_221): kitchen, bathroom, bedroom, garden, toys, trips, clothes.
 * The house itself is a page in public/pets/house/luna or /rex (made by D:\Buddies\tools\tosite.py, do not edit it there).
 * It talks to the site only through window.petHouse below. Every purchase waits for the server; the house never gives IkroCoins.
 */
async function openHouse(pet, name) {
  const [{ data }, house] = await Promise.all([supabase.auth.getSession(), rpc('pet_house_get', { p_pet: pet }), refreshClothes()])
  const wardrobe = clothesNow()
  const now = { // what the house shows when it opens, and again if its page reloads by itself
    ...house.state, name, coins: house.balance, suit: wardrobe.suit, own: [...wardrobe.own],
    accs: house.own.filter((i) => i.startsWith('acc_')).map((i) => i.slice(4)),
    things: house.own.filter((i) => !i.startsWith('acc_')),
  }
  let state = house.state
  let dirty = false
  let timer = null
  const flush = async () => {
    clearTimeout(timer)
    timer = null
    if (!dirty) return
    dirty = false
    try { await rpc('pet_house_save', { p_pet: pet, p_state: state }) } catch { dirty = true } // tried again with the next change
  }
  return {
    user: data?.session?.user?.id,
    prices: { ...house.prices, ...Object.fromEntries((wardrobe.items || []).map((i) => [i.id, i.price])) },
    start: () => structuredClone(now),
    save: (s) => {
      state = structuredClone(s)
      Object.assign(now, state)
      dirty = true
      timer ||= setTimeout(flush, 3000)
    },
    buy: async (id) => {
      try {
        if (SUITS[id]) {
          await buyClothes(id)
          now.own.push(id)
          now.coins = clothesNow().balance
        } else {
          now.coins = await rpc('pet_house_buy', { p_item: id })
          if (id.startsWith('acc_')) now.accs.push(id.slice(4))
          else if (!/_food_|^trip_/.test(id)) now.things.push(id)
        }
        return now.coins
      } catch (e) { throw new Error(withCoinName(e.message)) }
    },
    wear: (suit) => { now.suit = suit; wearClothes(suit).catch(() => {}) },
    flush,
  }
}

export default function PetHouse({ pet, name, onRename, onClose }) {
  const key = petKey(pet)
  const [ready, setReady] = useState(false)
  const [error, setError] = useState('')
  const [fight, setFight] = useState(null) // the mistake monster: one page of the notebook, opened over the house
  const frame = useRef(null)
  const first = useRef({ name, onRename }) // the house opens once; a new name must not open it again
  first.current.onRename = onRename

  useEffect(() => {
    let off = false
    let house = null
    const back = document.activeElement
    const scroll = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    openHouse(key, first.current.name).then((h) => {
      if (off) return
      house = h
      window.petHouse = {
        ...h,
        learn: { ...petLearn(h.user), fight: (page) => new Promise((done) => setFight({ page, user: h.user, done })) },
        rename: async (n) => { const saved = (await nameBuddy(n)) || ''; first.current.onRename?.(saved); return saved },
      }
      setReady(true)
    }).catch((e) => !off && setError(e.message))
    const leave = () => { if (document.hidden) { frame.current?.contentWindow?.petKeep?.(); house?.flush() } }
    document.addEventListener('visibilitychange', leave)
    return () => {
      off = true
      document.removeEventListener('visibilitychange', leave)
      document.body.style.overflow = scroll
      house?.flush()
      delete window.petHouse
      refreshClothes().catch(() => {}) // the pet on the site wears what was chosen in the house
      back?.focus?.()
    }
  }, [key])

  const close = () => { frame.current?.contentWindow?.petKeep?.(); onClose() }
  useEffect(() => {
    const esc = (e) => { if (e.key === 'Escape' && !fight) onClose() }
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [onClose, fight])

  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={`${name}'s home`} className="fixed inset-0 z-[95] flex flex-col bg-panel">
      <div className="registan-band flex shrink-0 items-center justify-between gap-3 px-4 py-2 text-white">
        <h2 className="min-w-0 truncate font-brand text-[18px] font-semibold text-white sm:text-[22px]">{name}’s home</h2>
        <div className="flex shrink-0 items-center gap-2">
          <CoinPurse onBand />
          <button type="button" autoFocus onClick={close} className="focus-ring h-11 rounded-[14px] bg-[#ffffff] px-4 text-[15px] font-extrabold text-[#1d3f8f] sm:px-5">Close</button>
        </div>
      </div>
      {error ? <p role="alert" className="m-4 rounded-[14px] bg-urgent-tint px-4 py-3 text-sm font-bold text-coral">{error}</p>
        : ready ? <iframe ref={frame} src={`/pets/house/${key}/index.html`} title={`${name}'s home`} allow="microphone; autoplay" className="min-h-0 w-full flex-1 border-0" />
          : <p className="m-auto text-[15px] font-semibold text-mist">Opening the door…</p>}
      {fight && (
        <Suspense fallback={<p className="absolute inset-0 z-10 grid place-items-center bg-panel text-[15px] font-semibold text-mist">Opening the page…</p>}>
          <NotebookPlayer page={fight.page} studentId={fight.user} onClose={(left) => { setFight(null); fight.done(left ? left.length : null) }} />
        </Suspense>
      )}
    </div>,
    document.body
  )
}
