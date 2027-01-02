import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { supabase } from '../../lib/supabaseClient'
import { formatBand, roundOverallBand } from '../../lib/ieltsBands'
import ExaminerPayInfo from './ExaminerPayInfo'
import { STATUS, countdown, dayOf, groupByDay, money, shortDayOf, speakingFits, timeOf, whenOf } from '../../lib/mockBooking'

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

function NoBreaks({ late }) {
  return (
    <div className="rounded-[14px] border-2 border-coral bg-urgent-tint p-4 text-coral">
      <p className="text-[15px] font-extrabold leading-6">
        WARNING: THERE ARE NO BREAKS BETWEEN LISTENING, READING AND WRITING. THE EXAM TAKES ABOUT 3 HOURS WITHOUT STOPPING.
      </p>
      <p className="mt-2 text-sm font-extrabold">THE MONEY IS NOT REFUNDED, EVEN IF YOU ARE LATE OR DO NOT COME.</p>
      <p className="mt-2 text-sm font-semibold text-paper">Entry closes {late} minutes after the start.</p>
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
      className={`focus-ring rounded-[14px] border px-4 py-3 text-left text-sm font-bold transition disabled:cursor-not-allowed disabled:opacity-40 ${
        on ? 'border-brass bg-brass text-onbrass' : 'border-line bg-panel-2 text-paper hover:border-brass'
      }`}
    >
      {children}
    </button>
  )
}

export default function MockBooking({ selfId, onStart }) {
  const [data, setData] = useState(null)
  const [now, setNow] = useState(Date.now())
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState('')
  const [step, setStep] = useState(0)
  const [pick, setPick] = useState({ set: null, place: 'home', time: null, slot: null, agree: false })
  const [moving, setMoving] = useState(false)
  const [filter, setFilter] = useState('new')
  const fileRef = useRef(null)
  const topRef = useRef(null)

  const load = useCallback(async () => {
    const res = await Promise.all([
      supabase.from('mock_settings').select('*').eq('id', 1).maybeSingle(),
      supabase.from('mock_bookings').select('*').eq('student_id', selfId).order('created_at', { ascending: false }),
      supabase.rpc('mock_times_open'),
      supabase.from('speaking_open_slots').select('id, examiner_id, starts_at, duration_minutes, status').gte('starts_at', new Date().toISOString()).order('starts_at').limit(1000),
      supabase.from('full_mock_sets').select('id, title, is_active').order('sort_order'),
      supabase.from('full_mock_attempts').select('id, set_id, stage, listening_attempt_id, reading_attempt_id, writing_attempt_id, started_at').eq('student_id', selfId),
      supabase.from('mock_speaking_slots').select('id, examiner_id, scheduled_at, duration_minutes, status, meeting_link, examiner_band, released_at').eq('student_id', selfId),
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
    const ids = (att || []).flatMap((a) => [a.listening_attempt_id, a.reading_attempt_id]).filter(Boolean)
    const wids = (att || []).map((a) => a.writing_attempt_id).filter(Boolean)
    const ref = [...new Set((bk || []).map((b) => b.exam_time_id))]
    const [lr, wr, old] = await Promise.all([
      ids.length ? supabase.from('mock_attempts').select('id, band, released_at').in('id', ids) : { data: [] },
      wids.length ? supabase.from('writing_mock_attempts').select('id, examiner_band, released_at').in('id', wids) : { data: [] },
      ref.length ? supabase.from('mock_exam_times').select('id, starts_at').in('id', ref) : { data: [] },
    ])
    const by = (rows, f) => Object.fromEntries((rows || []).map((r) => [r.id, f(r)]))
    setData({
      st, due,
      bookings: bk || [], times: tm || [], slots: sl || [], sets: sets || [], attempts: att || [],
      speaking: by(sp, (r) => r), examiners: by(ex, (r) => r.full_name || r.username),
      cards: new Set((cards || []).map((c) => (typeof c === 'string' ? c : Object.values(c)[0]))),
      bands: { ...by(lr.data, (r) => (r.released_at ? r.band : null)), ...by(wr.data, (r) => (r.released_at ? r.examiner_band : null)) },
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
    return (
      <section className="overflow-hidden rounded-[20px] border border-line bg-panel">
        <div className="registan-band flex flex-wrap items-center justify-between gap-3 px-5 py-4">
          <div>
            <p className="text-[13px] font-bold text-[#ffd27a]">Exam ticket {b.ticket_no}</p>
            <p className="font-brand text-[18px] font-semibold text-onband">{titleOf(b.set_id)}</p>
          </div>
          <span className="rounded-xl bg-white/15 px-3 py-1.5 text-xs font-extrabold text-onband">{STATUS[b.status].label}</span>
        </div>
        <div className="flex flex-col gap-4 p-5">
          <dl className="grid gap-3 sm:grid-cols-3">
            {[
              ['Listening, Reading, Writing', dayOf(at), `${timeOf(at)}, about 3 hours`],
              ['Speaking', spAt ? dayOf(spAt) : 'Waiting for a time', spAt ? `${timeOf(spAt)} with ${data.examiners[sp?.examiner_id || b.pay_examiner_id] || 'your examiner'}` : 'Your examiner will set it'],
              ['Place', b.place === 'class' ? 'In class' : 'At home', money(b.price_uzs)],
            ].map(([k, v, d]) => (
              <div key={k} className="rounded-[14px] bg-panel-2 p-4">
                <dt className="text-[13px] font-bold text-mist">{k}</dt>
                <dd className="mt-1 text-[16px] font-extrabold text-paper">{v}</dd>
                <dd className="text-sm font-semibold text-paper-dim">{d}</dd>
              </div>
            ))}
          </dl>

          {b.status === 'awaiting_payment' && (
            <div className="flex flex-col gap-3">
              <p className="text-[15px] font-extrabold text-paper">
                Send {money(b.price_uzs)} to this card, then upload the receipt. Your seat is kept for {countdown(new Date(b.hold_until).getTime() - now)}.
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

          {b.status === 'confirmed' && (
            <>
              <NoBreaks late={st.late_minutes} />
              <div className="flex flex-wrap items-center gap-3">
                {now < t ? (
                  <p className="font-brand text-[17px] font-semibold text-paper" aria-live="off">The exam opens in {countdown(t - now)}</p>
                ) : now < closes ? (
                  <>
                    <button type="button" className={MAIN} disabled={Boolean(busy)} onClick={() => start(b)}>{busy === 'start' ? 'Opening…' : 'Start the exam'}</button>
                    <p className="text-sm font-extrabold text-coral">Entry closes in {countdown(closes - now)}</p>
                  </>
                ) : (
                  <p className="text-sm font-extrabold text-coral">Entry is closed. This exam counts as missed.</p>
                )}
                {canMove && <button type="button" className={`${SIDE} sm:ml-auto`} onClick={() => setMoving(!moving)}>{moving ? 'Keep this time' : 'Move the main exam'}</button>}
              </div>
              {sp?.meeting_link && sp.status === 'scheduled' && (
                <a className="text-sm font-extrabold text-brass underline" href={sp.meeting_link} target="_blank" rel="noopener noreferrer">Open the Speaking meeting link</a>
              )}
              {moving && canMove && (
                <div>
                  <p className="mb-3 text-sm font-semibold text-paper-dim">Choose a new time. You can do this up to 2 hours before the exam. Only the examiner or teacher can change Speaking.</p>
                  <Times
                    rows={mainTimes(b.place, b.exam_time_id).filter((x) => !spAt || speakingFits(x.starts_at, { starts_at: spAt, duration_minutes: sp?.duration_minutes || 15 }))}
                    place={b.place}
                    onPick={async (id) => {
                      if (await act('move', () => supabase.rpc('move_mock_booking', { p_booking: b.id, p_time: id }), 'Your main exam was moved.')) setMoving(false)
                    }}
                  />
                </div>
              )}
            </>
          )}

          {b.status === 'started' && (
            <div className="flex flex-wrap items-center gap-3">
              <button type="button" className={MAIN} disabled={Boolean(busy)} onClick={() => start(b)}>{busy === 'start' ? 'Opening…' : 'Go back to the exam'}</button>
              <p className="text-sm font-extrabold text-coral">The clock is still running.</p>
            </div>
          )}
        </div>
      </section>
    )
  }

  const past = data.bookings.filter((b) => !OPEN.includes(b.status) && !['cancelled', 'expired'].includes(b.status))
  const ready = [pick.set, time, slot, pick.agree]

  return (
    <div ref={topRef} className="flex flex-col gap-5">
      {error && <div role="alert" className="rounded-[14px] border border-coral bg-urgent-tint px-4 py-3 text-sm font-bold text-coral">{error}</div>}
      {notice && <div role="status" className="rounded-[14px] border border-line bg-reading-tint px-4 py-3 text-sm font-bold text-paper">{notice}</div>}

      {active ? ticket(active) : !st.registration_open || st.price_uzs == null ? (
        <div className={CARD}><p className="text-sm font-semibold text-paper-dim">Registration is closed now. Your teacher will open it soon.</p></div>
      ) : (
        <section className={CARD}>
          <div className="flex flex-wrap items-end justify-between gap-2">
            <h2 className="font-brand text-[20px] font-semibold text-paper">Register for a mock</h2>
            <p className="text-sm font-extrabold text-paper">{money(st.price_uzs)}</p>
          </div>
          {data.due && <p className="mt-1 text-sm font-semibold text-coral">Every student takes a mock every two weeks. Yours is due by {shortDayOf(`${data.due}T12:00:00+05:00`)}.</p>}

          <ol className="my-5 grid grid-cols-4 gap-2">
            {STEPS.map((s, i) => (
              <li key={s}>
                <button type="button" disabled={i > step} onClick={() => go(i)} aria-current={i === step ? 'step' : undefined} className="focus-ring w-full rounded-lg text-left">
                  <span className={`block h-1.5 rounded-full ${i <= step ? 'bg-saffron' : 'bg-panel-2'}`} />
                  <span className={`mt-1.5 block text-[13px] font-extrabold ${i === step ? 'text-paper' : 'text-mist'}`}>{i + 1}. {s}</span>
                </button>
              </li>
            ))}
          </ol>

          {step === 0 && (
            <>
              <div className="mb-3 flex flex-wrap gap-2">
                {[['new', 'Not taken yet'], ['done', 'Already taken'], ['all', 'All']].map(([k, l]) => (
                  <button key={k} type="button" aria-pressed={filter === k} onClick={() => setFilter(k)} className={`focus-ring rounded-xl px-3 py-2 text-[13px] font-extrabold ${filter === k ? 'bg-brass text-onbrass' : 'bg-panel-2 text-paper-dim'}`}>{l}</button>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
                {openSets.filter((s) => filter === 'all' || (filter === 'done') === doneSets.has(s.id)).map((s) => (
                  <Choice key={s.id} on={pick.set === s.id} onClick={() => setPick({ ...pick, set: s.id })}>
                    {s.title}
                    <span className="mt-0.5 block text-xs font-semibold opacity-80">{doneSets.has(s.id) ? 'You have taken this' : 'New for you'}</span>
                  </Choice>
                ))}
              </div>
            </>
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
              <div className="flex flex-col gap-4">
                {groupByDay(slots, 'starts_at').map(([k, list]) => (
                  <div key={k}>
                    <p className="mb-2 text-sm font-extrabold text-paper">{dayOf(list[0].starts_at)}</p>
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                      {list.map((s) => (
                        <Choice key={s.id} on={pick.slot === s.id} onClick={() => setPick({ ...pick, slot: s.id })}>
                          {timeOf(s.starts_at)}
                          <span className="block truncate text-xs font-semibold opacity-80">{data.examiners[s.examiner_id] || 'Examiner'}</span>
                        </Choice>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )
          )}

          {step === 3 && time && slot && (
            <div className="flex flex-col gap-4">
              <ul className="flex flex-col gap-1.5 rounded-[14px] bg-panel-2 p-4 text-sm font-bold text-paper">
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

          <div className="mt-6 flex justify-between gap-2">
            {step > 0 ? <button type="button" className={SIDE} onClick={() => go(step - 1)}>Back</button> : <span />}
            {step < 3 ? (
              <button type="button" className={MAIN} disabled={!ready[step]} onClick={() => go(step + 1)}>Next</button>
            ) : (
              <button type="button" className={MAIN} disabled={!ready.every(Boolean) || Boolean(busy)} onClick={register}>
                {busy === 'register' ? 'Registering…' : st.price_uzs > 0 ? 'Register and pay' : 'Register'}
              </button>
            )}
          </div>
        </section>
      )}

      {past.length > 0 && (
        <section className={CARD}>
          <h3 className="mb-3 font-brand text-[18px] font-semibold text-paper">My mocks</h3>
          <div className="flex flex-col gap-3">
            {past.map((b) => {
              const a = data.attempts.find((x) => x.id === b.full_attempt_id)
              const sp = data.speaking[b.speaking_slot_id]
              const bands = [
                ['Listening', data.bands[a?.listening_attempt_id]],
                ['Reading', data.bands[a?.reading_attempt_id]],
                ['Writing', data.bands[a?.writing_attempt_id]],
                ['Speaking', sp?.released_at ? sp.examiner_band : null],
              ].map(([k, v]) => [k, v == null ? null : Number(v)])
              const all = bands.every(([, v]) => v != null)
              return (
                <article key={b.id} className="rounded-[14px] bg-panel-2 p-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-[15px] font-extrabold text-paper">{titleOf(b.set_id)}</p>
                    <p className="text-[13px] font-semibold text-mist">{data.timeById[b.exam_time_id] && whenOf(data.timeById[b.exam_time_id])}</p>
                    <span className={`ml-auto rounded-xl px-2.5 py-1 text-xs font-extrabold ${STATUS[b.status].cls}`}>{STATUS[b.status].label}</span>
                  </div>
                  {b.status === 'finished' && (
                    <>
                      <dl className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-5">
                        {[...bands, ['Overall', all ? roundOverallBand(bands.reduce((s, [, v]) => s + v, 0) / 4) : null]].map(([k, v]) => (
                          <div key={k} className={`rounded-xl p-2.5 text-center ${k === 'Overall' ? 'bg-brass text-onbrass' : 'bg-panel text-paper'}`}>
                            <dt className="text-xs font-bold opacity-80">{k}</dt>
                            <dd className="font-brand text-[20px] font-semibold">{v == null ? '…' : formatBand(v)}</dd>
                          </div>
                        ))}
                      </dl>
                      {!all && <p className="mt-2 text-[13px] font-semibold text-mist">The missing bands appear here when your teacher releases them.</p>}
                    </>
                  )}
                  {b.status === 'finished' && b.late_minutes > 0 && <p className="mt-2 text-[13px] font-semibold text-coral">You started {b.late_minutes} min late.</p>}
                  {b.status === 'rejected' && <p className="mt-2 text-[13px] font-semibold text-coral">The money for this receipt did not arrive. If you did pay, write to your examiner.</p>}
                </article>
              )
            })}
          </div>
        </section>
      )}
    </div>
  )
}

function Times({ rows, place, value, onPick }) {
  if (!rows.length) return <p className="rounded-[14px] bg-panel-2 px-4 py-6 text-sm font-semibold text-paper-dim">No exam times are open yet. Please check again soon.</p>
  return (
    <div className="flex flex-col gap-4">
      {groupByDay(rows, 'starts_at').map(([k, list]) => (
        <div key={k}>
          <p className="mb-2 text-sm font-extrabold text-paper">{dayOf(list[0].starts_at)}</p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {list.map((t) => {
              const full = place === 'class' && t.class_left === 0
              return (
                <Choice key={t.id} on={value === t.id} disabled={full} onClick={() => onPick(t.id)}>
                  {timeOf(t.starts_at)}
                  <span className="block text-xs font-semibold opacity-80">{place === 'home' ? 'At home' : full ? 'Full' : `${t.class_left} seat${t.class_left === 1 ? '' : 's'} left`}</span>
                </Choice>
              )
            })}
          </div>
        </div>
      ))}
    </div>
  )
}
