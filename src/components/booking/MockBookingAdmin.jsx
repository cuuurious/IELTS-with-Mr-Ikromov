import { useCallback, useEffect, useMemo, useState } from 'react'
import { supabase } from '../../lib/supabaseClient'
import { STATUS, addDays, dayOf, groupByDay, money, shortDayOf, tashkentIso, timeOf, todayKey, whenOf } from '../../lib/mockBooking'

/*
 * Teacher and examiner side of mock registration (migration 210): open exam
 * times, see who is coming, check receipts, move Speaking, and see who was
 * late, who did not come and who has not taken a mock for two weeks.
 */

const INPUT = 'focus-ring h-11 rounded-[14px] border border-line bg-panel-2 px-3 text-sm font-semibold text-paper'
const CARD = 'rounded-[20px] border border-line bg-panel p-5'
const BTN = 'focus-ring inline-flex h-10 items-center rounded-[12px] px-4 text-[13px] font-extrabold transition disabled:opacity-50'
const LINE = `${BTN} border border-line text-paper-dim hover:text-paper`
const H = ({ children }) => <h3 className="mb-3 font-brand text-[18px] font-semibold text-paper">{children}</h3>

export default function MockBookingAdmin({ teacher = false, selfId }) {
  const [d, setD] = useState(null)
  const [missing, setMissing] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const [view, setView] = useState('coming')
  const [armed, setArmed] = useState('')
  const [moving, setMoving] = useState('')
  const [price, setPrice] = useState('')
  const [form, setForm] = useState({ day: todayKey(), times: '09:00, 14:00, 18:00', days: 7, place: 'both', seats: 10 })

  const load = useCallback(async () => {
    const st = await supabase.from('mock_settings').select('*').eq('id', 1).maybeSingle()
    if (st.error) {
      setMissing(true)
      return
    }
    const [bk, tm, sl, sp, sets, rule] = await Promise.all([
      supabase.from('mock_bookings').select('*').not('status', 'in', '(cancelled,expired)').order('created_at', { ascending: false }).limit(500),
      supabase.rpc('mock_times_open'),
      supabase.from('speaking_open_slots').select('id, examiner_id, starts_at, duration_minutes').eq('status', 'open').gte('starts_at', new Date().toISOString()).order('starts_at').limit(500),
      supabase.from('mock_speaking_slots').select('id, examiner_id, scheduled_at, status').order('scheduled_at', { ascending: false }).limit(500),
      supabase.from('full_mock_sets').select('id, title'),
      teacher ? supabase.rpc('mock_rule_list') : { data: [] },
    ])
    const bad = [bk, tm, sl, sp, sets, rule].find((r) => r.error)
    if (bad) setError(bad.error.message)
    const bookings = bk.data || []
    const people = [...new Set([...bookings.map((b) => b.student_id), ...(sl.data || []).map((s) => s.examiner_id), ...bookings.map((b) => b.pay_examiner_id)].filter(Boolean))]
    const times = [...new Set(bookings.map((b) => b.exam_time_id))]
    const [pr, ot] = await Promise.all([
      people.length ? supabase.from('profiles').select('id, full_name, username').in('id', people) : { data: [] },
      times.length ? supabase.from('mock_exam_times').select('id, starts_at').in('id', times) : { data: [] },
    ])
    const by = (rows, f) => Object.fromEntries((rows || []).map((r) => [r.id, f(r)]))
    setD({
      st: st.data, bookings, times: tm.data || [], free: sl.data || [], rule: rule.data || [],
      speaking: by(sp.data, (r) => r), sets: by(sets.data, (r) => r.title), names: by(pr.data, (r) => r.full_name || r.username), at: by(ot.data, (r) => r.starts_at),
    })
    setPrice((p) => (p === '' && st.data.price_uzs != null ? String(st.data.price_uzs) : p))
  }, [teacher])

  useEffect(() => {
    load()
    const t = setInterval(load, 60000)
    return () => clearInterval(t)
  }, [load])

  const act = async (fn, done) => {
    setBusy(true)
    setError('')
    setNotice('')
    const { data, error: e } = await fn()
    if (e) setError(e.message)
    else setNotice(typeof done === 'function' ? done(data) : done || '')
    setArmed('')
    setMoving('')
    await load()
    setBusy(false)
  }

  const clock = form.times.split(/[,;\s]+/).filter(Boolean)
  const badTime = clock.find((t) => !/^([01]?\d|2[0-3]):[0-5]\d$/.test(t))
  const planned = badTime || !form.day ? [] : Array.from({ length: Math.min(31, Math.max(1, Number(form.days) || 1)) }, (_, i) => clock.map((t) => tashkentIso(addDays(form.day, i), t.padStart(5, '0')))).flat().filter((x) => new Date(x) > new Date())

  const rows = useMemo(() => {
    if (!d) return []
    const late = (b) => b.status === 'missed' || b.late_minutes > 0
    const list = d.bookings.filter((b) => (view === 'coming' ? ['awaiting_payment', 'confirmed', 'started'].includes(b.status) : view === 'receipts' ? b.pay_method === 'card' && !b.receipt_state : view === 'late' ? late(b) : true))
    const sign = view === 'coming' ? 1 : -1
    return list.sort((a, b) => sign * (new Date(d.at[a.exam_time_id]) - new Date(d.at[b.exam_time_id])))
  }, [d, view])

  if (missing) return <div className={CARD}><p className="text-sm font-semibold text-paper-dim">Mock registration is not switched on in the database yet. Please run migration_210_mock_booking.sql first.</p></div>
  if (!d) return <p className="py-10 text-center text-sm text-mist">Loading registration…</p>

  const save = (patch, done) => act(() => supabase.from('mock_settings').update({ ...patch, updated_at: new Date().toISOString() }).eq('id', 1), done)
  const receipts = d.bookings.filter((b) => b.pay_method === 'card' && !b.receipt_state).length
  const today = todayKey()
  const overdue = d.rule.filter((r) => r.due < today && !r.next_mock)

  const openReceipt = async (b) => {
    const tab = window.open('', '_blank')
    const { data, error: e } = await supabase.storage.from('mock-receipts').createSignedUrl(b.receipt_path, 300)
    if (e || !tab) {
      tab?.close()
      setError(e ? 'Could not open this receipt. Please try again.' : 'Your browser blocked the new tab. Please allow pop-ups for this site.')
      return
    }
    tab.opener = null
    tab.location = data.signedUrl
  }

  return (
    <div className="flex flex-col gap-5">
      {error && <div role="alert" className="rounded-[14px] border border-coral bg-urgent-tint px-4 py-3 text-sm font-bold text-coral">{error}</div>}
      {notice && <div role="status" className="rounded-[14px] border border-line bg-reading-tint px-4 py-3 text-sm font-bold text-paper">{notice}</div>}

      {teacher && (
        <section className={CARD}>
          <div className="flex flex-wrap items-center gap-3">
            <div className="mr-auto">
              <p className="font-brand text-[18px] font-semibold text-paper">Registration is {d.st.registration_open ? 'open' : 'closed'}</p>
              <p className="text-sm font-semibold text-mist">{d.st.price_uzs == null ? 'Set the price first. Write 0 if it is free.' : `One mock costs: ${money(d.st.price_uzs)}`}</p>
            </div>
            <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); save({ price_uzs: Number(price) }, 'The price is saved.') }}>
              <input aria-label="Price of one mock in so’m" inputMode="numeric" value={price} onChange={(e) => setPrice(e.target.value.replace(/\D/g, '').slice(0, 8))} placeholder="Price in so’m" className={`${INPUT} w-36`} />
              <button type="submit" disabled={busy || price === ''} className={`${LINE} h-11`}>Save price</button>
            </form>
            <button type="button" disabled={busy || d.st.price_uzs == null} onClick={() => save({ registration_open: !d.st.registration_open }, d.st.registration_open ? 'Registration is closed.' : 'Registration is open. Students can register now.')} className={`${BTN} h-11 ${d.st.registration_open ? 'border border-coral text-coral' : 'bg-saffron text-[#17213a]'}`}>
              {d.st.registration_open ? 'Close registration' : 'Open registration'}
            </button>
          </div>
          <label className="mt-4 flex cursor-pointer items-center gap-3 border-t border-line pt-4 text-sm font-bold text-paper">
            <input type="checkbox" checked={d.st.rule_on} disabled={busy} onChange={(e) => save({ rule_on: e.target.checked, ...(e.target.checked ? { rule_from: today } : {}) }, e.target.checked ? 'The two-week rule starts today.' : 'The two-week rule is off.')} className="h-5 w-5 accent-[#2456b0]" />
            Every student has to take a mock every two weeks (students get reminders)
          </label>
        </section>
      )}

      <section className={CARD}>
        <H>Open main exam times</H>
        <form
          className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6"
          onSubmit={(e) => {
            e.preventDefault()
            act(() => supabase.rpc('open_mock_times', { p_times: planned, p_place: form.place, p_class_seats: form.place === 'home' ? 0 : Number(form.seats) }), (n) => `${n} exam time${n === 1 ? '' : 's'} opened.${n < planned.length ? ' The others were open already.' : ''}`)
          }}
        >
          {[
            ['First day', <input key="a" type="date" min={today} value={form.day} onChange={(e) => setForm({ ...form, day: e.target.value })} className={INPUT} />],
            ['Start times', <input key="b" value={form.times} onChange={(e) => setForm({ ...form, times: e.target.value })} className={INPUT} />],
            ['Number of days', <input key="c" type="number" min="1" max="31" value={form.days} onChange={(e) => setForm({ ...form, days: e.target.value })} className={INPUT} />],
            ['Place', <select key="d" value={form.place} onChange={(e) => setForm({ ...form, place: e.target.value })} className={INPUT}><option value="both">Home and class</option><option value="home">Home only</option><option value="class">Class only</option></select>],
            ['Class seats', <input key="e" type="number" min="1" max="500" disabled={form.place === 'home'} value={form.seats} onChange={(e) => setForm({ ...form, seats: e.target.value })} className={`${INPUT} disabled:opacity-40`} />],
          ].map(([l, el]) => <label key={l} className="flex min-w-0 flex-col gap-1 text-xs font-bold text-mist">{l}{el}</label>)}
          <button type="submit" disabled={busy || !planned.length} className={`${BTN} h-11 justify-center self-end bg-saffron text-[#17213a]`}>Open {planned.length || ''} time{planned.length === 1 ? '' : 's'}</button>
        </form>
        {badTime && <p className="mt-2 text-sm font-semibold text-coral">“{badTime}” is not a time. Write times like 09:00, 14:00.</p>}
        <div className="mt-5 flex flex-col gap-3">
          {d.times.length === 0 && <p className="text-sm font-semibold text-mist">No exam times yet.</p>}
          {groupByDay(d.times, 'starts_at').map(([k, list]) => (
            <div key={k} className="flex flex-wrap items-center gap-2">
              <p className="w-full text-sm font-extrabold text-paper sm:w-44">{shortDayOf(list[0].starts_at)}</p>
              {list.map((t) => (
                <span key={t.id} className="inline-flex items-center gap-2 rounded-xl bg-panel-2 px-3 py-2 text-[13px] font-bold text-paper">
                  {timeOf(t.starts_at)}
                  <span className="text-mist">{t.booked} booked{t.class_left != null ? `, ${t.class_left} class seats left` : ''}</span>
                  {t.booked === 0 && (teacher || t.mine) && (
                    <button type="button" aria-label={`Remove ${whenOf(t.starts_at)}`} disabled={busy} onClick={() => act(() => supabase.rpc('close_mock_time', { p_time: t.id }), 'The time was removed.')} className="focus-ring grid h-6 w-6 place-items-center rounded-lg text-mist hover:bg-urgent-tint hover:text-coral">✕</button>
                  )}
                </span>
              ))}
            </div>
          ))}
        </div>
      </section>

      <section className={CARD}>
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <h3 className="mr-auto font-brand text-[18px] font-semibold text-paper">Bookings</h3>
          {[['coming', 'Coming'], ['receipts', `Receipts to check${receipts ? ` (${receipts})` : ''}`], ['late', 'Late and missed'], ['all', 'All']].map(([k, l]) => (
            <button key={k} type="button" aria-pressed={view === k} onClick={() => setView(k)} className={`focus-ring rounded-xl px-3 py-2 text-[13px] font-extrabold ${view === k ? 'bg-brass text-onbrass' : 'bg-panel-2 text-paper-dim'}`}>{l}</button>
          ))}
        </div>
        {rows.length === 0 && <p className="text-sm font-semibold text-mist">Nothing here now.</p>}
        <div className="flex flex-col gap-2.5">
          {rows.map((b) => {
            const sp = d.speaking[b.speaking_slot_id]
            const canCheck = b.pay_method === 'card' && !b.receipt_state && (teacher || b.pay_examiner_id === selfId)
            const canMove = ['confirmed', 'started', 'finished', 'missed'].includes(b.status) && sp && ['scheduled', 'cancelled'].includes(sp.status) && (teacher || sp.examiner_id === selfId)
            const free = d.free.filter((s) => teacher || s.examiner_id === selfId)
            return (
              <article key={b.id} className="rounded-[14px] bg-panel-2 p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-[15px] font-extrabold text-paper">{d.names[b.student_id] || 'Student'}</p>
                  <span className={`rounded-xl px-2.5 py-1 text-xs font-extrabold ${STATUS[b.status].cls}`}>{STATUS[b.status].label}</span>
                  {b.late_minutes > 0 && <span className="rounded-xl bg-urgent-tint px-2.5 py-1 text-xs font-extrabold text-coral">{b.late_minutes} min late</span>}
                  {b.receipt_state === 'fake' && b.status !== 'rejected' && <span className="rounded-xl bg-urgent-tint px-2.5 py-1 text-xs font-extrabold text-coral">Not paid</span>}
                  <span className="ml-auto text-[13px] font-bold text-mist">Ticket {b.ticket_no}</span>
                </div>
                <p className="mt-1.5 text-sm font-semibold text-paper-dim">
                  {d.sets[b.set_id]}. Main exam {whenOf(d.at[b.exam_time_id])}, {b.place === 'class' ? 'in class' : 'at home'}. Speaking {sp && sp.status !== 'cancelled' ? whenOf(sp.scheduled_at) : b.status === 'awaiting_payment' ? 'held until the receipt comes' : 'has no time'}. {money(b.price_uzs)}.
                </p>
                <div className="mt-3 flex flex-wrap gap-2 empty:hidden">
                  {b.receipt_path && (teacher || b.pay_examiner_id === selfId) && <button type="button" className={LINE} onClick={() => openReceipt(b)}>See the receipt</button>}
                  {canCheck && <button type="button" disabled={busy} className={`${BTN} bg-brass text-onbrass`} onClick={() => act(() => supabase.rpc('check_mock_receipt', { p_booking: b.id, p_ok: true }), 'Saved. The money arrived.')}>Money arrived</button>}
                  {canCheck && (
                    <button type="button" disabled={busy} onBlur={() => setArmed('')} className={`${BTN} border border-coral text-coral`} onClick={() => (armed === b.id ? act(() => supabase.rpc('check_mock_receipt', { p_booking: b.id, p_ok: false }), 'Saved. The student was told.') : setArmed(b.id))}>
                      {armed === b.id ? 'Press again to refuse' : 'Money did not arrive'}
                    </button>
                  )}
                  {canMove && <button type="button" className={LINE} onClick={() => setMoving(moving === b.id ? '' : b.id)}>Change Speaking time</button>}
                </div>
                {moving === b.id && (
                  <label className="mt-3 flex flex-col gap-1 text-xs font-bold text-mist">
                    New Speaking time
                    <select disabled={busy} className={INPUT} value="" onChange={(e) => e.target.value && act(() => supabase.rpc('move_mock_speaking', { p_booking: b.id, p_open_slot: e.target.value }), 'Speaking was moved. The student was told.')}>
                      <option value="">{free.length ? 'Choose a free time' : 'No free times. Open some in Free time first.'}</option>
                      {free.map((s) => <option key={s.id} value={s.id}>{whenOf(s.starts_at)}{teacher ? `, ${d.names[s.examiner_id] || 'examiner'}` : ''}</option>)}
                    </select>
                  </label>
                )}
              </article>
            )
          })}
        </div>
      </section>

      {teacher && d.st.rule_on && (
        <section className={CARD}>
          <H>No mock for two weeks ({overdue.length})</H>
          {overdue.length === 0 ? <p className="text-sm font-semibold text-mist">Nobody is late.</p> : (
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {overdue.map((r) => (
                <div key={r.student_id} className="rounded-[14px] bg-panel-2 px-4 py-3">
                  <p className="text-sm font-extrabold text-paper">{r.name}</p>
                  <p className="text-[13px] font-semibold text-mist">{r.last_mock ? `Last mock: ${shortDayOf(r.last_mock)}` : 'No mock yet'}. Was due {dayOf(`${r.due}T12:00:00+05:00`)}.</p>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  )
}
