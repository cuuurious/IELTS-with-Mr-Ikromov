import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { supabase } from '../../lib/supabaseClient'
import ExaminerPayInfo from './ExaminerPayInfo'
import { BOARD, DayPicker, MockTile } from './MockShell'
import { STATUS, dayOf, money, shortDayOf, speakingFits, timeOf, whenOf } from '../../lib/mockBooking'

/*
 * Student side of mock registration (migration 210), like booking a real
 * IELTS test: choose the mock, the main exam time and the Speaking time,
 * accept the rules, pay by card, send the receipt. The exam then opens by
 * itself at the booked time; there is no code to type.
 */

const BTN = 'focus-ring inline-flex h-12 items-center justify-center rounded-[14px] px-5 text-sm font-extrabold transition disabled:cursor-not-allowed disabled:opacity-50'
const MAIN = `${BTN} bg-saffron text-[#17213a] hover:brightness-105`
const SIDE = `${BTN} border border-line text-paper-dim hover:text-paper`
const CARD = 'rounded-[20px] border border-line bg-panel p-5'
const STEPS = ['Mock', 'Main exam', 'Speaking', 'Rules']
const OPEN = ['awaiting_payment', 'confirmed', 'started']
const TYPES = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'application/pdf': 'pdf' }

function NoBreaks({ late, strip = false }) {
  return (
    <div className={`bg-urgent-tint text-sm leading-6 text-coral ${strip ? 'px-5 py-4 sm:px-7' : 'rounded-[16px] p-4'}`}>
      <p className="font-extrabold">WARNING: THERE ARE NO BREAKS BETWEEN LISTENING, READING AND WRITING. THE MONEY IS NOT REFUNDED, EVEN IF YOU ARE LATE OR DO NOT COME.</p>
      <p className="font-semibold text-paper">The exam takes about 3 hours. Entry closes {late} minutes after the start.</p>
    </div>
  )
}

// Big numbers for the time that is left: days and hours, or hours, minutes and seconds.
function Clock({ ms }) {
  const s = Math.max(0, Math.floor(ms / 1000))
  const all = [[Math.floor(s / 86400), 'day'], [Math.floor((s % 86400) / 3600), 'hour'], [Math.floor((s % 3600) / 60), 'minute'], [s % 60, 'second']]
  const from = all[0][0] > 0 ? 0 : all[1][0] > 0 ? 1 : 2
  return (
    <div className="flex gap-6 sm:gap-8" role="timer" aria-live="off">
      {all.slice(from, from + 3).map(([n, l]) => (
        <div key={l}>
          <p className="font-brand text-[34px] font-semibold leading-none tabular-nums text-onband sm:text-[44px]">{l === 'day' ? n : String(n).padStart(2, '0')}</p>
          <p className="mt-1.5 text-sm font-semibold text-onband-dim">{l}{n === 1 ? '' : 's'}</p>
        </div>
      ))}
    </div>
  )
}

function Choice({ on, disabled, onClick, children }) {
  return (
    <button
      type="button"
      disabled={disabled}
      aria-pressed={on}
      onClick={onClick}
      className={`focus-ring rounded-[16px] border px-4 py-3.5 text-left text-[15px] font-bold transition disabled:cursor-not-allowed disabled:opacity-40 ${
        on ? 'border-brass bg-brass text-onbrass' : 'border-line bg-panel text-paper hover:border-brass'
      }`}
    >
      {children}
    </button>
  )
}

export default function MockBooking({ selfId, onStart, onResults, bandBySet = {} }) {
  const [data, setData] = useState(null)
  const [now, setNow] = useState(Date.now())
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState('')
  const [step, setStep] = useState(0)
  const [pick, setPick] = useState({ set: null, place: 'home', time: null, slot: null, agree: false })
  const [moving, setMoving] = useState(false)
  const fileRef = useRef(null)
  const topRef = useRef(null)

  const load = useCallback(async () => {
    const res = await Promise.all([
      supabase.from('mock_settings').select('*').eq('id', 1).maybeSingle(),
      supabase.from('mock_bookings').select('*').eq('student_id', selfId).order('created_at', { ascending: false }),
      supabase.rpc('mock_times_open'),
      supabase.from('speaking_open_slots').select('id, examiner_id, starts_at, duration_minutes, status').gte('starts_at', new Date().toISOString()).order('starts_at').limit(1000),
      supabase.from('full_mock_sets').select('id, title, is_active').order('sort_order'),
      supabase.from('full_mock_attempts').select('id, set_id, stage').eq('student_id', selfId),
      supabase.from('mock_speaking_slots').select('id, examiner_id, scheduled_at, duration_minutes, status, meeting_link').eq('student_id', selfId),
      supabase.from('profiles').select('id, full_name, username').in('role', ['speaking_examiner', 'writing_examiner', 'teacher']),
      supabase.rpc('mock_examiners_with_card'),
      supabase.rpc('my_mock_due'),
    ])
    const bad = res.slice(0, 7).find((r) => r.error)
    if (bad) {
      setError('Could not load the mock times. Please check your internet and refresh the page.')
      return
    }
    const [st, bk, tm, sl, sets, att, sp, ex, cards, due] = res.map((r) => r.data)
    const ref = [...new Set((bk || []).map((b) => b.exam_time_id))]
    const old = ref.length ? await supabase.from('mock_exam_times').select('id, starts_at').in('id', ref) : { data: [] }
    const by = (rows, f) => Object.fromEntries((rows || []).map((r) => [r.id, f(r)]))
    setData({
      st, due,
      bookings: bk || [], times: tm || [], slots: sl || [], sets: sets || [], attempts: att || [],
      speaking: by(sp, (r) => r), examiners: by(ex, (r) => r.full_name || r.username),
      cards: new Set((cards || []).map((c) => (typeof c === 'string' ? c : Object.values(c)[0]))),
      timeById: by(old.data, (r) => r.starts_at),
    })
  }, [selfId])

  useEffect(() => {
    load()
    const poll = setInterval(load, 60000)
    return () => clearInterval(poll)
  }, [load])
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [])

  const act = async (name, fn, done) => {
    setBusy(name)
    setError('')
    setNotice('')
    try {
      const out = await fn()
      if (out?.error) throw out.error
      if (done) setNotice(done)
      return out?.data ?? true
    } catch (e) {
      setError(e?.message || 'Something went wrong. Please try again.')
      return null
    } finally {
      await load()
      setBusy('')
    }
  }

  const go = (n) => {
    setError('')
    setStep(n)
    topRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const st = data?.st
  const active = data?.bookings.find((b) => OPEN.includes(b.status)) || null
  const doneSets = useMemo(() => new Set((data?.attempts || []).filter((a) => a.stage === 'done').map((a) => a.set_id)), [data])
  const openSets = useMemo(
    () => [...(data?.sets || [])].filter((s) => s.is_active).sort((a, b) => String(a.title).localeCompare(String(b.title), 'en', { numeric: true })),
    [data]
  )
  const soon = now + 30 * 60000
  const mainTimes = (place, skipId) =>
    (data?.times || []).filter((t) => new Date(t.starts_at).getTime() > soon && t.id !== skipId && (t.place === 'both' || t.place === place))

  if (!data) return <p className="py-10 text-center text-sm text-mist">{error || 'Loading mock times…'}</p>

  const titleOf = (id) => data.sets.find((s) => s.id === id)?.title || 'Full mock'
  const time = data.times.find((t) => t.id === pick.time)
  const slot = data.slots.find((s) => s.id === pick.slot)
  const slots = time
    ? data.slots.filter((s) => s.status === 'open' && new Date(s.starts_at).getTime() > soon && speakingFits(time.starts_at, s) && (st.price_uzs === 0 || data.cards.has(s.examiner_id)))
    : []

  const register = async () => {
    const id = await act('register', () =>
      supabase.rpc('register_mock', { p_set: pick.set, p_time: pick.time, p_place: pick.place, p_speaking: pick.slot, p_agree: pick.agree })
    )
    if (id) {
      setPick({ set: null, place: 'home', time: null, slot: null, agree: false })
      go(0)
    }
  }

  const sendReceipt = async (file) => {
    if (!file || !active) return
    const ext = TYPES[file.type]
    if (!ext) return setError('Please send a photo or screenshot (JPG or PNG) or a PDF.')
    if (file.size > 10 * 1024 * 1024) return setError('This file is larger than 10 MB. Please send a smaller photo.')
    await act('receipt', async () => {
      const path = `${selfId}/${active.id}-${Date.now()}.${ext}`
      const up = await supabase.storage.from('mock-receipts').upload(path, file, { contentType: file.type })
      if (up.error) return up
      return supabase.rpc('submit_mock_receipt', { p_booking: active.id, p_path: path })
    }, 'Your receipt is in and your seat is booked.')
    if (fileRef.current) fileRef.current.value = ''
  }

  const start = async (b) => {
    const setId = await act('start', () => supabase.rpc('start_mock_booking', { p_booking: b.id }))
    if (!setId) return
    const { data: row, error: e } = await supabase.from('full_mock_sets').select('*').eq('id', setId).single()
    if (e) setError('Could not open the exam. Please press the button again.')
    else onStart(row)
  }

  const ticket = (b) => {
    const at = data.timeById[b.exam_time_id]
    const t = new Date(at).getTime()
    const sp = data.speaking[b.speaking_slot_id]
    const held = data.slots.find((s) => s.id === b.speaking_open_slot_id)
    const spAt = sp && sp.status !== 'cancelled' ? sp.scheduled_at : b.status === 'awaiting_payment' ? held?.starts_at : null
    const closes = t + st.late_minutes * 60000
    const canMove = b.status === 'confirmed' && t - now > 2 * 3600000
    const day = [
      ['bg-listening', 'Listening', `Starts at ${timeOf(at)}`],
      ['bg-reading', 'Reading', '60 minutes, right after Listening'],
      ['bg-writing', 'Writing', '60 minutes, right after Reading'],
      ['bg-speaking', 'Speaking', spAt ? `${dayOf(spAt)}, ${timeOf(spAt)}, with ${data.examiners[sp?.examiner_id || b.pay_examiner_id] || 'your examiner'}` : 'Your examiner will set the time'],
    ]
    return (
      <section className="overflow-hidden rounded-[24px] border border-line bg-panel">
        <div className="grid lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
          <div className="registan-band flex flex-col justify-between gap-7 p-5 sm:p-7">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-bold text-[#ffe0a3]">Exam ticket {b.ticket_no}</p>
                <span className="rounded-xl bg-white/15 px-3 py-1.5 text-[13px] font-extrabold text-onband">{STATUS[b.status].label}</span>
              </div>
              <h2 className="mt-1.5 font-brand text-[24px] font-semibold leading-tight text-onband sm:text-[32px]">{titleOf(b.set_id)}</h2>
              <p className="mt-2 text-[16px] font-bold text-onband">{dayOf(at)}, {timeOf(at)}, {b.place === 'class' ? 'in class' : 'at home'}</p>
            </div>
            {b.status === 'awaiting_payment' && (
              <div>
                <p className="mb-3 text-sm font-bold text-onband">Your seat is kept for</p>
                <Clock ms={new Date(b.hold_until).getTime() - now} />
              </div>
            )}
            {b.status === 'confirmed' && (now < t ? (
              <div>
                <p className="mb-3 text-sm font-bold text-onband">The exam opens by itself in</p>
                <Clock ms={t - now} />
              </div>
            ) : now < closes ? (
              <div>
                <p className="mb-3 text-sm font-bold text-onband">Entry closes in</p>
                <Clock ms={closes - now} />
              </div>
            ) : <p className="text-[16px] font-extrabold text-onband">Entry is closed. This exam counts as missed.</p>)}
            {b.status === 'started' && <p className="text-[16px] font-extrabold text-onband">The clock is still running.</p>}
            {(b.status === 'started' || (b.status === 'confirmed' && now >= t && now < closes)) && (
              <button type="button" className={`${MAIN} self-start px-7 text-[16px]`} disabled={Boolean(busy)} onClick={() => start(b)}>
                {busy === 'start' ? 'Opening…' : b.status === 'started' ? 'Go back to the exam' : 'Start the exam'}
              </button>
            )}
            {canMove && (
              <button type="button" className={`${BTN} self-start border border-white/50 text-onband hover:bg-white/10`} onClick={() => setMoving(!moving)}>{moving ? 'Keep this time' : 'Move the main exam'}</button>
            )}
          </div>
          <div className="border-t-2 border-dashed border-line p-5 sm:p-7 lg:border-l-2 lg:border-t-0">
            <h3 className="mb-4 font-brand text-[18px] font-semibold text-paper">Your exam</h3>
            <ol>
              {day.map(([dot, name, text], i) => (
                <li key={name} className="flex gap-3.5">
                  <span className="flex flex-col items-center" aria-hidden="true">
                    <span className={`mt-1.5 h-3.5 w-3.5 shrink-0 rounded-full ${dot}`} />
                    {i < 3 && <span className="mt-1.5 w-0.5 flex-1 bg-line" />}
                  </span>
                  <div className={i < 3 ? 'pb-4' : ''}>
                    <p className="text-[16px] font-extrabold text-paper">{name}</p>
                    <p className="text-sm font-semibold text-mist">{text}</p>
                    {name === 'Speaking' && sp?.meeting_link && sp.status === 'scheduled' && (
                      <a className="focus-ring mt-1 inline-block rounded text-sm font-extrabold text-brass underline" href={sp.meeting_link} target="_blank" rel="noopener noreferrer">Open the Speaking meeting</a>
                    )}
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </div>
        {b.status === 'confirmed' && <NoBreaks strip late={st.late_minutes} />}
        {(b.status === 'awaiting_payment' || (moving && canMove)) && <div className="border-t border-line p-5 sm:p-7">
          {b.status === 'awaiting_payment' && (
            <div className="flex flex-col gap-3">
              <p className="text-[15px] font-extrabold text-paper">
                Send {money(b.price_uzs)} to this card, then upload the receipt.
              </p>
              <ExaminerPayInfo examinerId={b.pay_examiner_id} />
              <p className="text-sm font-semibold text-coral">A fake receipt cancels your seat. THE MONEY IS NOT REFUNDED.</p>
              <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp,application/pdf" className="hidden" onChange={(e) => sendReceipt(e.target.files?.[0])} />
              <div className="flex flex-wrap gap-2">
                <button type="button" className={MAIN} disabled={Boolean(busy)} onClick={() => fileRef.current?.click()}>
                  {busy === 'receipt' ? 'Sending…' : 'Upload the receipt'}
                </button>
                <button type="button" className={SIDE} disabled={Boolean(busy)} onClick={() => act('cancel', () => supabase.rpc('cancel_mock_booking', { p_booking: b.id }), 'Your registration was cancelled.')}>
                  Cancel registration
                </button>
              </div>
            </div>
          )}

              {moving && canMove && (
                <div>
                  <p className="mb-4 text-sm font-semibold text-paper-dim">Choose a new time. You can do this up to 2 hours before the exam. Only the examiner or teacher can change Speaking.</p>
                  <Times
                    rows={mainTimes(b.place, b.exam_time_id).filter((x) => !spAt || speakingFits(x.starts_at, { starts_at: spAt, duration_minutes: sp?.duration_minutes || 15 }))}
                    place={b.place}
                    onPick={async (id) => {
                      if (await act('move', () => supabase.rpc('move_mock_booking', { p_booking: b.id, p_time: id }), 'Your main exam was moved.')) setMoving(false)
                    }}
                  />
                </div>
              )}
        </div>}
      </section>
    )
  }

  const past = data.bookings.filter((b) => !OPEN.includes(b.status) && !['cancelled', 'expired'].includes(b.status))
  const ready = [pick.set, time, slot, pick.agree]
  const buttons = (
    <>
      {step < 3 ? (
        <button type="button" className={MAIN} disabled={!ready[step]} onClick={() => go(step + 1)}>{['Choose the exam day', 'Choose the Speaking time', 'Read the rules'][step]}</button>
      ) : (
        <button type="button" className={MAIN} disabled={!ready.every(Boolean) || Boolean(busy)} onClick={register}>
          {busy === 'register' ? 'Registering…' : st.price_uzs > 0 ? 'Register and pay' : 'Register'}
        </button>
      )}
      {step > 0 && <button type="button" className={SIDE} onClick={() => go(step - 1)}>Back</button>}
    </>
  )

  return (
    <div ref={topRef} className="flex flex-col gap-5">
      {error && <div role="alert" className="rounded-[14px] border border-coral bg-urgent-tint px-4 py-3 text-sm font-bold text-coral">{error}</div>}
      {notice && <div role="status" className="rounded-[14px] border border-line bg-reading-tint px-4 py-3 text-sm font-bold text-paper">{notice}</div>}

      {active ? ticket(active) : !st.registration_open || st.price_uzs == null ? (
        <div className={CARD}><p className="text-sm font-semibold text-paper-dim">Registration is closed now. Your teacher will open it soon.</p></div>
      ) : (
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <section className="min-w-0">
          <div className="mb-3 flex items-center gap-3">
            <p className="text-sm font-bold text-mist">Step {step + 1} of 4</p>
            <ol className="flex gap-1.5">
              {STEPS.map((s, i) => (
                <li key={s}>
                  <button type="button" disabled={i > step} onClick={() => go(i)} aria-label={`Step ${i + 1}, ${s}`} aria-current={i === step ? 'step' : undefined} className={`focus-ring block h-2.5 rounded-full transition-all ${i === step ? 'w-8 bg-saffron' : i < step ? 'w-2.5 bg-saffron' : 'w-2.5 bg-line'}`} />
                </li>
              ))}
            </ol>
          </div>
          <h2 className="font-brand text-[22px] font-semibold leading-tight text-paper sm:text-[28px]">{['Which mock will you take?', 'When is your exam?', 'When is your Speaking?', 'Read the rules'][step]}</h2>
          <p className="mb-5 mt-1.5 text-[15px] font-semibold text-mist">
            {step === 0 ? (doneSets.size ? 'The green ones are done. You can take one again.' : 'Every mock has all four parts of the exam.') : step === 1 ? 'Listening, Reading and Writing, all in one go.' : step === 2 ? 'About 15 minutes with a real examiner.' : 'Then your place is kept for you.'}
          </p>
          {data.due && step === 0 && <p className="mb-5 rounded-[14px] bg-urgent-tint px-4 py-3 text-sm font-bold text-coral">Every student takes a mock every two weeks. Yours is due by {shortDayOf(`${data.due}T12:00:00+05:00`)}.</p>}

          {step === 0 && (
            <div className={BOARD}>
              {openSets.map((s) => (
                <MockTile
                  key={s.id}
                  title={s.title}
                  on={pick.set === s.id}
                  done={doneSets.has(s.id)}
                  under={!doneSets.has(s.id) ? 'New' : bandBySet[s.id] ? `Band ${bandBySet[s.id]}` : 'Done'}
                  onClick={() => setPick({ ...pick, set: s.id })}
                />
              ))}
            </div>
          )}

          {step === 1 && (
            <>
              <p className="mb-2 text-sm font-extrabold text-paper">Where will you take it?</p>
              <div className="mb-5 grid grid-cols-2 gap-2 sm:max-w-md">
                {[['home', 'At home'], ['class', 'In class']].map(([k, l]) => (
                  <Choice key={k} on={pick.place === k} onClick={() => setPick({ ...pick, place: k, time: null, slot: null })}>{l}</Choice>
                ))}
              </div>
              <Times rows={mainTimes(pick.place)} place={pick.place} value={pick.time} onPick={(id) => setPick({ ...pick, time: id, slot: null })} />
            </>
          )}

          {step === 2 && (
            slots.length === 0 ? (
              <p className="rounded-[14px] bg-panel-2 px-4 py-6 text-sm font-semibold text-paper-dim">There is no free Speaking time within 7 days of this exam. Please go back and choose another main exam time, or write to your examiner.</p>
            ) : (
              <DayPicker rows={slots} value={pick.slot} onPick={(id) => setPick({ ...pick, slot: id })} note={(s) => data.examiners[s.examiner_id] || 'Examiner'} />
            )
          )}

          {step === 3 && time && slot && (
            <div className="flex flex-col gap-4">
              <ul className="flex flex-col gap-1.5 rounded-[16px] border border-line bg-panel p-4 text-sm font-bold text-paper lg:hidden">
                <li>{titleOf(pick.set)}, {pick.place === 'class' ? 'in class' : 'at home'}</li>
                <li>Listening, Reading and Writing: {whenOf(time.starts_at)}</li>
                <li>Speaking: {whenOf(slot.starts_at)} with {data.examiners[slot.examiner_id] || 'your examiner'}</li>
                <li>Price: {money(st.price_uzs)}</li>
              </ul>
              <NoBreaks late={st.late_minutes} />
              <ul className="list-disc space-y-1.5 pl-5 text-sm font-semibold text-paper-dim">
                <li>If you come late, your teacher is told. If you miss the exam, it counts as used.</li>
                <li>If your internet stops, you can come back to the same place, but the clock keeps running.</li>
                <li>You can move the main exam up to 2 hours before it. Only the examiner or teacher can change Speaking.</li>
                {st.price_uzs > 0 && <li>After this step you have {st.hold_minutes} minutes to pay and send the receipt.</li>}
              </ul>
              <label className="flex cursor-pointer items-start gap-3 text-sm font-extrabold text-paper">
                <input type="checkbox" checked={pick.agree} onChange={(e) => setPick({ ...pick, agree: e.target.checked })} className="mt-0.5 h-5 w-5 accent-[#2456b0]" />
                I have read the rules. I know there are no breaks and no refunds.
              </label>
            </div>
          )}

        </section>

        <aside className="hidden overflow-hidden rounded-[24px] border border-line bg-panel lg:block" aria-label="Your exam ticket">
          <div className="registan-band px-6 py-5">
            <p className="text-sm font-bold text-[#ffe0a3]">Your exam ticket</p>
            <p className="mt-1 font-brand text-[20px] font-semibold leading-tight text-onband">{pick.set ? titleOf(pick.set) : 'Choose a mock'}</p>
          </div>
          <div className="flex h-5 items-center" aria-hidden="true">
            <span className="-ml-2.5 h-5 w-5 shrink-0 rounded-full border border-line bg-ink" />
            <span className="flex-1 border-t-2 border-dashed border-line" />
            <span className="-mr-2.5 h-5 w-5 shrink-0 rounded-full border border-line bg-ink" />
          </div>
          <dl className="flex flex-col gap-4 px-6 pb-6 pt-2">
            {[
              ['Listening, Reading, Writing', time && dayOf(time.starts_at), time && `${timeOf(time.starts_at)}, ${pick.place === 'class' ? 'in class' : 'at home'}`, 2],
              ['Speaking', slot && dayOf(slot.starts_at), slot && `${timeOf(slot.starts_at)}, ${data.examiners[slot.examiner_id] || 'your examiner'}`, 3],
            ].map(([k, v, d, n]) => (
              <div key={k}>
                <dt className="text-sm font-semibold text-mist">{k}</dt>
                {v ? <><dd className="text-[16px] font-extrabold text-paper">{v}</dd><dd className="text-sm font-semibold text-paper-dim">{d}</dd></> : <dd className="text-[15px] font-bold text-mist">Choose in step {n}</dd>}
              </div>
            ))}
            <div className="flex items-baseline justify-between gap-3 border-t border-line pt-4">
              <dt className="text-[15px] font-bold text-paper">Price</dt>
              <dd className="whitespace-nowrap font-brand text-[18px] font-semibold text-paper">{money(st.price_uzs)}</dd>
            </div>
            <div className="flex flex-col gap-2">{buttons}</div>
          </dl>
        </aside>

        <div className="sticky bottom-0 z-10 -mx-4 border-t border-line bg-panel px-4 py-3 sm:-mx-6 sm:px-6 lg:hidden">
          <p className="mb-2 flex justify-between gap-3 text-sm font-bold text-paper"><span className="truncate">{pick.set ? titleOf(pick.set) : 'Choose a mock'}</span><span className="shrink-0">{money(st.price_uzs)}</span></p>
          <div className="flex flex-row-reverse gap-2 [&>*:first-child]:flex-1">{buttons}</div>
        </div>
        </div>
      )}

      {past.length > 0 && (
        <section className={CARD}>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-brand text-[18px] font-semibold text-paper">Mocks I booked before</h3>
            {onResults && <button type="button" onClick={onResults} className={`${SIDE} !h-10`}>See my results</button>}
          </div>
          <ul className="divide-y divide-line">
            {past.slice(0, 5).map((b) => (
              <li key={b.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-3.5">
                <span className="text-[15px] font-extrabold text-paper">{titleOf(b.set_id)}</span>
                <span className="text-[13px] font-semibold text-mist">{data.timeById[b.exam_time_id] && whenOf(data.timeById[b.exam_time_id])}</span>
                <span className={`ml-auto rounded-xl px-2.5 py-1 text-xs font-extrabold ${STATUS[b.status].cls}`}>{STATUS[b.status].label}</span>
                {b.status === 'finished' && b.late_minutes > 0 && <span className="w-full text-[13px] font-semibold text-coral">You started {b.late_minutes} min late.</span>}
                {b.status === 'rejected' && <span className="w-full text-[13px] font-semibold text-coral">The money for this receipt did not arrive. If you did pay, write to your examiner.</span>}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}

function Times({ rows, place, value, onPick }) {
  if (!rows.length) return <p className="rounded-[14px] bg-panel-2 px-4 py-6 text-sm font-semibold text-paper-dim">No exam times are open yet. Please check again soon.</p>
  return (
    <DayPicker
      rows={rows}
      value={value}
      onPick={onPick}
      full={(t) => place === 'class' && t.class_left === 0}
      note={(t) => (place === 'home' ? 'At home' : t.class_left === 0 ? 'Full' : `${t.class_left} seat${t.class_left === 1 ? '' : 's'} left`)}
    />
  )
}
