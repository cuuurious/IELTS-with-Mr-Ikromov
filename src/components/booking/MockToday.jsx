import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabaseClient'
import { dayKeyOf, timeOf, todayKey } from '../../lib/mockBooking'
import MockWeek from './MockWeek'

/*
 * The teacher's first mock page (2 January 2027): everything that waits for a
 * person, who is in an exam now, today's Speaking and the exam times.
 */

const CARD = 'rounded-[24px] border border-line bg-panel p-5 sm:p-6'
const H = 'font-brand text-[20px] font-semibold text-paper'
const STAGE = {
  listening: ['Listening', 'text-listening', 'bg-listening-tint'],
  reading: ['Reading', 'text-reading', 'bg-reading-tint'],
  writing: ['Writing', 'text-writing', 'bg-writing-tint'],
}
const TONE = { red: 'bg-urgent-tint text-coral', amber: 'bg-writing-tint text-writing', plain: 'bg-panel-2 text-paper-dim' }
const LIVE_FOR = 3 * 3600000 // the same limit Live uses before it calls a sitting abandoned
const plural = (n, one, many) => (n === 1 ? one : many)

export default function MockToday({ names, speaking, requests, release, essays, onRequests, onRelease, onEssays, onGo }) {
  const [d, setD] = useState(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let off = false
    const load = async () => {
      const [bk, tm, rule, st, live] = await Promise.all([
        supabase.from('mock_bookings').select('id, pay_method, receipt_state, status').not('status', 'in', '(cancelled,expired)').limit(1000),
        supabase.rpc('mock_times_open'),
        supabase.rpc('mock_rule_list'),
        supabase.from('mock_settings').select('registration_open, rule_on').eq('id', 1).maybeSingle(),
        supabase.from('full_mock_attempts').select('id, student_id, stage, paused_at, updated_at').neq('stage', 'done').order('started_at', { ascending: false }).limit(300),
      ])
      if (off) return
      setFailed([bk, tm, rule, st, live].some((r) => r.error))
      const today = todayKey()
      setD({
        receipts: (bk.data || []).filter((b) => b.pay_method === 'card' && !b.receipt_state).length,
        times: tm.data || [],
        overdue: st.data?.rule_on ? (rule.data || []).filter((r) => r.due < today && !r.next_mock).length : 0,
        open: Boolean(st.data?.registration_open),
        live: (live.data || []).filter((a) => a.paused_at || Date.now() - new Date(a.updated_at) < LIVE_FOR),
      })
    }
    load()
    const t = setInterval(() => !document.hidden && load(), 30000)
    return () => {
      off = true
      clearInterval(t)
    }
  }, [])

  if (!d) return <p className="py-10 text-center text-sm text-mist">Loading today…</p>

  const today = todayKey()
  const talks = speaking.filter((s) => dayKeyOf(s.scheduled_at) === today)
  const waiting = [
    { n: release, tone: 'red', title: plural(release, 'result to release', 'results to release'), text: 'Students see their bands after you release them', button: 'Release', go: onRelease },
    { n: requests, tone: 'red', title: plural(requests, 'request for a mock', 'requests for a mock'), text: 'These students asked for a code', button: 'Answer', go: onRequests },
    { n: d.receipts, tone: 'amber', title: plural(d.receipts, 'receipt to check', 'receipts to check'), text: 'The seats are already booked', button: 'Check', go: () => onGo('booking', 'receipts') },
    { n: essays.length, tone: 'amber', title: plural(essays.length, 'essay without a band', 'essays without a band'), text: 'Opens the one that has waited longest', button: 'Mark', go: onEssays },
    { n: d.overdue, tone: 'plain', title: plural(d.overdue, 'student is late with a mock', 'students are late with a mock'), text: 'Nothing taken for two weeks', button: 'See names', go: () => onGo('booking', 'overdue') },
  ].filter((w) => w.n > 0)

  return (
    <div className="flex flex-col gap-5">
      {failed && <p role="alert" className="rounded-[14px] bg-urgent-tint px-4 py-3 text-sm font-bold text-coral">Some of this page could not load. Please check your internet and refresh.</p>}
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <section className={CARD}>
          <h2 className={`${H} mb-2`}>Waiting for you</h2>
          {waiting.length === 0 ? <p className="py-3 text-[15px] font-semibold text-mist">Nothing waits for you now.</p> : (
            <ul className="divide-y divide-line">
              {waiting.map((w) => (
                <li key={w.title} className="flex items-center gap-3.5 py-3.5 sm:gap-4">
                  <span className={`grid h-[52px] min-w-[52px] shrink-0 place-items-center rounded-[16px] px-2 font-brand text-[20px] font-semibold ${TONE[w.tone]}`}>{w.n}</span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[16px] font-extrabold leading-snug text-paper">{w.title.charAt(0).toUpperCase() + w.title.slice(1)}</p>
                    <p className="text-sm font-semibold text-mist">{w.text}</p>
                  </div>
                  <button type="button" onClick={w.go} className="focus-ring h-11 shrink-0 rounded-[14px] border border-line px-4 text-sm font-extrabold text-paper hover:border-brass">{w.button}</button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className={CARD}>
          <div className="mb-2 flex items-baseline justify-between gap-3">
            <h2 className={H}>In an exam now</h2>
            <button type="button" onClick={() => onGo('live')} className="focus-ring rounded text-sm font-extrabold text-brass">Open Live</button>
          </div>
          {d.live.length === 0 ? <p className="py-3 text-[15px] font-semibold text-mist">Nobody is in an exam.</p> : (
            <ul className="divide-y divide-line">
              {d.live.slice(0, 5).map((a) => (
                <li key={a.id} className="flex items-center justify-between gap-3 py-2.5">
                  <span className="min-w-0 truncate text-[15px] font-extrabold text-paper">{names[a.student_id] || 'Student'}</span>
                  <span className={`shrink-0 rounded-xl px-2.5 py-1 text-[13px] font-extrabold ${STAGE[a.stage]?.[1]} ${STAGE[a.stage]?.[2]}`}>{STAGE[a.stage]?.[0]}{a.paused_at ? ', paused' : ''}</span>
                </li>
              ))}
              {d.live.length > 5 && <li className="py-2.5 text-sm font-semibold text-mist">And {d.live.length - 5} more</li>}
            </ul>
          )}
          <h2 className={`${H} mb-2 mt-6`}>Speaking today</h2>
          {talks.length === 0 ? <p className="py-3 text-[15px] font-semibold text-mist">No Speaking today.</p> : (
            <ul className="divide-y divide-line">
              {talks.slice(0, 6).map((s) => (
                <li key={s.id} className="flex gap-3.5 py-2.5 text-[15px] font-semibold text-paper">
                  <span className="font-extrabold text-speaking">{timeOf(s.scheduled_at)}</span>
                  <span className="min-w-0 truncate">{s.studentName}<span className="text-mist">, {s.examinerName}</span></span>
                </li>
              ))}
              {talks.length > 6 && <li className="py-2.5 text-sm font-semibold text-mist">And {talks.length - 6} more</li>}
            </ul>
          )}
        </section>
      </div>

      <section className={CARD}>
        <MockWeek
          times={d.times}
          side={<button type="button" onClick={() => onGo('booking', 'times')} className="focus-ring h-11 rounded-[14px] bg-saffron px-5 text-sm font-extrabold text-[#17213a] hover:brightness-105">Open more times</button>}
        />
        {!d.open && <p className="mt-4 rounded-[14px] bg-panel-2 px-4 py-3 text-sm font-semibold text-paper-dim">Registration is closed, so students can’t book these times yet. You open it in Bookings.</p>}
      </section>
    </div>
  )
}
