import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import LivingPet from './LivingPet'
import { CoinAmount } from '../coins/Coin'
import { withCoinName } from '../../lib/coinName'
import { SUITS, buyClothes, outfitOf, petKey, petPic, petRoom, refreshClothes, seasonNow, useClothes, wearClothes } from './pets'

/*
 * CLOTHES SHOP (2 Jan 2027, migration_209): season clothes for Luna / Rex, paid with IkroCoins.
 * Buy once, keep it. The pet wears only what the student bought.
 */
export default function PetShop({ pet, name, onClose }) {
  const key = petKey(pet)
  const box = useClothes()
  const [asking, setAsking] = useState(null) // the item that waits for "Yes, buy it"
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [dance, setDance] = useState(0)
  const close = useRef(null)
  useEffect(() => {
    refreshClothes().catch(() => {}) // coins may have been earned since the page opened
    const back = document.activeElement
    close.current?.focus()
    return () => back?.focus?.()
  }, [])
  useEffect(() => {
    const esc = (e) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [onClose])
  if (!box) return null

  const own = box.own || []
  const on = outfitOf(box)
  const season = seasonNow()
  const auto = box.suit === 'auto'
  const run = async (job, happy) => {
    setBusy(true)
    setError('')
    try {
      await job()
      setAsking(null)
      if (happy) setTimeout(() => setDance((n) => n + 1), 900) // first the new clothes, then the dance
    } catch (e) {
      setError(withCoinName(e.message))
    } finally { setBusy(false) }
  }
  const btn = 'focus-ring mt-auto min-h-11 w-full rounded-[12px] px-2 text-[14px] font-extrabold disabled:cursor-not-allowed disabled:opacity-60'

  return createPortal(
    <div className="fixed inset-0 z-[90] flex items-end justify-center bg-ink/70 sm:items-center sm:p-4" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-labelledby="petshop-h" onClick={(e) => e.stopPropagation()}
        className="grid max-h-[94dvh] w-full max-w-[920px] overflow-y-auto rounded-t-[28px] bg-panel shadow-2xl sm:rounded-[28px] md:grid-cols-[300px_minmax(0,1fr)]">
        <div className="relative h-[190px] bg-cover bg-[position:50%_82%] md:h-auto md:min-h-[440px] md:bg-[length:auto_112%] md:bg-[position:46%_100%]" style={{ backgroundImage: `url(${petRoom(key)})` }}>
          <LivingPet pet={key} dance={dance} label={`${name} ${on === 'plain' ? '' : `in the ${SUITS[on][key].toLowerCase()}`}`} className="absolute bottom-0 left-1/2 h-[200px] w-[200px] -translate-x-1/2 md:bottom-[5%] md:h-[84%] md:w-full" />{/* the pet grows with the room, so it always fits its home */}
        </div>
        <div className="min-w-0 p-4 sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 id="petshop-h" className="font-brand text-[20px] font-semibold text-brass">Clothes for {name}</h2>
              <p className="mt-1 flex items-center gap-1 text-[14px] font-semibold text-paper-dim">You have <CoinAmount value={`${box.balance} IkroCoins`} /></p>
            </div>
            <button ref={close} type="button" onClick={onClose} className="focus-ring h-11 shrink-0 rounded-[14px] border border-line px-4 text-[14px] font-extrabold hover:bg-panel-2">Close</button>
          </div>
          {error && <p role="alert" className="mt-3 rounded-[14px] bg-urgent-tint px-4 py-3 text-sm font-bold text-coral">{error}</p>}

          <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
            {(box.items || []).filter((i) => SUITS[i.id]).map(({ id, price }) => {
              const have = own.includes(id)
              const short = Math.max(0, price - box.balance)
              return (
                <li key={id} className={`flex min-w-0 flex-col items-center gap-1 rounded-[20px] border-2 p-3 text-center ${on === id ? 'border-brass bg-listening-tint' : 'border-line bg-panel'}`}>
                  <img src={petPic(key, `${id}-small`)} alt="" loading="lazy" className="h-[104px] w-[104px] object-contain" />
                  <b className="text-[15px] leading-tight">{SUITS[id][key]}</b>
                  <span className="text-[13px] font-semibold text-mist">{id === season ? 'For this season' : SUITS[id].when}</span>
                  {!have && <CoinAmount value={price} className="text-[15px] text-amber" />}
                  {have ? (
                    <button type="button" disabled={busy} onClick={() => run(() => wearClothes(on === id ? 'none' : id), on !== id)} className={`${btn} border-2 border-brass text-brass hover:bg-panel-2`}>{on === id ? 'Take off' : 'Put on'}</button>
                  ) : asking === id ? (
                    <button type="button" disabled={busy} onClick={() => run(() => buyClothes(id), true)} className={`${btn} bg-saffron text-onsaffron`}>{busy ? 'Buying…' : 'Yes, buy it'}</button>
                  ) : (
                    <button type="button" disabled={busy || short > 0} onClick={() => { setError(''); setAsking(id) }} className={`${btn} ${short ? 'bg-panel-2 text-paper' : 'bg-saffron text-onsaffron'}`}>{short ? `${short} more to go` : 'Buy'}</button>
                  )}
                </li>
              )
            })}
          </ul>
          {own.length > 0 && (
            <label className="mt-4 flex min-h-11 cursor-pointer items-center gap-3 text-[14px] font-semibold">
              <input type="checkbox" checked={auto} disabled={busy} onChange={() => run(() => wearClothes(auto ? (on === 'plain' ? 'none' : on) : 'auto'))} className="h-5 w-5 accent-[var(--color-brass)]" />
              Change clothes by season. {name} uses only the clothes you own.
            </label>
          )}
        </div>
      </div>
    </div>,
    document.body
  )
}
