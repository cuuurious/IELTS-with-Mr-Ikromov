import { useEffect, useRef, useState } from 'react'
import ThemeToggle from '../ThemeToggle'
import { dayOf, groupByDay, timeOf } from '../../lib/mockBooking'

/*
 * The parts every mock page shares (2 January 2027): one blue band that holds
 * the title, the way out and the tabs, and the day strip used to pick a time.
 */

export function MockHeader({ title, note, onExit, tabs, active, onTab }) {
  const navRef = useRef(null)
  // On a phone the row of tabs can be wider than the screen: keep the open one in view.
  useEffect(() => {
    const nav = navRef.current
    const on = nav?.querySelector('[aria-current="page"]')
    if (on) nav.scrollLeft = on.offsetLeft - (nav.clientWidth - on.offsetWidth) / 2
  }, [active])

  return (
    <header className="registan-band shrink-0 px-4 pt-4 sm:px-6 sm:pt-5 xl:px-8">
      <div className="mx-auto max-w-[1240px]">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="font-brand text-[20px] font-semibold leading-tight text-onband sm:text-[26px]">{title}</h1>
            {note && <p className="mt-1 text-sm font-semibold text-onband-dim">{note}</p>}
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <ThemeToggle />
            <button type="button" onClick={onExit} className="focus-ring h-11 rounded-[14px] border border-white/50 px-4 text-sm font-extrabold text-onband hover:bg-white/10">
              Exit<span className="hidden sm:inline"> to dashboard</span>
            </button>
          </div>
        </div>
        <nav ref={navRef} className="relative -mx-4 mt-4 flex gap-1 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:px-0 [&::-webkit-scrollbar]:hidden">
          {tabs.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => onTab(t.key)}
              aria-current={active === t.key ? 'page' : undefined}
              className={`focus-ring inline-flex h-12 flex-1 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-t-[14px] px-3 text-sm font-extrabold transition-colors sm:flex-none sm:px-5 sm:text-[15px] ${
                active === t.key ? 'bg-ink text-paper' : 'text-onband hover:bg-white/10'
              }`}
            >
              {t.label}
              {t.count > 0 && <span className="grid h-6 min-w-6 place-items-center rounded-lg bg-saffron px-1.5 text-xs font-extrabold text-[#17213a]">{t.count}</span>}
            </button>
          ))}
        </nav>
      </div>
    </header>
  )
}

/* Days in a row, like the real IELTS booking page; the times of the open day under it. */
export function DayPicker({ rows, value, onPick, note, full = () => false }) {
  const days = groupByDay(rows, 'starts_at')
  const [day, setDay] = useState('')
  const chosen = days.find(([, list]) => list.some((r) => r.id === value))?.[0]
  const open = days.find(([k]) => k === (day || chosen)) || days[0]
  if (!open) return null
  const part = (iso, i) => dayOf(iso).split(' ')[i]
  return (
    <div>
      <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-2" role="group" aria-label="Day">
        {days.map(([k, list]) => {
          const on = k === open[0]
          const iso = list[0].starts_at
          return (
            <button
              key={k}
              type="button"
              aria-pressed={on}
              onClick={() => setDay(k)}
              className={`focus-ring flex h-[88px] w-[76px] shrink-0 flex-col items-center justify-center rounded-[18px] border text-[13px] font-bold transition ${on ? 'border-brass bg-brass text-onbrass' : 'border-line bg-panel text-paper-dim hover:border-brass'}`}
            >
              <span>{part(iso, 0).slice(0, 3)}</span>
              <span className={`font-brand text-[22px] font-semibold leading-7 ${on ? '' : 'text-paper'}`}>{part(iso, 1)}</span>
              <span>{part(iso, 2).slice(0, 3)}</span>
            </button>
          )
        })}
      </div>
      <p className="mb-2 mt-3 text-[15px] font-extrabold text-paper">{dayOf(open[1][0].starts_at)}</p>
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
        {open[1].map((r) => {
          const on = value === r.id
          return (
            <button
              key={r.id}
              type="button"
              disabled={full(r)}
              aria-pressed={on}
              onClick={() => onPick(r.id)}
              className={`focus-ring rounded-[16px] border px-4 py-3 text-left transition disabled:cursor-not-allowed disabled:opacity-50 ${on ? 'border-brass bg-brass text-onbrass' : 'border-line bg-panel text-paper hover:border-brass'}`}
            >
              <span className="block font-brand text-[18px] font-semibold">{timeOf(r.starts_at)}</span>
              <span className={`block truncate text-[13px] font-semibold ${on ? '' : 'text-mist'}`}>{note(r)}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}

/* One mock on the board: its number, and "New", "Done" or the band under it. */
export const BOARD = 'grid grid-cols-4 gap-2 sm:grid-cols-5 sm:gap-3'
export function MockTile({ title, under, on, done, onClick }) {
  const no = String(title || '').match(/(\d+)\s*$/)?.[1]
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={`${title}, ${under}`}
      onClick={onClick}
      className={`focus-ring flex h-[74px] flex-col items-center justify-center rounded-[18px] border px-1 transition sm:h-[92px] ${on ? 'border-brass bg-brass text-onbrass' : done ? 'border-transparent bg-reading-tint text-reading hover:border-reading' : 'border-line bg-panel text-paper hover:border-brass'}`}
    >
      <span className={no ? 'font-brand text-[22px] font-semibold leading-tight sm:text-[26px]' : 'line-clamp-2 text-center text-[13px] font-extrabold leading-tight'}>{no || title}</span>
      <span className={`text-[13px] font-bold ${on || done ? '' : 'text-mist'}`}>{under}</span>
    </button>
  )
}
