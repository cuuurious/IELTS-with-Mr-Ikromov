import { useCallback, useEffect, useMemo, useState } from 'react'
import { supabase } from '../../lib/supabaseClient'
import { STATUS, addDays, money, shortDayOf, tashkentIso, todayKey, whenOf } from '../../lib/mockBooking'
import MockWeek from './MockWeek'

/*
 * Teacher and examiner side of mock registration (migration 210): open exam
 * times, see who is coming, check receipts, move Speaking, and see who was
 * late, who did not come and who has not taken a mock for two weeks.
 */

const INPUT = 'focus-ring h-11 rounded-[14px] border border-line bg-panel-2 px-3 text-sm font-semibold text-paper'
const CARD = 'rounded-[24px] border border-line bg-panel p-5 sm:p-6'
const BTN = 'focus-ring inline-flex h-10 items-center rounded-[12px] px-4 text-[13px] font-extrabold transition disabled:opacity-50'
const ROW = 'grid items-center gap-x-4 gap-y-1.5 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_236px]'
const LINE = `${BTN} border border-line text-paper-dim hover:text-paper`

export default function MockBookingAdmin({ teacher = false, selfId, start = '' }) {
  const [d, setD] = useState(null)
  const [missing, setMissing] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const [view, setView] = useState(start === 'receipts' ? 'receipts' : 'coming')
  const [adding, setAdding] = useState(start === 'times')
  const [settings, setSettings] = useState(false)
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

  const ready = Boolean(d)
  useEffect(() => {
    if (ready && start && start !== 'times') document.getElementById(`mock-${start}`)?.scrollIntoView({ block: 'start' })
  }, [ready, start])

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
            <div className="mr-auto min-w-0">
              <p className="font-brand text-[18px] font-semibold text-paper"><span className={`mr-2.5 inline-block h-3.5 w-3.5 rounded-full align-baseline ${d.st.registration_open ? 'bg-group2' : 'bg-coral'}`} aria-hidden="true" />Registration is {d.st.registration_open ? 'open' : 'closed'}</p>
              <p className="text-sm font-semibold text-mist">
                {d.st.price_uzs == null ? 'Set the price first' : `${money(d.st.price_uzs)} for one mock`}, {d.st.rule_on ? 'one mock every two weeks for everyone' : 'the two-week rule is off'}
              </p>
            </div>
            <button type="button" aria-expanded={settings} onClick={() => setSettings(!settings)} className={`${LINE} h-11`}>{settings ? 'Close settings' : 'Settings'}</button>
            <button type="button" disabled={busy || d.st.price_uzs == null} onClick={() => save({ registration_open: !d.st.registration_open }, d.st.registration_open ? 'Registration is closed.' : 'Registration is open. Students can register now.')} className={`${BTN} h-11 ${d.st.registration_open ? 'border border-coral text-coral' : 'bg-saffron text-[#17213a]'}`}>
              {d.st.registration_open ? 'Close registration' : 'Open registration'}
            </button>
          </div>
          {(settings || d.st.price_uzs == null) && (
            <div className="mt-5 flex flex-wrap items-end gap-x-8 gap-y-4 border-t border-line pt-5">
              <form className="flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); save({ price_uzs: Number(price) }, 'The price is saved.') }}>
                <label className="flex flex-col gap-1 text-[13px] font-bold text-mist">
                  Price of one mock, so’m (0 is free)
                  <input inputMode="numeric" value={price} onChange={(e) => setPrice(e.target.value.replace(/\D/g, '').slice(0, 8))} className={`${INPUT} w-40`} />
                </label>
                <button type="submit" disabled={busy || price === ''} className={`${LINE} h-11`}>Save price</button>
              </form>
              <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm font-bold text-paper">
                <input type="checkbox" checked={d.st.rule_on} disabled={busy} onChange={(e) => save({ rule_on: e.target.checked, ...(e.target.checked ? { rule_from: today } : {}) }, e.target.checked ? 'The two-week rule starts today.' : 'The two-week rule is off.')} className="h-5 w-5 accent-[#2456b0]" />
                Every student takes a mock every two weeks and gets reminders
              </label>
            </div>
          )}
        </section>
      )}

      <section className={CARD}>
        <MockWeek
          times={d.times}
          busy={busy}
          onRemove={(t) => t.booked === 0 && (teacher || t.mine) && (() => act(() => supabase.rpc('close_mock_time', { p_time: t.id }), 'The time was removed.'))}
          side={<button type="button" aria-expanded={adding} onClick={() => setAdding(!adding)} className={`${BTN} h-11 ${adding ? 'border border-line text-paper' : 'bg-saffron text-[#17213a]'}`}>{adding ? 'Close' : 'Open more times'}</button>}
        />
        {adding && <form
          className="mt-5 grid grid-cols-2 gap-3 border-t border-line pt-5 lg:grid-cols-6"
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
          ].map(([l, el]) => <label key={l} className="flex min-w-0 flex-col gap-1 text-[13px] font-bold text-mist">{l}{el}</label>)}
          <button type="submit" disabled={busy || !planned.length} className={`${BTN} h-11 justify-center self-end bg-brass text-onbrass`}>Open {planned.length || ''} time{planned.length === 1 ? '' : 's'}</button>
        </form>}
        {adding && badTime && <p className="mt-2 text-sm font-semibold text-coral">“{badTime}” is not a time. Write times like 09:00, 14:00.</p>}
      </section>

      <section id="mock-receipts" className={CARD}>
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 className="mr-auto font-brand text-[20px] font-semibold text-paper">Bookings</h2>
          <div className="-mx-1 flex max-w-full gap-2 overflow-x-auto px-1 py-1">
          {[['coming', 'Coming'], ['receipts', `Receipts to check${receipts ? ` (${receipts})` : ''}`], ['late', 'Late and missed'], ['all', 'All']].map(([k, l]) => (
            <button key={k} type="button" aria-pressed={view === k} onClick={() => setView(k)} className={`focus-ring shrink-0 rounded-xl px-3.5 py-2.5 text-[13px] font-extrabold ${view === k ? 'bg-brass text-onbrass' : 'bg-panel-2 text-paper-dim'}`}>{l}</button>
          ))}
          </div>
        </div>
        {rows.length === 0 && <p className="text-sm font-semibold text-mist">Nothing here now.</p>}
        <div className={`${ROW} hidden pb-2 text-sm font-semibold text-mist lg:grid ${rows.length ? '' : 'lg:hidden'}`} aria-hidden="true">
          <span>Student</span><span>Mock</span><span>Main exam</span><span>Speaking</span><span />
        </div>
        <div className="divide-y divide-line lg:border-t lg:border-line">
          {rows.map((b) => {
            const sp = d.speaking[b.speaking_slot_id]
            const canCheck = b.pay_method === 'card' && !b.receipt_state && (teacher || b.pay_examiner_id === selfId)
            const canMove = ['confirmed', 'started', 'finished', 'missed'].includes(b.status) && sp && ['scheduled', 'cancelled'].includes(sp.status) && (teacher || sp.examiner_id === selfId)
            const free = d.free.filter((s) => teacher || s.examiner_id === selfId)
            return (
              <article key={b.id} className="py-3.5">
                <div className={ROW}>
                  <div className="min-w-0">
                    <p className="truncate text-[15px] font-extrabold text-paper">{d.names[b.student_id] || 'Student'}</p>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5">
                      <span className={`rounded-lg px-2 py-0.5 text-xs font-extrabold ${STATUS[b.status].cls}`}>{STATUS[b.status].label}</span>
                      {b.late_minutes > 0 && <span className="rounded-lg bg-urgent-tint px-2 py-0.5 text-xs font-extrabold text-coral">{b.late_minutes} min late</span>}
                      {b.receipt_state === 'fake' && b.status !== 'rejected' && <span className="rounded-lg bg-urgent-tint px-2 py-0.5 text-xs font-extrabold text-coral">Not paid</span>}
                      <span className="text-[13px] font-semibold text-mist">{b.ticket_no}</span>
                    </div>
                  </div>
                  <p className="text-sm font-bold text-paper">{d.sets[b.set_id]}<span className="font-semibold text-mist lg:block"><span className="lg:hidden">, </span>{b.place === 'class' ? 'In class' : 'At home'}</span></p>
                  <p className="text-sm font-bold text-paper"><span className="font-semibold text-mist lg:hidden">Main exam: </span>{whenOf(d.at[b.exam_time_id])}</p>
                  <p className="text-sm font-bold text-paper"><span className="font-semibold text-mist lg:hidden">Speaking: </span>{sp && sp.status !== 'cancelled' ? whenOf(sp.scheduled_at) : b.status === 'awaiting_payment' ? 'Waits for the receipt' : 'No time yet'}</p>
                  <div className="mt-1.5 flex flex-wrap gap-2 empty:hidden lg:mt-0 lg:justify-end">
                    {b.receipt_path && (teacher || b.pay_examiner_id === selfId) && <button type="button" className={LINE} onClick={() => openReceipt(b)}>Receipt</button>}
                    {canMove && <button type="button" aria-expanded={moving === b.id} className={LINE} onClick={() => setMoving(moving === b.id ? '' : b.id)}>Move Speaking</button>}
                  </div>
                </div>
                {canCheck && (
                  <div className="mt-3 flex flex-wrap items-center gap-2 rounded-[14px] bg-panel-2 px-3.5 py-2.5">
                    <p className="mr-auto w-full text-sm font-bold text-paper sm:w-auto">Did {money(b.price_uzs)} arrive?</p>
                    <button type="button" disabled={busy} className={`${BTN} bg-brass text-onbrass`} onClick={() => act(() => supabase.rpc('check_mock_receipt', { p_booking: b.id, p_ok: true }), 'Saved. The money arrived.')}>Yes, it did</button>
                    <button type="button" disabled={busy} onBlur={() => setArmed('')} className={`${BTN} border border-coral text-coral`} onClick={() => (armed === b.id ? act(() => supabase.rpc('check_mock_receipt', { p_booking: b.id, p_ok: false }), 'Saved. The student was told.') : setArmed(b.id))}>
                      {armed === b.id ? 'Press again to refuse' : 'No'}
                    </button>
                  </div>
                )}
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
        <section id="mock-overdue" className={CARD}>
          <h2 className="mb-2 font-brand text-[20px] font-semibold text-paper">Late with a mock ({overdue.length})</h2>
          {overdue.length === 0 ? <p className="text-sm font-semibold text-mist">Nobody is late.</p> : (
            <ul className="grid gap-x-8 sm:grid-cols-2 lg:grid-cols-3">
              {overdue.map((r) => (
                <li key={r.student_id} className="border-t border-line py-3">
                  <p className="text-[15px] font-extrabold text-paper">{r.name}</p>
                  <p className="text-sm font-semibold text-mist">{r.last_mock ? `Last mock ${shortDayOf(r.last_mock)}` : 'No mock yet'}, was due {shortDayOf(`${r.due}T12:00:00+05:00`)}</p>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  )
}
