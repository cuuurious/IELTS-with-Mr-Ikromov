import { useEffect, useState } from 'react'
import { loadPrices, payLevels } from '../../lib/ikrocoin'

/*
 * What every piece of work pays (2027-01-02), straight from ikro_prices, so a
 * price changed in the database changes here too. Shows nothing until
 * migration_208 has run; `fallback` is shown instead.
 */
const AREAS = ['Foundation', 'Intensive', 'Practice bank', 'AI checks', 'Mocks', 'Bonuses']

export default function EarnPrices({ bonuses = [], fallback = null }) {
  const [prices, setPrices] = useState(undefined)
  const [area, setArea] = useState(AREAS[0])
  useEffect(() => {
    let cancelled = false
    loadPrices().then((p) => !cancelled && setPrices(p), () => !cancelled && setPrices(null))
    return () => {
      cancelled = true
    }
  }, [])
  if (prices === undefined) return null
  if (!prices) return fallback

  const { rows, settings: s } = prices
  const shown = rows.filter((r) => r.area === area)
  const levels = shown.some((r) => r.mode !== 'flat')
  const num = 'w-14 shrink-0 text-right font-brand text-[15px] font-semibold tabular-nums sm:w-20'
  return (
    <section className="rounded-[20px] border border-line bg-panel p-5">
      <h2 className="font-brand text-[18px] font-semibold text-paper">How to earn IkroCoins</h2>
      <p className="mt-1 max-w-2xl text-sm font-semibold leading-6 text-paper-dim">
        The better the result, the more it pays. Do the same work again with a better result and you get the difference.
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        {AREAS.map((a) => (
          <button key={a} type="button" onClick={() => setArea(a)} aria-pressed={a === area}
            className={`focus-ring h-10 rounded-[14px] px-3.5 text-sm font-extrabold ${a === area ? 'bg-brass text-onbrass' : 'bg-panel-2 text-paper-dim hover:text-paper'}`}>
            {a}
          </button>
        ))}
      </div>
      <div className="mt-4 max-w-3xl">
        {levels && (
          <div className="flex items-end gap-2 border-b border-line pb-2 text-[12px] font-bold leading-tight text-mist">
            <span className="min-w-0 flex-1">Your result</span>
            <span className="w-14 shrink-0 text-right sm:w-20">{Number(s.pct_full)}%+<br />band {Number(s.band_full)}+</span>
            <span className="w-14 shrink-0 text-right sm:w-20">{Number(s.pct_good)}%+<br />band {Number(s.band_good)}+</span>
            <span className="w-14 shrink-0 text-right sm:w-20">{Number(s.pct_fair)}%+<br />band {Number(s.band_fair)}+</span>
          </div>
        )}
        <ul>
          {(area === 'Bonuses' ? bonuses : shown.map((r) => ({ label: r.label.replace(' (bonus)', ''), ...payLevels(r, s) }))).map((r) => (
            <li key={r.label} className="flex items-center gap-2 border-b border-line/60 py-2.5 last:border-0">
              <span className="min-w-0 flex-1 text-sm font-bold text-paper">{r.label}</span>
              {r.flat != null && !levels ? (
                <span className={`${num} text-amber`}>{r.flat}</span>
              ) : (
                <>
                  <span className={`${num} text-amber`}>{r.top ?? r.flat}</span>
                  <span className={`${num} text-paper-dim`}>{r.good ?? r.flat}</span>
                  <span className={`${num} text-mist`}>{r.fair ?? r.flat}</span>
                </>
              )}
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
