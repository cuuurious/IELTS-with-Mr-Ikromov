import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabaseClient'
import { countdown, shortDayOf, todayKey, addDays, whenOf } from '../../lib/mockBooking'

/*
 * The mock on the student's home page (2 January 2027). It shows only when
 * there is something to do: a booked mock, a payment to finish, a mock that
 * is open, or the two-week mock coming up. Otherwise Home stays simple.
 */
export default function MockHomeCard({ studentId, onOpen }) {
  const [info, setInfo] = useState(null)
  const [now, setNow] = useState(Date.now())

  useEffect(() => {
    if (!studentId) return undefined
    let cancelled = false
    const load = async () => {
      const [book, open, codes, st, due] = await Promise.all([
        supabase.from('mock_bookings').select('id, set_id, exam_time_id, status, hold_until, place').eq('student_id', studentId).in('status', ['awaiting_payment', 'confirmed', 'started']).limit(1),
        supabase.from('full_mock_attempts').select('id').eq('student_id', studentId).neq('stage', 'done').limit(1),
        supabase.from('mock_access_codes').select('id').eq('student_id', studentId).is('used_at', null).eq('revoked', false).limit(1),
        supabase.from('mock_settings').select('registration_open, late_minutes').eq('id', 1).maybeSingle(),
        supabase.rpc('my_mock_due'),
      ])
      const b = book.data?.[0]
      const [time, set] = b
        ? await Promise.all([
            supabase.from('mock_exam_times').select('starts_at').eq('id', b.exam_time_id).maybeSingle(),
            supabase.from('full_mock_sets').select('title').eq('id', b.set_id).maybeSingle(),
          ])
        : [{}, {}]
      if (cancelled) return
      setInfo({
        b, at: time.data?.starts_at, title: set.data?.title || 'Full mock', late: st.data?.late_minutes ?? 10,
        unfinished: Boolean(open.data?.length), code: Boolean(codes.data?.length),
        due: st.data?.registration_open && typeof due.data === 'string' ? due.data : null,
      })
    }
    const run = () => load().catch(() => {})
    run()
    const poll = setInterval(run, 60000)
    const tick = setInterval(() => setNow(Date.now()), 1000)
    return () => {
      cancelled = true
      clearInterval(poll)
      clearInterval(tick)
    }
  }, [studentId])

  const card = info && describe(info, now)
  if (!card) return null
  return (
    <section aria-label="My mock" className={`flex flex-col gap-3 rounded-[20px] border px-5 py-4 sm:flex-row sm:items-center ${card.urgent ? 'border-coral bg-urgent-tint' : 'border-line bg-panel'}`}>
      <div className="min-w-0 flex-1">
        <p className="text-[13px] font-extrabold text-brass">My mock</p>
        <p className="font-brand text-[18px] font-semibold text-paper">{card.title}</p>
        <p className="text-sm font-semibold text-paper-dim">{card.text}</p>
      </div>
      <button type="button" onClick={onOpen} className="focus-ring inline-flex h-11 shrink-0 items-center justify-center rounded-[14px] bg-saffron px-5 text-sm font-extrabold text-[#17213a] hover:brightness-105">
        {card.action}
      </button>
    </section>
  )
}

function describe({ b, at, title, late, unfinished, code, due }, now) {
  const t = at ? new Date(at).getTime() : 0
  if (b?.status === 'started') return { title, text: 'Your exam is running. The clock does not stop.', action: 'Go back to the exam', urgent: true }
  if (b?.status === 'awaiting_payment' && new Date(b.hold_until).getTime() > now)
    return { title, text: `Pay and send the receipt. Your seat is kept for ${countdown(new Date(b.hold_until).getTime() - now)}.`, action: 'Finish registration', urgent: true }
  if (b?.status === 'confirmed' && at) {
    if (now < t) return { title, text: `${whenOf(at)}, ${b.place === 'class' ? 'in class' : 'at home'}. Opens in ${countdown(t - now)}.`, action: 'See my ticket' }
    if (now < t + late * 60000) return { title, text: `Your exam is open. Entry closes in ${countdown(t + late * 60000 - now)}.`, action: 'Start the exam', urgent: true }
  }
  if (unfinished) return { title: 'You have an unfinished mock', text: 'Go on from where you stopped.', action: 'Continue' }
  if (code) return { title: 'Your mock code is ready', text: 'You need about 3 hours without breaks.', action: 'Open' }
  if (due && !b && due <= addDays(todayKey(), 5)) {
    const over = due < todayKey()
    return { title: over ? 'You are late for your mock' : `Your next mock is due by ${shortDayOf(`${due}T12:00:00+05:00`)}`, text: 'Every student takes a mock every two weeks.', action: 'Register', urgent: over }
  }
  return null
}
