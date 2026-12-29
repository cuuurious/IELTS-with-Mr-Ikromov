import { useState } from 'react'
import { Luna, Rex } from './Buddies'

/* FOUNDATION: "Choose your buddy" (29 Dec 2026, Command 8b). Shown once, when the student has no buddy yet. */
const CARDS = [
  { k: 'luna', Draw: Luna, title: 'Luna the bunny', text: 'Gentle, quick and always hungry for a crunchy carrot.', tags: ['Loves carrots, fruit and sweets', 'Flower crowns, dresses, wings'] },
  { k: 'rex', Draw: Rex, title: 'Rex the wolf', text: 'Strong, loyal and ready to train hard with you.', tags: ['Loves meat', 'Caps, sunglasses, football shirt'] },
]
const STARS = [[10, 12], [80, 14], [30, 26], [92, 40], [58, 8]]

export default function ChooseBuddy({ onChoose }) {
  const [pick, setPick] = useState(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const save = async () => {
    setBusy(true); setErr('')
    try { await onChoose(pick) } catch (e) { setErr(e.message); setBusy(false) }
  }
  const chosen = CARDS.find((c) => c.k === pick)
  return (
    <div className="flex flex-col gap-5 pb-16">
      <section className="registan-band rounded-[28px] px-5 py-6 text-white sm:px-8">
        <p className="text-[12px] font-extrabold uppercase tracking-wider text-saffron">Welcome to the Foundation course</p>
        <h2 className="mt-1 font-brand text-[26px] font-semibold text-white sm:text-[32px]">Choose your buddy</h2>
        <p className="mt-2 max-w-2xl text-[15px] font-semibold text-white/90">Your buddy walks the whole course with you. Finish lessons to earn stars, then feed it, dress it and watch it grow. You choose only once, so take your time.</p>
      </section>
      <div className="grid gap-4 sm:grid-cols-2">
        {CARDS.map((c) => (
          <button key={c.k} type="button" onClick={() => setPick(c.k)} aria-pressed={pick === c.k}
            className={`focus-ring rounded-[28px] bg-panel p-3 text-left shadow-sm transition ${pick === c.k ? 'ring-4 ring-saffron' : 'ring-1 ring-line hover:-translate-y-0.5'}`}>
            <div className="relative overflow-hidden rounded-[20px]" style={{ background: 'linear-gradient(180deg,#1c1a52,#2f2a7a)' }}>
              {STARS.map(([x, y], i) => <span key={i} className="absolute h-1.5 w-1.5 rounded-full bg-[#f5e3a1]/80" style={{ left: `${x}%`, top: `${y}%` }} aria-hidden="true" />)}
              <div className="absolute inset-x-[-10%] bottom-[-38%] h-[62%] rounded-[50%] bg-[#5b3fb8]" aria-hidden="true" />
              <c.Draw className="relative mx-auto block h-[230px] w-auto sm:h-[300px]" />
            </div>
            <div className="px-2 pb-2 pt-3">
              <p className="font-brand text-[20px] font-semibold">{c.title}</p>
              <p className="mt-1 text-[14px] font-semibold text-mist">{c.text}</p>
              <div className="mt-2 flex flex-wrap gap-1.5">{c.tags.map((t) => <span key={t} className="rounded-xl bg-panel-2 px-2.5 py-1 text-[12px] font-extrabold text-brass">{t}</span>)}</div>
            </div>
          </button>
        ))}
      </div>
      <button type="button" disabled={!pick || busy} onClick={save}
        className="focus-ring mx-auto h-14 w-full max-w-xl rounded-[14px] bg-saffron px-6 text-[16px] font-extrabold text-onsaffron disabled:bg-panel-2 disabled:text-mist">
        {busy ? 'Saving…' : chosen ? `Choose ${chosen.title.split(' ')[0]}` : 'Tap a buddy to choose'}
      </button>
      {err && <p className="text-center text-sm font-semibold text-coral">{err}</p>}
    </div>
  )
}
