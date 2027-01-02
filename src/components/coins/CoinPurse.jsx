import { useEffect, useRef } from 'react'
import { useAuth } from '../../context/AuthContext'
import { COIN } from '../../lib/ikrocoin'
import { addPurse, useCoinPurse } from '../../lib/coinPurse'

/*
 * The student's IkroCoins, always in view (2 Jan 2027). It sits in the top bar of every student page and of every
 * full-screen lesson or practice page. Not in the Mock Center and not in its tests: Jasur wants no coins there.
 * Teachers and examiners never see it. `onBand` = on the blue band.
 */
export default function CoinPurse({ onClick, onBand = false }) {
  const { profile } = useAuth()
  const id = profile?.role === 'student' ? profile.id : null
  return id ? <Purse userId={id} onClick={onClick} onBand={onBand} /> : null
}

function Purse({ userId, onClick, onBand }) {
  const box = useRef(null)
  const coins = useCoinPurse()
  useEffect(() => addPurse(box.current, userId), [userId])
  const Tag = onClick ? 'button' : 'span'
  const label = coins == null ? 'Your IkroCoins' : `You have ${coins} IkroCoin${coins === 1 ? '' : 's'}`
  return (
    <Tag
      ref={box}
      {...(onClick ? { type: 'button', onClick } : { role: 'img' })}
      aria-label={label}
      title={label}
      className={`inline-flex h-[42px] shrink-0 items-center gap-1.5 rounded-[14px] pl-1 pr-2.5 sm:pr-3 ${onBand ? 'bg-white/15 text-white' : 'bg-panel-2 text-paper'} ${onClick ? 'focus-ring hover:bg-line' : ''}`}
    >
      <img src={COIN.front128} alt="" width="36" height="36" className="h-9 w-9 shrink-0" />
      <span className="min-w-[1ch] text-center font-brand text-[15px] font-semibold tabular-nums">{coins == null ? '' : coins.toLocaleString('en-US')}</span>
    </Tag>
  )
}
