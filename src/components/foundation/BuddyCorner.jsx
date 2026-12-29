import { useCallback, useEffect, useState } from 'react'
import BuddyFigure from './BuddyFigure'
import { buddyAct, buddyGet } from '../../lib/fcourse'

/*
 * FOUNDATION: Luna's / Rex's corner (29 Dec 2026, Command 8c; design picture 05, 05b, 05c).
 * Feed, dress, care and choose a home with stars. Prices and the star balance are checked on the
 * server (migration_174); spending never lowers earned stars or the ranking.
 */
export const HOMES = {
  luna: [
    { id: 'default', name: 'Starry hill', price: 0, sky: 'linear-gradient(#1d1b57,#3b2f8f)', ground: '#5a3fb5' },
    { id: 'meadow', name: 'Flower meadow', price: 60, sky: 'linear-gradient(#8fd3ff,#d9f3ff)', ground: '#6cc36a' },
    { id: 'burrow', name: 'Cosy burrow', price: 120, sky: 'linear-gradient(#7a4b2a,#a8703f)', ground: '#5b3a1f' },
    { id: 'rainbow', name: 'Rainbow sky', price: 200, sky: 'linear-gradient(#ffd6ec,#cfe8ff 60%,#fff2c9)', ground: '#9be3a6' },
  ],
  rex: [
    { id: 'default', name: 'Starry hill', price: 0, sky: 'linear-gradient(#1d1b57,#3b2f8f)', ground: '#5a3fb5' },
    { id: 'forest', name: 'Pine forest', price: 60, sky: 'linear-gradient(#143b2e,#2d6b4f)', ground: '#1f5a3a' },
    { id: 'camp', name: 'Mountain camp', price: 120, sky: 'linear-gradient(#ff9a62,#7b4fb3)', ground: '#3b2d5e' },
    { id: 'aurora', name: 'Northern lights', price: 200, sky: 'linear-gradient(#0b1a3a,#0f6b6b 70%,#32d1a1)', ground: '#12304f' },
  ],
}
const FOOD = {
  luna: [['carrot', '🥕', 'Carrot', 6, 15], ['strawberries', '🍓', 'Strawberries', 9, 25], ['cupcake', '🧁', 'Cupcake', 14, 45], ['salad', '🥗', 'Garden salad', 20, 60], ['cake', '🍰', 'Carrot cake', 30, 90]],
  rex: [['sausage', '🌭', 'Sausage', 6, 15], ['bone', '🍖', 'Meat on the bone', 10, 30], ['steak', '🥩', 'Steak', 16, 50], ['burger', '🍔', 'Big burger', 22, 70], ['chicken', '🍗', 'Roast chicken', 30, 90]],
}
const CLOTHES = {
  luna: [['bow', 'head', '🎀', 'Pink bow', 0], ['flowers', 'head', '🌸', 'Flower crown', 110], ['tiara', 'head', '💎', 'Silver tiara', 220], ['hphones', 'head', '🎧', 'Headphones', 150],
    ['heartglass', 'face', '😍', 'Heart glasses', 90], ['roundglass', 'face', '👓', 'Round glasses', 120], ['scarf', 'neck', '🧣', 'Warm scarf', 100], ['pearls', 'neck', '📿', 'Pearl necklace', 160],
    ['dress', 'body', '👗', 'Party dress', 240], ['cape', 'back', '🦸', 'Hero cape', 200], ['wings', 'back', '🧚', 'Fairy wings', 260], ['boots', 'feet', '👢', 'Sparkly boots', 140]],
  rex: [['cap', 'head', '🧢', 'Blue cap', 0], ['headband', 'head', '🥋', 'Ninja headband', 90], ['crown', 'head', '👑', 'Golden crown', 300], ['hphones', 'head', '🎧', 'Headphones', 150],
    ['sunglass', 'face', '😎', 'Cool sunglasses', 110], ['roundglass', 'face', '👓', 'Round glasses', 120], ['scarf', 'neck', '🧣', 'Warm scarf', 100], ['bandana', 'neck', '🔴', 'Red bandana', 80],
    ['jersey', 'body', '⚽', 'Football shirt', 220], ['medal', 'chest', '🏅', 'Gold medal', 180], ['cape', 'back', '🦸', 'Hero cape', 200], ['sneakers', 'feet', '👟', 'Red sneakers', 140]],
}
const CARE = (isB) => [['bath', '🛁', 'Bubble bath', 'Clean and shiny for a day', 50], ['spray', '✨', 'Shine spray', 'Sparkles for a day', 35], ['fur', '🧴', isB ? 'Fluffy fur care' : 'Fur care', 'Shiny for a day, +5 fed', 70]]
const SLOT = { head: 'Head', face: 'Face', neck: 'Neck', body: 'Body', chest: 'Chest', back: 'Back', feet: 'Feet' }
export const fedWord = (f) => (f < 25 ? 'Very hungry' : f < 55 ? 'A bit hungry' : f < 85 ? 'Happy and well fed' : 'Strong, fluffy and glowing')

const BUY = 'bg-saffron text-onsaffron hover:brightness-105'
const OWN = 'border-2 border-brass bg-panel text-brass hover:bg-brass hover:text-onbrass'

function Item({ cls = '', children }) {
  const tone = cls === 'worn' ? 'border-[#9ad6b2] bg-reading-tint' : cls === 'owned' ? 'border-brass/40 bg-listening-tint' : 'border-line bg-panel-2/60'
  return <div className={`flex flex-col gap-1.5 rounded-[18px] border-2 p-3 ${tone}`}>{children}</div>
}
function Btn({ own, onClick, children, busy }) {
  return <button type="button" disabled={busy} onClick={onClick} className={`focus-ring mt-auto min-h-11 rounded-[12px] px-2.5 text-[14px] font-extrabold disabled:opacity-60 ${own ? OWN : BUY}`}>{children}</button>
}

export default function BuddyCorner({ name = '', onBack }) {
  const [s, setS] = useState(null)
  const [err, setErr] = useState('')
  const [tab, setTab] = useState('food')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const [eat, setEat] = useState(null) // { gain }

  useEffect(() => { buddyGet().then(setS, (e) => setErr(e.message)) }, [])
  const isB = s?.buddy !== 'rex'
  const pet = isB ? 'luna' : 'rex'
  const petName = isB ? 'Luna' : 'Rex'
  useEffect(() => {
    if (!s || msg) return
    setMsg(s.fed < 25 ? `Hi ${name}! I am very hungry. Could I have something to eat?` : s.fed < 55 ? `Hi ${name}! I am a bit hungry. ${isB ? 'A carrot' : 'A sausage'} would be lovely.` : isB ? `Hi ${name}! I am Luna. Let's finish a lesson together!` : `Hello ${name}! I am Rex. Let us train hard.`)
  }, [s, msg, name, isB])

  const act = useCallback(async (kind, item, price, okMsg, gain) => {
    if (busy) return
    if (price > 0 && s && s.coins < price) { setMsg(`You need ${price - s.coins} more stars. Finish a lesson part to earn them!`); return }
    setBusy(true)
    try {
      const next = await buddyAct(kind, item)
      setS(next)
      setMsg(okMsg)
      if (gain) { setEat({ gain }); setTimeout(() => setEat(null), 1600) }
    } catch (e) {
      setMsg(/not enough stars/i.test(e.message) ? `You need more stars. ${e.message.replace(/^.*?you need/i, 'You need')} Finish a lesson part to earn them!` : e.message)
    } finally { setBusy(false) }
  }, [busy, s])

  if (err) return <div className="rounded-[20px] border border-line bg-panel p-5 text-sm font-semibold">{err} <button type="button" onClick={onBack} className="ml-2 font-extrabold text-brass underline">Back</button></div>
  if (!s) return <p className="text-sm font-semibold text-mist">Loading…</p>

  const home = HOMES[pet].find((h) => h.id === s.home) || HOMES[pet][0]
  const owned = new Set(s.owned || []), homes = new Set(s.homes || []), worn = s.worn || {}

  return (
    <div className="flex flex-col pb-16">
      <section className="registan-band rounded-[28px] px-5 pb-14 pt-5 text-white sm:px-8">
        <button type="button" onClick={onBack} className="focus-ring inline-flex min-h-11 items-center gap-2 text-[15px] font-bold text-white">← Lesson map</button>
        <h1 className="mt-1 font-brand text-[26px] font-semibold text-white sm:text-[34px]">{petName}'s corner</h1>
        <p className="mt-1.5 text-[15px] font-semibold text-white sm:text-[16px]">Feed your buddy, take care of it and dress it up with the stars you earn in lessons.</p>
      </section>

      <div className="relative z-10 -mt-10 flex flex-wrap items-start gap-5 px-1 sm:px-4">
        {/* the buddy */}
        <div className="w-full flex-[1_1_380px] rounded-[20px] border border-line bg-panel p-3 shadow-sm sm:max-w-[560px] sm:p-4">
          <div className="relative min-h-[380px] overflow-hidden rounded-[22px] sm:min-h-[520px]" style={{ background: home.sky }}>
            {home.id === 'default' && [[8, 10, 0], [26, 22, 0.8], [78, 12, 1.4], [90, 34, 0.3], [60, 6, 2]].map(([l, t, d]) => (
              <span key={l} className="bc-star absolute h-[5px] w-[5px] rounded-full bg-[#ffe9a8]" style={{ left: `${l}%`, top: `${t}%`, animationDelay: `${d}s` }} />
            ))}
            <div className="absolute -bottom-[130px] -left-[10%] -right-[10%] h-[270px] rounded-[50%]" style={{ background: home.ground, boxShadow: '0 -6px 40px rgba(255,255,255,.25)' }} />
            {eat && <div className="bc-heart absolute bottom-[300px] left-1/2 -ml-5 font-brand text-[28px] font-bold text-[#ff8fb1] sm:bottom-[360px]">+{eat.gain}</div>}
            <div className={`bc-pet absolute bottom-8 left-1/2 h-[290px] w-[290px] -translate-x-1/2 sm:h-[350px] sm:w-[350px] ${eat ? 'bc-chew' : ''}`}>
              <BuddyFigure id="bc" pet={pet} fed={s.fed} worn={worn} eating={!!eat} shine={s.shine} className="h-full w-full" />
            </div>
          </div>
          <div className="mx-1.5 mt-3.5 flex flex-wrap items-center gap-3">
            <div className="min-w-[200px] flex-1">
              <div className="flex justify-between text-[13.5px] font-extrabold"><span>{fedWord(s.fed)}</span><span>{s.fed}%</span></div>
              <div className="mt-1 h-3.5 overflow-hidden rounded-[9px] bg-panel-2"><div className="h-full rounded-[9px] bg-[linear-gradient(90deg,#ff8fb1,#f2b01e)]" style={{ width: `${s.fed}%` }} /></div>
            </div>
            <span className="text-[13.5px] font-extrabold text-mist">{isB ? 'Luna the bunny' : 'Rex the wolf'}</span>
          </div>
          <p className="mx-1.5 mt-2 rounded-[14px] bg-listening-tint px-3.5 py-3 text-[15px] font-bold text-listening" aria-live="polite">{msg}</p>
        </div>

        {/* stars and shop */}
        <div className="flex w-full flex-[1_1_520px] flex-col gap-5">
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-[20px] border-2 border-[#f2d08e] bg-[linear-gradient(120deg,#fff8e8,#fff)] px-6 py-5 text-[#14213d] shadow-sm">
            <div><div className="text-[13px] font-extrabold text-[#8a5200]">STARS TO SPEND</div><div className="font-brand text-[36px] font-semibold leading-tight">{s.coins.toLocaleString('en-US')}</div></div>
            <p className="min-w-[240px] flex-1 text-[14px] font-semibold leading-relaxed text-[#4a5670]">
              You earn stars by finishing lessons and parts. Spending stars <b className="text-[#14213d]">never lowers your ranking</b>, because the ranking counts the {s.earned.toLocaleString('en-US')} stars you have earned in total.
            </p>
          </div>

          <div className="rounded-[20px] border border-line bg-panel p-4 shadow-sm sm:p-6">
            <div className="mb-4 flex flex-wrap gap-2" role="tablist">
              {[['food', 'Food'], ['clothes', 'Clothes'], ['care', 'Care'], ['home', 'Home']].map(([k, t]) => (
                <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)}
                  className={`focus-ring min-h-11 rounded-[14px] px-5 text-[15px] font-extrabold ${tab === k ? 'bg-brass text-onbrass' : 'bg-panel-2 text-paper-dim'}`}>{t}</button>
              ))}
            </div>

            {tab === 'food' && (
              <>
                <p className="mb-3 text-[14px] font-semibold text-mist">{isB ? 'Luna loves vegetables, fruit and sweets. ' : 'Rex loves meat. '}Buddies get a little hungrier every day, so feed yours often. If you forget, your buddy gets thin and tired. It is never ill and never in danger.</p>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-[repeat(auto-fill,minmax(160px,1fr))]">
                  {FOOD[pet].map(([id, icon, nm, gain, price]) => (
                    <Item key={id}>
                      <span className="text-[36px] leading-none" aria-hidden="true">{icon}</span>
                      <b className="text-[15px]">{nm}</b>
                      <span className="text-[13px] font-semibold text-mist">+{gain} fed</span>
                      <Btn busy={busy} onClick={() => act('feed', id, price, `Yum! The ${nm.toLowerCase()} is delicious. Thank you, ${name}!`, gain)}>Feed · {price} stars</Btn>
                    </Item>
                  ))}
                </div>
              </>
            )}

            {tab === 'clothes' && (
              <>
                <p className="mb-3 text-[14px] font-semibold text-mist">Buy something once, then put it on or take it off any time. One item for each place on the body. This is the {isB ? 'bunny' : 'wolf'} shop.</p>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-[repeat(auto-fill,minmax(160px,1fr))]">
                  {CLOTHES[pet].map(([id, slot, icon, nm, price]) => {
                    const own = owned.has(id), isOn = worn[slot] === id
                    return (
                      <Item key={id} cls={isOn ? 'worn' : own ? 'owned' : ''}>
                        <span className="flex items-center justify-between"><span className="text-[32px] leading-none" aria-hidden="true">{icon}</span><span className="text-[12px] font-extrabold text-mist">{SLOT[slot]}</span></span>
                        <b className="text-[15px]">{nm}</b>
                        <span className={`text-[13px] font-bold ${isOn ? 'text-reading' : own ? 'text-listening' : 'text-mist'}`}>{isOn ? 'Wearing it now' : own ? 'In your wardrobe' : 'Not bought yet'}</span>
                        <Btn own={own} busy={busy} onClick={() => act('clothes', id, own ? 0 : price, own ? (isOn ? 'Okay, I will keep it safe in my wardrobe.' : 'Looking good!') : `Wow, I love my new ${nm.toLowerCase()}!`)}>
                          {isOn ? 'Take off' : own ? 'Put on' : `Buy · ${price} stars`}
                        </Btn>
                      </Item>
                    )
                  })}
                </div>
              </>
            )}

            {tab === 'care' && (
              <>
                <p className="mb-3 text-[14px] font-semibold text-mist">A clean, shiny buddy sparkles for one day. Good food makes it grow stronger and fluffier, care makes it shine.</p>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-[repeat(auto-fill,minmax(160px,1fr))]">
                  {CARE(isB).map(([id, icon, nm, line, price]) => (
                    <Item key={id}>
                      <span className="text-[36px] leading-none" aria-hidden="true">{icon}</span>
                      <b className="text-[15px]">{nm}</b>
                      <span className="text-[13px] font-semibold text-mist">{line}</span>
                      <Btn busy={busy} onClick={() => act('care', id, price, 'Ahh, that feels great! I am sparkling.')}>Use · {price} stars</Btn>
                    </Item>
                  ))}
                </div>
              </>
            )}

            {tab === 'home' && (
              <>
                <p className="mb-3 text-[14px] font-semibold text-mist">Change where your buddy lives. The place shows behind your buddy here.</p>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-[repeat(auto-fill,minmax(160px,1fr))]">
                  {HOMES[pet].map((h) => {
                    const own = homes.has(h.id), isOn = s.home === h.id
                    return (
                      <Item key={h.id} cls={isOn ? 'worn' : own ? 'owned' : ''}>
                        <span className="relative block h-[54px] overflow-hidden rounded-[12px]" style={{ background: h.sky }}>
                          <span className="absolute -bottom-[26px] -left-[10%] -right-[10%] h-12 rounded-[50%]" style={{ background: h.ground }} />
                        </span>
                        <b className="text-[15px]">{h.name}</b>
                        <span className={`text-[13px] font-bold ${isOn ? 'text-reading' : own ? 'text-listening' : 'text-mist'}`}>{isOn ? 'Living here now' : own ? 'Yours' : 'Not bought yet'}</span>
                        <Btn own={own} busy={busy || isOn} onClick={() => act('home', h.id, own ? 0 : h.price, own ? 'I love my new home!' : 'A new home! Thank you!')}>
                          {isOn ? 'Chosen' : own ? 'Move here' : `Buy · ${h.price} stars`}
                        </Btn>
                      </Item>
                    )
                  })}
                </div>
              </>
            )}
          </div>
        </div>
      </div>
      <style>{`
        .bc-star{animation:bc-tw 3s ease-in-out infinite}
        .bc-pet{animation:bc-breathe 3.4s ease-in-out infinite;transform-origin:50% 100%}
        .bc-pet.bc-chew{animation:bc-chew .45s ease-in-out 3}
        .bc-heart{animation:bc-up 1.6s ease-out forwards;pointer-events:none;text-shadow:0 2px 6px rgba(0,0,0,.35)}
        @keyframes bc-tw{50%{transform:scale(1.8);opacity:.3}}
        @keyframes bc-breathe{50%{transform:scale(1.02,.98)}}
        @keyframes bc-chew{0%,100%{transform:scale(1)}50%{transform:scale(1.06,.94)}}
        @keyframes bc-up{0%{opacity:0;transform:translateY(0)}20%{opacity:1}100%{opacity:0;transform:translateY(-90px)}}
        @media (prefers-reduced-motion: reduce){.bc-star,.bc-pet,.bc-pet.bc-chew,.bc-heart{animation:none!important}}
      `}</style>
    </div>
  )
}
