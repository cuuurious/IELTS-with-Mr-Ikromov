import { useEffect, useRef } from 'react'
import { CLASS_OPTIONAL_PARTS, PARTS_OF, TOTAL_PARTS, fmtWhen, partLabel, partsDone } from '../../lib/fcourse'

/*
 * FOUNDATION: the window that opens when a student taps a lesson on the map (29 Dec 2026, Jasur:
 * "when they click the level they have to see a window that shows the lesson content").
 * Shows what is inside the lesson (Class parts and Workbook parts, ticked when finished),
 * the deadline or opening time, and the buttons to start. Locked lessons show the list greyed out.
 */
const TAG = {
  today: ['Today', 'bg-writing-tint text-writing'],
  fin: ['Finished', 'bg-reading-tint text-reading'],
  late: ['Finished late', 'bg-writing-tint text-writing'],
  catch: ['Catch up', 'bg-urgent-tint text-coral'],
  bonus: ['Bonus lesson', 'bg-listening-tint text-listening'],
  lock: ['Locked', 'bg-panel-2 text-mist'],
}

function Tick({ on, locked }) {
  if (locked) return <span className="h-5 w-5 shrink-0 rounded-full border-2 border-line" aria-hidden="true" />
  return on ? (
    <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-reading text-white" aria-label="finished">
      <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
    </span>
  ) : (
    <span className="h-5 w-5 shrink-0 rounded-full border-2 border-brass/40" aria-label="not finished yet" />
  )
}

function PartList({ kind, l, locked }) {
  const done = new Set(l[`${kind}_parts`] || [])
  const parts = PARTS_OF[kind]
  const n = parts.filter((p) => done.has(p)).length
  const extra = kind === 'class' ? CLASS_OPTIONAL_PARTS.filter((p) => done.has(p)).length : 0
  return (
    <div className="rounded-[20px] border border-line bg-panel-2/60 p-4">
      <div className="mb-2 flex items-baseline justify-between gap-2">
        <h3 className="font-brand text-[16px] font-semibold">{kind === 'class' ? 'Class page' : 'Workbook'}</h3>
        {!locked && <span className="text-[12px] font-extrabold text-mist">{n} / {parts.length}</span>}
      </div>
      <ul className="flex flex-col gap-1.5">
        {parts.map((p) => (
          <li key={p} className={`flex items-center gap-2.5 text-[14px] font-semibold ${locked ? 'text-mist' : ''}`}>
            <Tick on={done.has(p)} locked={locked} />
            <span>{partLabel(kind, p)}</span>
          </li>
        ))}
      </ul>
      {kind === 'class' && (
        <p className="mt-2.5 text-[12px] font-semibold text-mist">
          Extra (optional): Translation and Script writing{extra ? ` · ${extra} done` : ''}
        </p>
      )}
    </div>
  )
}

export default function LessonWindow({ l, state, onClose, onPlay, onScores }) {
  const box = useRef(null)
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    box.current?.focus()
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = prev }
  }, [onClose])

  if (!l) return null
  const locked = state === 'lock'
  const review = state === 'fin' || state === 'late'
  const [tag, tone] = TAG[state] || TAG.lock
  const title = !l.title || l.title === `Lesson ${l.lesson}` ? '' : l.title
  const line = locked
    ? l.open_at ? `Opens ${fmtWhen(l.open_at)}` : 'Opens after your next class'
    : review
      ? `${l.points || 0} stars earned${l.pct != null ? ` · ${Math.round(l.pct)}% average` : ''}${state === 'late' ? ' · finished after the deadline' : ''}`
      : state === 'bonus' || state === 'catch'
        ? `${partsDone(l)} of ${TOTAL_PARTS} parts finished · no deadline`
        : `${partsDone(l)} of ${TOTAL_PARTS} parts finished · ${l.due_at ? `due ${fmtWhen(l.due_at)}` : 'due after the next class'}`

  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center bg-[#0b1430]/55 p-0 sm:items-center sm:p-6" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div ref={box} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="lw-title"
        className="max-h-[92vh] w-full overflow-y-auto rounded-t-[28px] bg-panel text-paper shadow-2xl outline-none sm:max-w-[640px] sm:rounded-[28px]">
        <div className="registan-band relative rounded-t-[28px] px-6 pb-5 pt-6 text-white">
          <button type="button" onClick={onClose} aria-label="Close" className="focus-ring absolute right-4 top-4 grid h-9 w-9 place-items-center rounded-xl bg-white/15 text-white hover:bg-white/25">
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
          </button>
          <span className={`inline-flex h-7 items-center rounded-xl px-2.5 text-[12px] font-extrabold ${tone}`}>{tag}</span>
          <h2 id="lw-title" className="mt-2 font-brand text-[26px] font-semibold leading-tight text-white">Lesson {l.lesson}</h2>
          {title && <p className="mt-0.5 text-[16px] font-bold text-white/90">{title}</p>}
          <p className="mt-1.5 text-[14px] font-semibold text-white/85">{line}</p>
        </div>

        <div className="flex flex-col gap-4 p-5 sm:p-6">
          <div className="grid gap-3 sm:grid-cols-2">
            <PartList kind="class" l={l} locked={locked} />
            <PartList kind="workbook" l={l} locked={locked} />
          </div>

          {locked ? (
            <p className="rounded-[14px] bg-panel-2 px-4 py-3 text-sm font-bold text-mist">This lesson is still locked. It opens after your teacher teaches it in class.</p>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-2.5">
                {['class', 'workbook'].map((k, i) => (
                  <button key={k} type="button" onClick={() => onPlay(l.lesson, k)}
                    className={`focus-ring h-12 rounded-[14px] text-[15px] font-extrabold ${i === 0 && !review ? 'bg-saffron text-onsaffron' : 'border-2 border-brass text-brass hover:bg-brass hover:text-onbrass'}`}>
                    {review ? `Review ${k === 'class' ? 'Class' : 'Workbook'}` : k === 'class' ? 'Open Class' : 'Open Workbook'}
                  </button>
                ))}
              </div>
              <button type="button" onClick={() => onScores(l.lesson)} className="focus-ring flex w-full items-center justify-between rounded-[14px] bg-panel-2 px-4 py-3 text-left text-sm font-extrabold hover:brightness-95">
                <span>See my scores for this lesson</span>
                <span aria-hidden="true">›</span>
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
