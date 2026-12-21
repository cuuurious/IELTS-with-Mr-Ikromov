import { useEffect, useMemo, useState } from 'react'
import FoundationCertificates from '../../components/foundation/FoundationCertificates'
import { LABELS, loadBoard, loadProgress, partLabel, isBandPart, telegramToken } from '../../lib/fcourse'

/*
 * FOUNDATION: My progress (approved design, 2026-12-20). Tabs: Today / this lesson, Whole course, My months.
 * A failed attempt shows its score with the pass mark ("Translation 65% · Not passed · pass mark 71%") and never
 * the answers or explanations. The group board shows "Aziza R." (first name + first letter of the surname).
 * BOT is the Telegram bot name; set VITE_TELEGRAM_BOT in the build (without the @).
 */
const BOT = import.meta.env?.VITE_TELEGRAM_BOT || ''
const tone = (t) => (t === 'pass' ? 'text-reading' : t === 'fail' ? 'text-coral' : t === 'prog' ? 'text-writing' : 'text-mist')
const Label = ({ id }) => (id && LABELS[id] ? <span className={`text-sm font-extrabold ${tone(LABELS[id].tone)}`} title={LABELS[id].hint}>{LABELS[id].text}</span> : <span className="text-sm font-semibold text-mist">Not started</span>)

function PartRow({ p, kind }) {
  const band = isBandPart(kind, p.part)
  const score = band ? (p.band != null ? `Band ${Number(p.band).toFixed(1)}` : '') : p.pct != null ? `${Math.round(p.pct)}%` : ''
  const mark = band ? '6.0' : '71%'
  return (
    <li className="flex items-center justify-between gap-3 border-b border-line py-2.5 last:border-0">
      <span className="text-sm font-bold">{partLabel(kind, p.part)}</span>
      <span className="text-right text-sm font-semibold">
        {score && <span className="mr-2">{score}</span>}
        {p.passed ? <span className={tone('pass')}>Passed</span> : <span className={tone('fail')}>Not passed · pass mark {mark}</span>}
      </span>
    </li>
  )
}

export default function FoundationProgress() {
  const [data, setData] = useState(null)
  const [board, setBoard] = useState([])
  const [tab, setTab] = useState('today')
  const [error, setError] = useState('')
  const [tg, setTg] = useState('')

  useEffect(() => {
    let off = false
    Promise.all([loadProgress(), loadBoard()]).then(
      ([p, b]) => !off && (setData(p), setBoard(b)),
      (e) => !off && setError(e.message)
    )
    return () => {
      off = true
    }
  }, [])

  const cur = useMemo(() => {
    const ls = data?.lessons || []
    return ls.find((l) => l.lesson === data?.current_lesson) || ls.find((l) => !l.finished && l.state !== 'locked') || null
  }, [data])
  const partsOf = (lesson, kind) => (data?.parts || []).filter((p) => p.lesson === lesson && p.kind === kind)

  const connect = async () => {
    try {
      const t = await telegramToken()
      const url = `https://t.me/${BOT}?start=${t}`
      setTg(url)
      window.open(url, '_blank', 'noopener')
    } catch (e) {
      setError(e.message)
    }
  }

  if (error) return <p className="p-5 text-sm font-semibold">{error}</p>
  if (!data) return <p className="p-5 text-sm font-semibold text-mist">Loading…</p>
  if (!data.enrolled) return <p className="p-5 text-sm font-semibold">Your Foundation course has not started yet. Your teacher will open it when your group begins.</p>

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2" role="tablist">
          {[['today', 'This lesson'], ['course', 'Whole course'], ['months', 'My months'], ['certs', 'Certificates']].map(([k, t]) => (
            <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={`focus-ring h-10 rounded-[14px] px-4 text-sm font-extrabold ${tab === k ? 'bg-brass text-onbrass' : 'border border-line'}`}>
              {t}
            </button>
          ))}
        </div>
        <p className="font-brand text-[18px] font-semibold">{data.points_total} points</p>
      </div>

      {tab === 'today' && (
        <div className="grid gap-4 sm:grid-cols-2">
          {!cur && <p className="text-sm font-semibold">No lesson is open yet.</p>}
          {cur &&
            ['class', 'workbook'].map((k) => (
              <section key={k} className="rounded-[20px] border border-line bg-panel p-4">
                <h3 className="font-brand text-[16px] font-semibold">Lesson {cur.lesson} · {k === 'class' ? 'Class page' : 'Workbook'}</h3>
                <ul className="mt-2">
                  {partsOf(cur.lesson, k).length === 0 && <li className="py-2 text-sm font-semibold text-mist">Nothing marked yet.</li>}
                  {partsOf(cur.lesson, k).map((p) => <PartRow key={p.part} p={p} kind={k} />)}
                </ul>
              </section>
            ))}
        </div>
      )}

      {tab === 'course' && (
        <ul className="grid gap-2">
          {(data.lessons || []).map((l) => (
            <li key={l.lesson} className="flex items-center justify-between gap-3 rounded-[14px] border border-line bg-panel px-4 py-3">
              <span className="min-w-0 truncate text-sm font-extrabold">{l.lesson}. {l.title}</span>
              <span className="shrink-0 text-sm font-semibold">
                {l.state === 'locked' ? <span className="text-mist">Locked</span> : l.finished ? <span className={tone(l.late ? 'fail' : 'pass')}>{l.late ? 'Late' : 'Finished'}{l.pct != null ? ` · ${Math.round(l.pct)}%` : ''} · {l.points || 0} pts</span> : <span className={tone(l.late ? 'fail' : 'prog')}>{l.late ? 'Late' : 'In progress'}</span>}
              </span>
            </li>
          ))}
        </ul>
      )}

      {tab === 'months' && (
        <div className="grid gap-4">
          {(data.months || []).map((m) => (
            <section key={m.month} className="rounded-[20px] border border-line bg-panel p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-brand text-[16px] font-semibold">Month {m.month}</h3>
                <Label id={m.label} />
              </div>
              <p className="mt-1 text-sm font-semibold text-mist">{m.opened} lessons opened · {m.passed} passed · {m.not_passed} not passed · {m.points} points{m.of ? ` · rank ${m.rank} of ${m.of}` : ''}</p>
              <ol className="mt-3 grid gap-1">
                {board.map((b) => (
                  <li key={b.student_id} className={`flex justify-between rounded-xl px-3 py-1.5 text-sm font-semibold ${b.is_me ? 'bg-panel-2 font-extrabold' : ''}`}>
                    <span>{b.display}</span>
                    <span>{b[`points_m${m.month}`]} pts</span>
                  </li>
                ))}
              </ol>
            </section>
          ))}
        </div>
      )}

      {tab === 'certs' && <FoundationCertificates />}

      {!data.telegram_linked && BOT && (
        <div className="mt-6 rounded-[20px] border border-line bg-panel p-4">
          <p className="text-sm font-extrabold">Get reminders in Telegram</p>
          <p className="mt-1 text-sm font-semibold text-mist">Press the button, then press Start in Telegram.</p>
          <button type="button" onClick={connect} className="focus-ring mt-3 h-11 rounded-[14px] bg-saffron px-5 text-sm font-extrabold text-onsaffron">Connect Telegram</button>
          {tg && <p className="mt-2 text-xs font-semibold text-mist">If nothing opened, tap <a className="underline" href={tg}>this link</a>.</p>}
        </div>
      )}
    </div>
  )
}
