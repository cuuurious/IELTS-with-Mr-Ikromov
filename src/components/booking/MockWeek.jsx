import { useState } from 'react'
import { addDays, dayKeyOf, dayOf, groupByDay, shortDayOf, timeOf, todayKey } from '../../lib/mockBooking'

/* The open exam times of one week, a column for each day (a row on a phone). */
export default function MockWeek({ times, onRemove, busy, side }) {
  const [week, setWeek] = useState(0)
  const first = addDays(todayKey(), week * 7)
  const byDay = Object.fromEntries(groupByDay(times, 'starts_at'))
  const days = Array.from({ length: 7 }, (_, i) => addDays(first, i))
  const later = times.some((t) => dayKeyOf(t.starts_at) > days[6])
  const noon = (k) => `${k}T12:00:00+05:00`
  const STEP = 'focus-ring grid h-11 w-11 place-items-center rounded-[14px] border border-line text-paper hover:bg-panel-2 disabled:opacity-30'
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-2.5">
        <div className="mr-auto">
          <h2 className="font-brand text-[20px] font-semibold text-paper">Exam times</h2>
          <p className="text-sm font-semibold text-mist">{shortDayOf(noon(days[0]))} to {shortDayOf(noon(days[6]))}</p>
        </div>
        {(later || week > 0) && (
          <>
            <button type="button" aria-label="Week before" disabled={week === 0} onClick={() => setWeek(week - 1)} className={STEP}><Chevron d="m15 6-6 6 6 6" /></button>
            <button type="button" aria-label="Next week" disabled={!later} onClick={() => setWeek(week + 1)} className={STEP}><Chevron d="m9 6 6 6-6 6" /></button>
          </>
        )}
        {side}
      </div>
      {!days.some((k) => byDay[k]) && <p className="text-[15px] font-semibold text-mist lg:hidden">No exam times this week.</p>}
      <div className="flex flex-col divide-y divide-line lg:grid lg:grid-cols-7 lg:gap-3 lg:divide-y-0">
        {days.map((k, i) => {
          const list = byDay[k] || []
          const today = week === 0 && i === 0
          return (
            <div key={k} className={`${list.length ? 'flex' : 'hidden lg:flex'} gap-3 py-2.5 lg:flex-col lg:gap-2 lg:py-0`}>
              <p className={`w-16 shrink-0 pt-2 text-sm font-extrabold lg:w-auto lg:pt-0 ${today ? 'text-brass' : 'text-paper-dim'}`}>{today ? 'Today' : shortDayOf(noon(k)).split(' ').slice(0, 2).join(' ').replace(',', '')}</p>
              <div className="flex min-w-0 flex-1 flex-wrap gap-2 lg:flex-col">
                {list.length === 0 && <p className="pt-2 text-sm font-semibold text-mist lg:rounded-[14px] lg:border lg:border-dashed lg:border-line lg:px-3 lg:py-3">No times</p>}
                {list.map((t) => (
                  <div key={t.id} className={`flex items-start justify-between gap-1 rounded-[14px] px-3 py-2 ${t.booked ? 'bg-[color-mix(in_srgb,var(--color-brass)_14%,var(--color-panel))]' : 'bg-panel-2'}`}>
                    <div>
                      <p className="text-[15px] font-extrabold text-paper">{timeOf(t.starts_at)}</p>
                      <p className="text-[13px] font-semibold text-paper-dim">{t.booked ? `${t.booked} booked` : 'Nobody yet'}</p>
                      {t.class_left != null && <p className="text-[13px] font-semibold text-mist">{t.class_left} class seats</p>}
                    </div>
                    {onRemove?.(t) && (
                      <button type="button" aria-label={`Remove ${dayOf(t.starts_at)}, ${timeOf(t.starts_at)}`} disabled={busy} onClick={onRemove(t)} className="focus-ring -mr-1.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg text-mist hover:bg-urgent-tint hover:text-coral">
                        <Chevron d="M7 7l10 10M17 7 7 17" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )
        })}
      </div>
    </>
  )
}

function Chevron({ d }) {
  return <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
}
