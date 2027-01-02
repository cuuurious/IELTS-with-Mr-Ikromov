import { useCallback, useEffect, useMemo, useState } from 'react'
import { supabase } from '../../lib/supabaseClient'
import { groupDisplayName } from '../../lib/groupLook'
import { addMonths, dayMonth, longDay, monthName, monthYear, rowStatus, shortDay, slotText, tally } from '../../lib/payments'
import ConfirmModal from '../../components/ConfirmModal'

/*
 * PAYMENTS (2 Jan 2027, migration_260).
 *   All groups -> one group (ticks, more lessons, studies free) -> Rules and switches -> History.
 * Until the migration is run the page only says so.
 */

const card = 'rounded-[20px] border border-line bg-panel'
const h2 = 'font-brand text-[18px] font-semibold text-paper'
const quiet = 'focus-ring min-h-10 shrink-0 rounded-[14px] border border-line px-4 text-[13px] font-extrabold text-paper hover:border-brass disabled:opacity-50'
const blue = 'focus-ring min-h-10 shrink-0 rounded-[14px] bg-brass px-4 text-[13px] font-extrabold text-onbrass hover:brightness-110 disabled:opacity-50'
const gold = 'focus-ring min-h-11 shrink-0 rounded-[14px] bg-saffron px-5 text-sm font-extrabold text-onsaffron hover:brightness-105 disabled:opacity-50'
const input = 'focus-ring w-full rounded-[14px] border border-line bg-panel px-3.5 py-2.5 text-[15px] font-semibold text-paper placeholder:font-medium placeholder:text-mist'

const TONE = {
  paid: 'bg-reading-tint text-reading', welcome: 'bg-listening-tint text-listening', extended: 'bg-listening-tint text-listening',
  unpaid: 'bg-vocab-tint text-vocab', popup: 'bg-vocab-tint text-vocab', paused: 'bg-urgent-tint text-urgent',
  free: 'bg-panel-2 text-paper-dim', skip: 'bg-panel-2 text-paper-dim',
}
const Chip = ({ tone, children }) => <span className={`inline-block rounded-xl px-2.5 py-1 text-[12px] font-extrabold ${TONE[tone]}`}>{children}</span>

function Box({ value, label, hint }) {
  return (
    <div className={`${card} p-4`}>
      <p className="font-brand text-[24px] font-semibold tabular-nums text-paper">{value}</p>
      <p className="text-[14px] font-extrabold text-paper">{label}</p>
      {hint && <p className="text-[13px] text-paper-dim">{hint}</p>}
    </div>
  )
}

function ClassDays({ days }) {
  if (!days.length) return <p className="text-[14px] text-paper-dim">No classes this month.</p>
  return (
    <ol className="flex flex-wrap gap-2">
      {days.map((d, i) => (
        <li key={d} className={`rounded-xl px-2.5 py-1.5 text-[13px] font-bold tabular-nums ${i === 5 ? 'bg-urgent-tint text-urgent' : 'bg-panel-2 text-paper'}`}>{i + 1} · {shortDay(d)}</li>
      ))}
    </ol>
  )
}

export default function Payments() {
  const [data, setData] = useState(null)
  const [missing, setMissing] = useState(false)
  const [error, setError] = useState('')
  const [month, setMonth] = useState(null)
  const [view, setView] = useState('groups') // groups | rules | history | a group id
  const [busy, setBusy] = useState(false)
  const [ask, setAsk] = useState(null)

  const load = useCallback(async () => {
    const { data: d, error: e } = await supabase.rpc('pay_overview', { p_month: month })
    if (e) {
      if (e.code === 'PGRST202' || e.code === '42883') setMissing(true)
      else setError(e.message)
      return
    }
    setError('')
    setData(d)
  }, [month])
  useEffect(() => { load() }, [load])

  // Every change goes to the server and is read back: what you see is what is saved.
  const run = async (fn, args) => {
    setBusy(true)
    const { error: e } = await supabase.rpc(fn, args)
    if (e) setError(e.message)
    await load()
    if (e) setError(e.message)
    setBusy(false)
    return !e
  }

  const byGroup = useMemo(() => {
    const m = {}
    for (const s of data?.students || []) (m[s.group_id] ||= []).push(s)
    return m
  }, [data])

  if (missing) {
    return (
      <section className={`${card} p-6`}>
        <h2 className={h2}>Payments are not set up yet</h2>
        <p className="mt-2 text-[15px] leading-6 text-paper-dim">Run <strong>supabase/migration_260_payments.sql</strong> in the Supabase SQL editor, then open this page again. Students see nothing until you switch reminders on here.</p>
      </section>
    )
  }
  if (!data) return error ? <p role="alert" className="rounded-[14px] bg-urgent-tint px-4 py-3 font-bold text-urgent">{error}</p> : <p className="py-16 text-center text-sm text-mist">Loading…</p>

  const { settings, today } = data
  const group = data.groups.find((g) => g.id === view)
  const thisMonth = `${today.slice(0, 7)}-01`

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center gap-2">
        {view !== 'groups' && <button type="button" className={quiet} onClick={() => setView('groups')}>← All groups</button>}
        <div className="flex items-center gap-1 rounded-[14px] border border-line bg-panel p-1">
          <button type="button" aria-label="Month before" disabled={data.month <= settings.start_month} onClick={() => setMonth(addMonths(data.month, -1))} className="focus-ring h-9 w-9 rounded-xl font-extrabold text-paper disabled:opacity-30">‹</button>
          <span className="min-w-[120px] text-center text-[14px] font-extrabold text-paper">{monthYear(data.month)}</span>
          <button type="button" aria-label="Month after" disabled={data.month > thisMonth} onClick={() => setMonth(addMonths(data.month, 1))} className="focus-ring h-9 w-9 rounded-xl font-extrabold text-paper disabled:opacity-30">›</button>
        </div>
        <Chip tone={!settings.enabled ? 'skip' : settings.pausing ? 'paused' : 'unpaid'}>{!settings.enabled ? 'OFF: students see nothing' : settings.pausing ? 'ON: reminders and pausing' : 'ON: reminders only'}</Chip>
        <span className="flex-1" />
        {view !== 'history' && <button type="button" className={quiet} onClick={() => setView('history')}>History</button>}
        {view !== 'rules' && <button type="button" className={quiet} onClick={() => setView('rules')}>Rules and switches</button>}
      </div>
      {error && <p role="alert" className="rounded-[14px] bg-urgent-tint px-4 py-3 text-[14px] font-bold text-urgent">{error}</p>}

      {view === 'groups' && <Groups data={data} byGroup={byGroup} onOpen={setView} />}
      {group && <Group key={`${group.id}${data.month}`} group={group} rows={byGroup[group.id] || []} data={data} run={run} busy={busy} setAsk={setAsk} />}
      {view === 'rules' && <Rules data={data} run={run} busy={busy} setAsk={setAsk} />}
      {view === 'history' && <History />}

      <ConfirmModal open={Boolean(ask)} {...ask} onCancel={() => setAsk(null)} onConfirm={() => { const go = ask?.onConfirm; setAsk(null); go?.() }} />
    </div>
  )
}

function Groups({ data, byGroup, onOpen }) {
  const c = tally(data.students, data.settings.pausing)
  const says = data.students.filter((s) => s.claimed)
  const old = data.students.filter((s) => s.older.length)
  return (
    <>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Box value={c.paid} label={`Paid for ${monthName(data.month)}`} hint={`of ${c.all} students`} />
        <Box value={c.unpaid} label="Not paid yet" hint={c.extended ? `${c.extended} with more lessons` : undefined} />
        <Box value={c.welcome} label="In welcome lessons" />
        <Box value={c.paused} label={data.settings.pausing ? 'Site paused' : 'Would be paused'} hint={data.settings.pausing ? undefined : 'Pausing is off'} />
      </div>
      {(says.length > 0 || old.length > 0) && (
        <section className={`${card} flex flex-col gap-3 p-5`}>
          {says.length > 0 && <p className="text-[15px] leading-6 text-paper"><strong>Say they have paid, but are not ticked:</strong> {says.map((s) => s.name).join(', ')}</p>}
          {old.length > 0 && <p className="text-[15px] leading-6 text-paper"><strong>An earlier month is unpaid:</strong> {old.map((s) => `${s.name} (${s.older.map(monthName).join(', ')})`).join(', ')}</p>}
        </section>
      )}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {data.groups.filter((g) => g.on).map((g) => {
          const rows = byGroup[g.id] || []
          const t = tally(rows, data.settings.pausing)
          const asked = rows.length - t.other
          return (
            <button key={g.id} type="button" onClick={() => onOpen(g.id)} className={`${card} focus-ring p-5 text-left transition hover:border-brass`}>
              <span className="flex items-baseline justify-between gap-2">
                <span className="font-brand text-[20px] font-semibold text-paper">{groupDisplayName(g.name)}</span>
                <span className="text-[13px] font-bold text-paper-dim">{rows.length} {rows.length === 1 ? 'student' : 'students'}</span>
              </span>
              <span className="mt-1 block text-[13px] text-paper-dim">{slotText(g.slots)}</span>
              <span className="mt-3 block h-2 overflow-hidden rounded-full bg-panel-2"><span className="block h-full bg-reading" style={{ width: `${asked ? (t.paid / asked) * 100 : 0}%` }} /></span>
              <span className="mt-3 block text-[14px] font-bold text-paper">{t.paid} paid · {t.unpaid} not paid{t.welcome ? ` · ${t.welcome} welcome` : ''}</span>
              <span className="mt-1 block text-[13px] text-paper-dim">{g.days[5] ? `6th class: ${longDay(g.days[5])}` : 'Fewer than 6 classes: nobody is asked this month'}</span>
            </button>
          )
        })}
      </div>
    </>
  )
}

function Group({ group, rows, data, run, busy, setAsk }) {
  const [only, setOnly] = useState(false)
  const [open, setOpen] = useState(null) // { id, kind: 'more' | 'free' }
  const { settings, month } = data
  const c = tally(rows, settings.pausing)
  const waiting = rows.filter((r) => !r.paid && !r.free && r.plan)
  const shown = only ? waiting : rows
  const mark = (r, paid, m = month) => run('pay_mark', { p_students: [r.id], p_month: m, p_paid: paid })

  return (
    <>
      <section className={`${card} flex flex-col gap-4 p-5`}>
        <div>
          <h2 className="font-brand text-[22px] font-semibold text-paper">{groupDisplayName(group.name)}</h2>
          <p className="text-[14px] text-paper-dim">{slotText(group.slots)} · {c.paid} paid · {c.unpaid} not paid{c.welcome ? ` · ${c.welcome} welcome` : ''}</p>
        </div>
        <ClassDays days={group.days} />
        <div className="flex flex-wrap gap-2">
          <button type="button" aria-pressed={only} className={only ? blue : quiet} onClick={() => setOnly(!only)}>Show only unpaid</button>
          <button
            type="button" className={gold} disabled={busy || !waiting.length}
            onClick={() => setAsk({
              title: `Mark ${waiting.length} students as paid for ${monthName(month)}?`,
              message: 'Their reminders stop at once. You can take a tick off again, one student at a time.',
              points: waiting.map((r) => r.name), confirmLabel: `Mark ${waiting.length} paid`,
              onConfirm: () => run('pay_mark', { p_students: waiting.map((r) => r.id), p_month: month, p_paid: true }),
            })}
          >Mark the rest as paid</button>
        </div>
      </section>

      <ul className={`${card} divide-y divide-line`}>
        {shown.length === 0 && <li className="p-6 text-[15px] text-paper-dim">{only ? 'Everybody has paid.' : 'No students in this group.'}</li>}
        {shown.map((r) => {
          const s = rowStatus(r, settings.pausing)
          const isOpen = open?.id === r.id
          const pause = !r.paid && !r.free && r.plan?.pause
          return (
            <li key={r.id} className="p-4 sm:px-5">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                <div className="min-w-[180px] flex-1">
                  <p className="text-[15px] font-extrabold text-paper">{r.name}</p>
                  <p className="text-[13px] text-paper-dim">
                    {r.free ? r.free_reason : r.paid ? `Ticked ${new Date(r.marked_at).toLocaleDateString('en-GB', { timeZone: 'Asia/Tashkent', day: 'numeric', month: 'long' })}`
                      : r.plan ? `Due ${dayMonth(r.plan.due)}${pause ? ` · pause class ${dayMonth(pause)}` : ''}` : `Joined ${dayMonth(r.joined)}`}
                    {r.plan?.new && ` · new, joined ${dayMonth(r.joined)}`}
                  </p>
                  {r.claimed && <p className="text-[13px] font-bold text-vocab">Says they have paid</p>}
                </div>
                <Chip tone={s.key}>{s.label}</Chip>
                <div className="flex flex-wrap gap-2">
                  {!r.free && (r.paid
                    ? <button type="button" className={quiet} disabled={busy} onClick={() => setAsk({ title: `Take the ${monthName(month)} tick off ${r.name}?`, message: 'Use this if the tick was a mistake. Reminders start again.', confirmLabel: 'Take it off', onConfirm: () => mark(r, false) })}>Undo</button>
                    : <button type="button" className={blue} disabled={busy} onClick={() => mark(r, true)}>Mark paid</button>)}
                  {!r.free && !r.paid && pause && <button type="button" className={quiet} aria-expanded={isOpen && open.kind === 'more'} onClick={() => setOpen(isOpen && open.kind === 'more' ? null : { id: r.id, kind: 'more' })}>More lessons</button>}
                  {!r.paid && (r.free
                    ? <button type="button" className={quiet} disabled={busy} onClick={() => run('pay_set_free', { p_student: r.id, p_free: false, p_reason: '' })}>Pays again</button>
                    : <button type="button" className={quiet} aria-expanded={isOpen && open.kind === 'free'} onClick={() => setOpen(isOpen && open.kind === 'free' ? null : { id: r.id, kind: 'free' })}>Studies free</button>)}
                </div>
              </div>
              {r.older.length > 0 && (
                <div className="mt-3 flex flex-wrap items-center gap-2 rounded-[14px] bg-urgent-tint px-3 py-2">
                  <span className="text-[13px] font-extrabold text-urgent">Earlier month unpaid:</span>
                  {r.older.map((m) => <button key={m} type="button" className={quiet} disabled={busy} onClick={() => mark(r, true, m)}>Mark {monthName(m)} paid</button>)}
                </div>
              )}
              {isOpen && (
                <ReasonForm
                  kind={open.kind} name={r.name} busy={busy}
                  onSave={async (n, reason) => {
                    const ok = open.kind === 'more'
                      ? await run('pay_give_lessons', { p_student: r.id, p_month: month, p_lessons: n, p_reason: reason })
                      : await run('pay_set_free', { p_student: r.id, p_free: true, p_reason: reason })
                    if (ok) setOpen(null)
                  }}
                />
              )}
            </li>
          )
        })}
      </ul>
    </>
  )
}

function ReasonForm({ kind, name, busy, onSave }) {
  const [n, setN] = useState(1)
  const [reason, setReason] = useState('')
  const more = kind === 'more'
  return (
    <form className="mt-3 flex flex-col gap-3 rounded-[16px] bg-panel-2 p-4" onSubmit={(e) => { e.preventDefault(); onSave(n, reason) }}>
      <p className="text-[14px] font-bold text-paper">{more ? `How many more lessons for ${name}? If the pause has already come, they count from the next class.` : `${name} will never be asked to pay.`}</p>
      {more && (
        <div role="group" aria-label="More lessons" className="flex gap-2">
          {[1, 2, 3].map((k) => <button key={k} type="button" aria-pressed={n === k} onClick={() => setN(k)} className={n === k ? blue : quiet}>{k}</button>)}
        </div>
      )}
      <label className="text-[13px] font-extrabold text-paper">Reason (required)
        <textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={2} maxLength={300} placeholder={more ? 'For example: the family will pay on Saturday' : 'For example: scholarship'} className={`${input} mt-1`} />
      </label>
      <button type="submit" className={`${gold} self-start`} disabled={busy || reason.trim().length < 3}>{more ? `Give ${n} more ${n === 1 ? 'lesson' : 'lessons'}` : 'Save'}</button>
    </form>
  )
}

function Switch({ title, text, on, onClick, busy, onLabel, offLabel }) {
  return (
    <div className="flex flex-col items-start gap-2 rounded-[16px] border border-line p-4">
      <p className="text-[15px] font-extrabold text-paper">{title} {on ? 'ON' : 'OFF'}</p>
      <p className="flex-1 text-[14px] leading-6 text-paper-dim">{text}</p>
      <button type="button" className={quiet} disabled={busy} onClick={onClick}>{on ? offLabel : onLabel}</button>
    </div>
  )
}

function Rules({ data, run, busy, setAsk }) {
  const { settings, groups, students } = data
  const [fee, setFee] = useState(String(settings.fee))
  const feeNumber = Number(fee.replace(/\D/g, ''))
  const locked = students.filter((s) => s.would_pause)
  const unpaid = students.filter((s) => !s.paid && !s.free && s.plan)
  const nameOf = (id) => (id ? groupDisplayName(groups.find((g) => g.id === id)?.name || '') : 'All groups')

  return (
    <>
      <section className={`${card} flex flex-col gap-4 p-5`}>
        <h2 className={h2}>Switches</h2>
        <div className="grid gap-3 md:grid-cols-2">
          <Switch
            title="Reminders are" on={settings.enabled} busy={busy} onLabel="Switch reminders on" offLabel="Switch off"
            text="Off: students see nothing. On: a banner from the 3rd and a pop-up from the 11th for students who are not ticked."
            onClick={() => (settings.enabled ? run('pay_save_settings', { p_enabled: false }) : setAsk({
              title: 'Switch reminders on?', message: `${unpaid.length} students are not ticked for ${monthName(data.month)}. First tick everybody who has paid, or they will be reminded too.`,
              confirmLabel: 'Switch on', onConfirm: () => run('pay_save_settings', { p_enabled: true }),
            }))}
          />
          <Switch
            title="Pausing is" on={settings.pausing} busy={busy} onLabel="Start pausing" offLabel="Stop pausing"
            text="Off: reminders only, the site stays open. On: a student who is not ticked is stopped at the 6th class. Works only while reminders are on."
            onClick={() => (settings.pausing ? run('pay_save_settings', { p_pausing: false }) : setAsk({
              title: 'Start pausing the site?', tone: 'coral',
              message: locked.length ? `${locked.length} students would be paused ${settings.enabled ? 'right now' : 'as soon as reminders are on'}:` : 'Nobody would be paused today.',
              points: locked.map((s) => s.name), confirmLabel: 'Start pausing', onConfirm: () => run('pay_save_settings', { p_pausing: true }),
            }))}
          />
        </div>
      </section>

      <section className={`${card} flex flex-col gap-2 p-5 text-[15px] leading-6 text-paper`}>
        <h2 className={h2}>What students see, and when</h2>
        <p><strong>3rd to 10th:</strong> a reminder banner. Payment is due on the 10th.</p>
        <p><strong>From the 11th:</strong> a pop-up once a day, and on every new visit.</p>
        <p><strong>6th class of the month:</strong> the site pauses, if pausing is on. It never stops a timed test that is running.</p>
        <p><strong>New students:</strong> three welcome lessons, due at their own 4th, a pop-up from the 5th, a pause at the 6th. With fewer than 4 classes left in the month, they start paying next month.</p>
        <p><strong>An unpaid month</strong> stays unpaid when the next month starts.</p>
        <form className="mt-2 flex flex-wrap items-end gap-2" onSubmit={(e) => { e.preventDefault(); run('pay_save_settings', { p_fee: feeNumber }) }}>
          <label className="text-[13px] font-extrabold text-paper">Monthly fee, soms (students do not see it)
            <input inputMode="numeric" value={fee} onChange={(e) => setFee(e.target.value)} className={`${input} mt-1`} />
          </label>
          <button type="submit" className={quiet} disabled={busy || !feeNumber || feeNumber === settings.fee}>Save fee</button>
        </form>
      </section>

      <section className={`${card} flex flex-col gap-4 p-5`}>
        <div>
          <h2 className={h2}>Class days in {monthName(data.month)}</h2>
          <p className="text-[14px] text-paper-dim">From each group’s timetable. The red one is the pause class.</p>
        </div>
        {groups.map((g) => (
          <div key={g.id} className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-[15px] font-extrabold text-paper">{groupDisplayName(g.name)}</p>
              <button type="button" className={quiet} disabled={busy} onClick={() => run('pay_set_group', { p_group: g.id, p_on: !g.on })}>{g.on ? 'Take out of payments' : 'Put into payments'}</button>
            </div>
            {g.on ? <ClassDays days={g.days} /> : <p className="text-[14px] text-paper-dim">Not in payments.</p>}
          </div>
        ))}
        <div className="rounded-[14px] bg-vocab-tint px-4 py-3 text-[14px] leading-6 text-paper">
          <p className="font-extrabold text-vocab">Check the days off</p>
          <p>A day off that is missing counts as a class, and the pause comes too early. Add days off in Groups.</p>
          <ul className="mt-1">{data.days_off.map((o, i) => <li key={i}>{nameOf(o.group_id)}: {dayMonth(o.from)}{o.to !== o.from ? ` to ${dayMonth(o.to)}` : ''}{o.reason ? ` · ${o.reason}` : ''}</li>)}</ul>
        </div>
      </section>
    </>
  )
}

function History() {
  const [rows, setRows] = useState(null)
  const [error, setError] = useState('')
  useEffect(() => { supabase.rpc('pay_history').then(({ data, error: e }) => (e ? setError(e.message) : setRows(data))) }, [])
  if (error) return <p role="alert" className="rounded-[14px] bg-urgent-tint px-4 py-3 font-bold text-urgent">{error}</p>
  if (!rows) return <p className="py-10 text-center text-sm text-mist">Loading…</p>
  return (
    <section className={`${card} p-5`}>
      <h2 className={h2}>Last 100 changes</h2>
      <ul className="mt-3 divide-y divide-line">
        {rows.length === 0 && <li className="py-3 text-[15px] text-paper-dim">Nothing yet.</li>}
        {rows.map((r) => (
          <li key={r.id} className="py-3 text-[14px] text-paper">
            <strong>{r.student || 'Settings'}</strong> · {r.action}{r.month ? ` · ${monthName(r.month)}` : ''}{r.detail ? ` · ${r.detail}` : ''}
            <span className="block text-[13px] text-paper-dim">{new Date(r.at).toLocaleString('en-GB', { timeZone: 'Asia/Tashkent', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}{r.by_name ? ` · ${r.by_name}` : ''}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}
