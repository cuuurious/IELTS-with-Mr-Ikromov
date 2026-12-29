import { useEffect, useMemo, useState } from 'react'
import { CLASS_PARTS, WORKBOOK_PARTS, fmtWhen, isBandPart, loadAttempts } from '../../lib/fcourse'
import { BUDDY, buddyOf } from './Buddies'

/*
 * FOUNDATION: "Lesson N: how I am doing" (29 Dec 2026, Command 8d). The student's own tries only (fcourse_my_attempts).
 * Shows the best score and the number of tries per exercise. Never shows answers or model texts: Review opens the page
 * itself, where the page keeps its own rule (answers only after a pass).
 */
const CARDS = [
  ['listen', 'Listening', 'L'], ['lb_listen', 'Language: Listening', 'L'], ['read', 'Reading', 'R'], ['lb_read', 'Language: Reading', 'R'],
  ['translation', 'Translation', 'R', true], ['script', 'Script', 'L', true], ['t1', 'Task 1', 'W'], ['art', 'Ideas', 'S'], ['write', 'Writing', 'W'], ['speak', 'Speaking', 'S'],
]
const SKILL = { L: ['Listening', 'text-listening', 'bg-listening'], R: ['Reading', 'text-reading', 'bg-reading'], W: ['Writing', 'text-writing', 'bg-writing'], S: ['Speaking', 'text-speaking', 'bg-speaking'] }
const toPct = (kind, part, a) => (a.pct != null ? Number(a.pct) : a.band != null ? Math.round((Number(a.band) / 9) * 100) : null)
const show = (kind, part, best) => (best == null ? '–' : isBandPart(kind, part) ? `Band ${Number(best.band).toFixed(1)}` : `${Math.round(best.pct)}%`)

function summarise(tries, part) {
  const parts = part === 't1' ? ['t1intro', 't1ov'] : [part]
  const mine = tries.filter((a) => a.kind === 'class' && parts.includes(a.part) && a.status !== 'pending')
  const n = mine.length
  if (part === 't1') {
    const passed = ['t1intro', 't1ov'].filter((p) => mine.some((a) => a.part === p && a.passed)).length
    return { n, steps: passed, passed: passed === 2, pctOnly: passed * 50, best: n ? { pct: passed * 50 } : null, last: mine[n - 1] }
  }
  const best = mine.reduce((b, a) => (!b || (toPct('class', part, a) ?? -1) > (toPct('class', part, b) ?? -1) ? a : b), null)
  return { n, passed: mine.some((a) => a.passed), best, last: mine[n - 1] }
}
function Dots({ n, passed }) {
  return <span className="ml-1 inline-flex gap-1 align-middle">{[0, 1, 2].map((i) => <i key={i} className={`h-2 w-2 rounded-full ${i < n ? (passed && i === n - 1 ? 'bg-reading' : 'bg-saffron') : 'bg-line'}`} />)}</span>
}

export default function LessonScores({ lesson, row, buddy, petName, name, onBack, onPlay }) {
  const [tries, setTries] = useState(null)
  const [err, setErr] = useState('')
  useEffect(() => { loadAttempts(lesson).then(setTries, (e) => setErr(e.message)) }, [lesson])
  const B = buddyOf(buddy, petName) || BUDDY.luna
  const cards = useMemo(() => (tries ? CARDS.map(([part, title, skill, opt]) => ({ part, title, skill, opt, ...summarise(tries, part) })) : []), [tries])
  const required = cards.filter((c) => CLASS_PARTS.includes(c.part))
  const doneReq = required.filter((c) => c.passed).length
  const totalTries = cards.reduce((s, c) => s + c.n, 0)
  const scored = cards.filter((c) => c.best && c.part !== 't1').map((c) => toPct('class', c.part, c.best))
  const avg = scored.length ? Math.round(scored.reduce((s, x) => s + x, 0) / scored.length) : null
  const skills = Object.keys(SKILL).map((k) => {
    const cs = cards.filter((c) => c.skill === k)
    const vals = cs.filter((c) => c.best).map((c) => (c.part === 't1' ? c.pctOnly : toPct('class', c.part, c.best)))
    return { k, pct: vals.length ? Math.round(vals.reduce((s, x) => s + x, 0) / vals.length) : null, passed: cs.filter((c) => c.passed).length, started: vals.length, total: cs.length, tries: cs.reduce((s, c) => s + c.n, 0) }
  })
  const next = required.find((c) => c.n > 0 && !c.passed) || required.find((c) => c.n === 0)
  const wbDone = (row?.workbook_parts || []).filter((p) => WORKBOOK_PARTS.includes(p))
  const say = doneReq === required.length ? `Brilliant, ${name}! Every class part is done.` : doneReq === 0 ? `Let's start, ${name}! Pick the first exercise.` : `Nice work! ${doneReq} of ${required.length} class parts done.${next ? ` ${next.title} is next.` : ''}`
  const R = 52, C = 2 * Math.PI * R
  return (
    <div className="flex flex-col gap-4 pb-16">
      <section className="registan-band rounded-[28px] px-5 py-5 text-white sm:px-7">
        <button type="button" onClick={onBack} className="text-[13px] font-extrabold text-white/90 hover:text-white">‹ Lesson map</button>
        <h2 className="mt-2 font-brand text-[24px] font-semibold text-white sm:text-[28px]">Lesson {lesson}: how I am doing</h2>
        <p className="mt-1 text-[14px] font-semibold text-white/85">Every exercise, your best score and how many tries it took.</p>
      </section>
      {err && <p className="text-sm font-semibold text-coral">{err}</p>}
      {!tries && !err ? <p className="text-sm font-semibold text-mist">Loading…</p> : tries && (
        <>
          <div className="grid gap-4 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
            <div className="rounded-[20px] border border-line bg-panel p-5">
              <svg viewBox="0 0 140 140" className="mx-auto h-40 w-40" aria-label={`${doneReq} of ${required.length} class parts finished`}>
                <circle cx="70" cy="70" r={R} fill="none" stroke="currentColor" strokeOpacity=".12" strokeWidth="16" />
                <circle cx="70" cy="70" r={R} fill="none" stroke="#13813f" strokeWidth="16" strokeDasharray={`${(C * doneReq) / required.length} ${C}`} transform="rotate(-90 70 70)" />
                <text x="70" y="72" textAnchor="middle" fontSize="26" fontWeight="700" fill="currentColor" style={{ fontFamily: 'Unbounded, sans-serif' }}>{doneReq}/{required.length}</text>
                <text x="70" y="92" textAnchor="middle" fontSize="10" fontWeight="700" fill="currentColor" opacity=".7">class parts finished</text>
              </svg>
              <div className="mt-3 flex items-center gap-3">
                <B.Draw className="h-20 w-20 shrink-0" />
                <p className="rounded-[14px] bg-panel-2 px-3 py-2 text-[13px] font-extrabold">{say}</p>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2 text-center">
                <div className="rounded-[14px] bg-panel-2 py-2"><b className="font-brand text-[18px] font-semibold">{totalTries}</b><span className="block text-[12px] font-bold text-mist">tries in total</span></div>
                <div className="rounded-[14px] bg-panel-2 py-2"><b className="font-brand text-[18px] font-semibold">{avg == null ? '–' : `${avg}%`}</b><span className="block text-[12px] font-bold text-mist">average best score</span></div>
              </div>
            </div>
            <div className="flex flex-col gap-4">
              <div className="rounded-[20px] border border-line bg-panel p-5">
                <h3 className="font-brand text-[17px] font-semibold">My skills in this lesson</h3>
                <div className="mt-3 grid gap-3">
                  {skills.map((s) => (
                    <div key={s.k} className="grid grid-cols-[6rem_minmax(0,1fr)_3rem] items-center gap-3 sm:grid-cols-[6rem_minmax(0,1fr)_3rem_11rem]">
                      <b className={`text-[14px] ${SKILL[s.k][1]}`}>{SKILL[s.k][0]}</b>
                      <div className="h-3 overflow-hidden rounded-full bg-panel-2"><i className={`block h-full rounded-full ${SKILL[s.k][2]}`} style={{ width: `${s.pct || 0}%` }} /></div>
                      <b className="text-right text-[14px]">{s.pct == null ? '–' : `${s.pct}%`}</b>
                      <span className="hidden text-[12px] font-semibold text-mist sm:block">{s.started ? `${s.passed} of ${s.total} passed · ${s.tries} ${s.tries === 1 ? 'try' : 'tries'}` : 'Not started yet'}</span>
                    </div>
                  ))}
                </div>
              </div>
              {next && (
                <div className="rounded-[20px] border-2 border-saffron/60 bg-writing-tint/40 p-5">
                  <p className="text-[12px] font-extrabold uppercase tracking-wide text-writing">Your best next step</p>
                  <p className="mt-1 font-brand text-[18px] font-semibold">{next.title}: {next.n ? 'try again' : 'start'}</p>
                  <p className="mt-1 text-[14px] font-semibold text-mist">{next.n ? `Your best so far is ${show('class', next.part, next.best)} after ${next.n} ${next.n === 1 ? 'try' : 'tries'}. Look at what you missed, then pass it on the next go.` : 'You have not tried this one yet. It is the next part to finish.'}</p>
                  <button type="button" onClick={() => onPlay('class')} className="focus-ring mt-3 h-11 rounded-[14px] bg-saffron px-5 text-sm font-extrabold text-onsaffron">{next.n ? `Try ${next.title} again` : `Start ${next.title}`}</button>
                </div>
              )}
            </div>
          </div>
          <section className="rounded-[20px] border border-line bg-panel p-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2"><h3 className="font-brand text-[17px] font-semibold">Class parts</h3><span className="text-[13px] font-semibold text-mist">Best score and number of tries for each exercise</span></div>
            <div className="mt-3 grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 lg:grid-cols-5">
              {cards.map((c) => {
                const st = c.part === 't1' && c.n && !c.passed ? 'steps' : c.passed ? 'pass' : c.n ? 'try' : 'none'
                const tone = { pass: 'border-reading/30 bg-reading-tint/50', try: 'border-saffron/50 bg-writing-tint/40', steps: 'border-listening/30 bg-listening-tint/50', none: 'border-line bg-panel-2/60' }[st]
                const tag = { pass: ['Passed', 'bg-reading-tint text-reading'], try: ['Try again', 'bg-writing-tint text-writing'], steps: [`${c.steps} of 2 steps`, 'bg-listening-tint text-listening'], none: ['Not started', 'bg-panel-2 text-mist'] }[st]
                return (
                  <div key={c.part} className={`flex flex-col rounded-[20px] border-2 p-4 ${tone}`}>
                    <div className="flex items-start justify-between gap-2">
                      <b className="flex items-center gap-1.5 text-[14px]"><i className={`h-2 w-2 shrink-0 rounded-full ${SKILL[c.skill][2]}`} />{c.title}</b>
                      <span className={`shrink-0 rounded-xl px-2 py-0.5 text-[11px] font-extrabold ${tag[1]}`}>{tag[0]}</span>
                    </div>
                    {c.opt && <span className="mt-1 text-[11px] font-bold text-speaking">Extra practice (optional)</span>}
                    <b className="mt-2 font-brand text-[24px] font-semibold">{c.part === 't1' ? (c.n ? `${c.pctOnly}%` : '–') : show('class', c.part, c.best)}</b>
                    <span className="text-[12px] font-bold text-mist">{c.n ? `${c.n} ${c.n === 1 ? 'try' : 'tries'}` : 'No tries yet'}<Dots n={Math.min(3, c.n)} passed={c.passed} /></span>
                    <button type="button" onClick={() => onPlay('class')} className="focus-ring mt-auto h-10 rounded-[14px] border-2 border-brass pt-0 text-[13px] font-extrabold text-brass" style={{ marginTop: 12 }}>
                      {st === 'pass' ? 'Review' : st === 'try' ? 'Try again' : st === 'steps' ? 'Continue' : 'Start'}
                    </button>
                  </div>
                )
              })}
            </div>
          </section>
          <section className="flex flex-wrap items-center gap-4 rounded-[20px] border border-line bg-panel p-5">
            <div className="min-w-0 flex-1">
              <h3 className="font-brand text-[17px] font-semibold">Workbook (homework)</h3>
              <p className="text-[13px] font-semibold text-mist">{wbDone.length} of {WORKBOOK_PARTS.length} parts done{row?.due_at && !row?.catchup ? ` · due ${fmtWhen(row.due_at)}` : ''}</p>
            </div>
            <div className="flex flex-wrap gap-1.5">{WORKBOOK_PARTS.map((p, i) => <span key={p} title={p} className={`grid h-9 w-9 place-items-center rounded-full text-[12px] font-extrabold ${wbDone.includes(p) ? 'bg-reading text-white' : 'border-2 border-line text-mist'}`}>{i + 1}</span>)}</div>
            <button type="button" onClick={() => onPlay('workbook')} className="focus-ring h-11 rounded-[14px] border-2 border-brass px-5 text-sm font-extrabold text-brass">Open Workbook</button>
          </section>
        </>
      )}
    </div>
  )
}
