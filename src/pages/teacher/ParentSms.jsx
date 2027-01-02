import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../../lib/supabaseClient'
import { groupDisplayName } from '../../lib/groupLook'
import { PARENT_TEXTS, fillParentText } from '../../lib/parentTexts'
import SendNow from '../../components/parentSms/SendNow'
import { fnErrorMessage, parsePhone, prettyPhone, smsParts } from '../../components/parentSms/smsTools'

/*
 * PARENT SMS (new page, 2 Jan 2027).
 *   Before lessons: one SMS to each parent a few hours before the lesson,
 *                   chosen from the 200 ready texts. Off / Trial / My phone / Live.
 *   Ready texts:    all 200, as the parent will see them. Nothing to paste.
 *   Parents:        numbers, names, language, "parent agreed".
 *   Send now:       by hand, any time (as before).
 *   History:        every SMS, with Eskiz's answer.
 * The automatic part needs migration_230 and the new parent-sms function.
 * Until then (`ready` is false) everything else works with the old tables.
 */

const TABS = [
  ['lessons', 'Before lessons'],
  ['texts', 'Ready texts'],
  ['parents', 'Parents'],
  ['send', 'Send now'],
  ['history', 'History'],
]

const SITUATIONS = [
  { key: 'A', title: 'All done', hint: 'Every lesson due so far is finished', tint: 'bg-reading-tint', ink: 'text-reading', bar: 'bg-reading' },
  { key: 'E', title: 'Record', hint: '3+ lessons in a row on time, or 20% more points', tint: 'bg-vocab-tint', ink: 'text-vocab', bar: 'bg-saffron' },
  { key: 'B', title: 'One lesson left', hint: 'Exactly one lesson is overdue', tint: 'bg-listening-tint', ink: 'text-listening', bar: 'bg-listening' },
  { key: 'C', title: 'Falling behind', hint: 'Two or more lessons are overdue', tint: 'bg-urgent-tint', ink: 'text-urgent', bar: 'bg-urgent' },
  { key: 'D', title: 'Not active', hint: 'Nothing on the site for 7 days', tint: 'bg-speaking-tint', ink: 'text-speaking', bar: 'bg-speaking' },
]
const SIT = Object.fromEntries(SITUATIONS.map((s) => [s.key, s]))

const EXAMPLE = {
  uz: { ota: 'Dilnoza opa', ism: 'Madina', qolgan: 3, ball: 268, oldingi: 214, seriya: 4 },
  ru: { ota: 'Марина Ивановна', ism: 'Мадина', qolgan: 3, ball: 268, oldingi: 214, seriya: 4 },
}
// The only texts Eskiz lets a new account send.
const ESKIZ_TEST_TEXTS = ['Bu Eskiz dan test', 'Это тест от Eskiz', 'This is test from Eskiz']

const cardCls = 'rounded-[20px] border border-line bg-panel'
const h2 = 'font-brand text-[18px] font-semibold text-paper'
const inputCls = 'focus-ring h-11 w-full rounded-[14px] border border-line bg-panel px-3.5 text-[15px] font-semibold text-paper placeholder:font-medium placeholder:text-mist'
const mainBtn = 'focus-ring h-11 shrink-0 rounded-[14px] bg-saffron px-5 text-sm font-extrabold text-onsaffron hover:brightness-105 disabled:opacity-50'
const blueBtn = 'focus-ring h-10 shrink-0 rounded-[14px] bg-brass px-4 text-[13px] font-extrabold text-onbrass hover:brightness-110 disabled:opacity-50'
const quietBtn = 'focus-ring h-10 shrink-0 rounded-[14px] border border-line px-4 text-[13px] font-extrabold text-paper hover:border-brass disabled:opacity-50'

function Segmented({ items, value, onChange, label }) {
  return (
    <div role="group" aria-label={label} className="flex w-fit max-w-full flex-wrap gap-1 rounded-[16px] border border-line bg-panel p-1">
      {items.map(([k, l]) => (
        <button key={k} type="button" aria-pressed={value === k} onClick={() => onChange(k)} className={`focus-ring h-10 shrink-0 rounded-[12px] px-3 text-sm sm:px-4 font-extrabold transition ${value === k ? 'bg-brass text-onbrass' : 'text-paper-dim hover:text-paper'}`}>
          {l}
        </button>
      ))}
    </div>
  )
}

function Chip({ situation }) {
  const s = SIT[situation]
  return s ? <span className={`shrink-0 rounded-xl px-2.5 py-1 text-[12px] font-extrabold ${s.tint} ${s.ink}`}>{s.title}</span> : null
}

// A text as it looks on the parent's phone.
function Bubble({ text }) {
  const p = smsParts(text)
  return (
    <div>
      <p className="whitespace-pre-wrap rounded-[20px] rounded-bl-[6px] bg-panel px-4 py-3 text-[15px] leading-relaxed text-paper">{text}</p>
      <p className="mt-2 text-[12px] font-bold text-paper-dim">{p.length} characters · {p.parts} SMS</p>
    </div>
  )
}

/*
 * One SMS to the teacher's own phone. The function's test mode sends the
 * saved text, so the chosen text is saved, sent, and the old text put back.
 */
async function sendTestSms(phone, text) {
  const { data: before, error: e1 } = await supabase.from('parent_sms_settings').select('enabled, template').eq('id', 1).maybeSingle()
  if (e1 || !before) return { error: e1?.message || 'Parent SMS settings are missing.' }
  if (before.enabled) return { error: 'The old automatic homework SMS is on. Switch it off first.' }
  const { error: e2 } = await supabase.from('parent_sms_settings').update({ template: text }).eq('id', 1)
  if (e2) return { error: e2.message }
  try {
    const { data, error } = await supabase.functions.invoke('parent-sms', { body: { mode: 'test', phone } })
    return error || data?.error ? { error: await fnErrorMessage(error, data) } : { ok: true }
  } finally {
    await supabase.from('parent_sms_settings').update({ template: before.template }).eq('id', 1)
  }
}

function TestCard({ text, setText, phone, setPhone, onSent }) {
  const [state, setState] = useState(null) // null | {busy} | {ok} | {error}
  const isFixed = ESKIZ_TEST_TEXTS.includes(text)
  const send = async () => {
    const p = parsePhone(phone)
    if (!p) return setState({ error: 'Type a number like +998 90 123 45 67.' })
    setState({ busy: true })
    setState(await sendTestSms(p, text))
    onSent()
  }
  return (
    <section className={`${cardCls} flex flex-col gap-4 p-5 sm:p-6`}>
      <div>
        <h2 className={h2}>Test on your own phone</h2>
        <p className="mt-1 text-[14px] text-paper-dim">Pick a text and send it to yourself. Parents get nothing.</p>
      </div>
      <div className="flex flex-wrap gap-2">
        {ESKIZ_TEST_TEXTS.map((t) => (
          <button key={t} type="button" aria-pressed={text === t} onClick={() => { setText(t); setState(null) }} className={`focus-ring rounded-[12px] px-3 py-2 text-[13px] font-bold ${text === t ? 'bg-brass text-onbrass' : 'bg-panel-2 text-paper-dim hover:text-paper'}`}>{t}</button>
        ))}
      </div>
      {!isFixed && (
        <div className="rounded-[16px] bg-panel-2 p-4">
          <p className="text-[14px] leading-relaxed text-paper">{text}</p>
          <p className="mt-2 text-[12px] font-bold text-mist">From Ready texts. Eskiz refuses it until your account is out of test mode.</p>
        </div>
      )}
      <div className="flex flex-col gap-2 sm:flex-row">
        <input type="tel" value={phone} onChange={(e) => { setPhone(e.target.value); setState(null) }} placeholder="+998 90 123 45 67" aria-label="Your phone number" className={`${inputCls} tabular-nums`} />
        <button type="button" onClick={send} disabled={state?.busy} className={mainBtn}>{state?.busy ? 'Sending…' : 'Send test'}</button>
      </div>
      {state?.ok && <p role="status" className="rounded-[14px] bg-reading-tint px-4 py-3 text-[14px] font-bold text-reading">Eskiz accepted it. It should arrive in about a minute.</p>}
      {state?.error && <p role="alert" className="rounded-[14px] bg-urgent-tint px-4 py-3 text-[14px] font-bold text-urgent">{state.error}</p>}
    </section>
  )
}

const MODES = [
  { key: 'off', title: 'Off', text: 'Nothing happens' },
  { key: 'trial', title: 'Trial', text: 'Chooses the texts and lists them in History, sends nothing' },
  { key: 'phone', title: 'My phone', text: 'Up to 3 at a time go to your test number' },
  { key: 'live', title: 'Live', text: 'Parents get them' },
]
const modeOf = (s) => (!s?.enabled ? 'off' : s.dry_run ? 'trial' : s.test_mode ? 'phone' : 'live')
const PATCH = {
  off: { enabled: false },
  trial: { enabled: true, dry_run: true, test_mode: true },
  phone: { enabled: true, dry_run: false, test_mode: true },
  live: { enabled: true, dry_run: false, test_mode: false },
}

function Lessons({ ready, settings, setSettings, students, phones, goTo, testPhone }) {
  const [day, setDay] = useState('today')
  const [preview, setPreview] = useState(null)
  const [error, setError] = useState('')
  const [askLive, setAskLive] = useState(false)
  const mode = modeOf(settings)
  const withPhone = students.filter((s) => phones[s.id]).length
  const agreed = students.filter((s) => phones[s.id]?.confirmed_at).length

  const save = async (patch) => {
    const { data, error: e } = await supabase.from('parent_msg_settings').update(patch).eq('id', 1).select().single()
    setError(e ? e.message : '')
    if (!e) setSettings(data)
  }
  const choose = (k) => {
    setAskLive(false)
    if (k === 'live' && mode !== 'live') return setAskLive(true)
    if (k === 'phone') {
      const p = settings.test_phone || parsePhone(testPhone)
      if (!p) return setError('First type your number in "Test on your own phone".')
      return save({ ...PATCH.phone, test_phone: p })
    }
    save(PATCH[k])
  }

  useEffect(() => {
    if (!ready) return undefined
    let off = false
    setPreview({ loading: true })
    const t = new Date()
    t.setUTCDate(t.getUTCDate() + (day === 'tomorrow' ? 1 : 0))
    t.setUTCHours(2, 0, 0, 0) // 07:00 in Tashkent
    supabase.functions.invoke('parent-sms', { body: { mode: 'lesson', preview: true, at: t.toISOString() } }).then(async ({ data, error: e }) => {
      const msg = e || data?.error ? await fnErrorMessage(e, data) : data?.decisions ? '' : 'The new parent-sms function is not deployed yet.'
      if (!off) setPreview(msg ? { error: msg } : data)
    })
    return () => { off = true }
  }, [ready, day])

  const nameOf = useMemo(() => Object.fromEntries(students.map((s) => [s.id, s.full_name || s.username])), [students])
  const messages = (preview?.decisions || []).filter((d) => d.text)
  const waiting = (preview?.decisions || []).filter((d) => ['today_lesson_open', 'weekly_limit', 'no_text_fits', 'no_phone', 'not_confirmed', 'no_child_name'].includes(d.skip))
  const why = { today_lesson_open: 'today’s lesson not finished yet', weekly_limit: 'already 2 reminders this week', no_text_fits: 'names too long for one SMS', no_phone: 'no number', not_confirmed: 'parent has not agreed yet', no_child_name: 'no name for the SMS' }
  const reasons = Object.entries(waiting.reduce((m, d) => ({ ...m, [d.skip]: (m[d.skip] || 0) + 1 }), {}))

  return (
    <section className={`${cardCls} overflow-hidden`}>
      <div className="p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className={h2}>One SMS before every lesson</h2>
            <p className="mt-1 max-w-[56ch] text-[14px] text-paper-dim">About 3 hours before class, each parent gets the text that fits their child. No lesson that day, no SMS.</p>
          </div>
          <button type="button" onClick={() => goTo('parents')} className={quietBtn}>{withPhone} of {students.length} parents have a number</button>
        </div>

        {ready ? (
          <>
            <div role="group" aria-label="What happens before lessons" className="mt-5 grid gap-2 sm:grid-cols-4">
              {MODES.map((m) => (
                <button key={m.key} type="button" aria-pressed={mode === m.key} onClick={() => choose(m.key)} className={`focus-ring flex flex-col items-start rounded-[16px] border-2 px-4 py-3 text-left transition ${mode === m.key ? (m.key === 'live' ? 'border-reading bg-reading-tint' : 'border-brass bg-[color-mix(in_srgb,var(--color-brass)_10%,var(--color-panel))]') : 'border-line hover:border-mist'}`}>
                  <span className="block text-[15px] font-extrabold text-paper">{m.title}</span>
                  <span className="mt-0.5 block text-[12.5px] leading-snug text-paper-dim">{m.text}</span>
                </button>
              ))}
            </div>
            {askLive && (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-[16px] bg-vocab-tint px-4 py-3">
                <p className="text-[14px] font-bold text-paper">Real SMS will go to {agreed} {agreed === 1 ? 'parent' : 'parents'} before their child’s lessons.</p>
                <span className="flex gap-2">
                  <button type="button" onClick={() => setAskLive(false)} className={quietBtn}>Not yet</button>
                  <button type="button" onClick={() => { setAskLive(false); save(PATCH.live) }} className={mainBtn}>Go live</button>
                </span>
              </div>
            )}
            <label className="mt-4 flex cursor-pointer items-start gap-3 rounded-[16px] bg-panel-2 px-4 py-3">
              <input type="checkbox" checked={Boolean(settings.due_today_as_b)} onChange={(e) => save({ due_today_as_b: e.target.checked })} className="mt-1 h-4 w-4 accent-brass" />
              <span className="text-[14px] text-paper"><strong className="font-extrabold">Remind about today’s lesson.</strong> <span className="text-paper-dim">If only today’s lesson is unfinished, send “One lesson left”. When this is off, that parent gets no SMS.</span></span>
            </label>
            {error && <p role="alert" className="mt-3 text-[14px] font-bold text-urgent">{error}</p>}
          </>
        ) : (
          <div className="mt-5 rounded-[16px] bg-vocab-tint px-4 py-4">
            <p className="text-[15px] font-extrabold text-paper">Not switched on yet</p>
            <p className="mt-1 text-[14px] text-paper-dim">The automatic part starts after the database step (migration 230). Until then you can test on your phone, look through the texts, add parents’ numbers and send by hand.</p>
          </div>
        )}
      </div>

      {ready && (
        <div className="border-t border-line bg-panel-2/50 p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-[16px] font-extrabold text-paper">Who gets what</h3>
            <Segmented label="Day" value={day} onChange={setDay} items={[['today', 'Today'], ['tomorrow', 'Tomorrow']]} />
          </div>
          {!preview || preview.loading ? <p className="mt-4 text-sm font-semibold text-mist">Checking lessons…</p> : preview.error ? <p className="mt-4 text-[14px] font-bold text-urgent">{preview.error}</p> : (
            <>
              <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-5">
                {SITUATIONS.map((s) => (
                  <div key={s.key} className={`rounded-[16px] px-4 py-3 ${s.tint}`}>
                    <p className={`font-brand text-[24px] font-semibold leading-none ${s.ink}`}>{messages.filter((d) => d.situation === s.key).length}</p>
                    <p className="mt-1.5 text-[13px] font-extrabold text-paper-dim">{s.title}</p>
                  </div>
                ))}
              </div>
              {messages.length ? (
                <ul className="mt-4 flex max-h-[460px] flex-col gap-2 overflow-y-auto">
                  {messages.map((d) => (
                    <li key={`${d.studentId}-${d.group}`} className="rounded-[16px] border border-line bg-panel px-4 py-3">
                      <p className="flex flex-wrap items-center gap-2"><span className="text-[15px] font-extrabold text-paper">{nameOf[d.studentId] || d.child}</span><span className="text-[13px] text-mist">{groupDisplayName(d.group)}</span><span className="ml-auto"><Chip situation={d.situation} /></span></p>
                      <p className="mt-1.5 text-[14px] leading-relaxed text-paper-dim">{d.text}</p>
                    </li>
                  ))}
                </ul>
              ) : <p className="mt-4 rounded-[16px] bg-panel px-4 py-5 text-center text-[15px] font-semibold text-paper-dim">No SMS for this day.</p>}
              {reasons.length > 0 && <p className="mt-3 text-[13px] text-paper-dim"><strong className="font-extrabold text-paper">No SMS for {waiting.length}:</strong> {reasons.map(([k, n]) => `${n} ${why[k]}`).join(', ')}.</p>}
            </>
          )}
        </div>
      )}
    </section>
  )
}

function Texts({ onTest, onUse }) {
  const [sit, setSit] = useState('A')
  const [lang, setLang] = useState('uz')
  const [n, setN] = useState(0)
  const [copied, setCopied] = useState('')
  const s = SIT[sit]
  const list = PARENT_TEXTS[sit][lang]
  const shown = list.map((t) => fillParentText(t, lang, EXAMPLE[lang]))
  const needsNumbers = /\{(ball|oldingi|seriya|qolgan)\}/.test(list[n])
  const pick = (k) => { setSit(k); setN(0); setCopied('') }
  const copy = async (text, what) => {
    try { await navigator.clipboard.writeText(text); setCopied(what) } catch { setCopied('Could not copy.') }
  }
  // For Send now: the page there fills {student}.
  const forSendNow = () => fillParentText(list[n].replace(/\{ism\}/g, '{student}'), lang, { ota: lang === 'ru' ? 'родители' : 'ota-ona' })

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-[14px] font-semibold text-paper-dim">200 texts, already in the site. The system picks one that fits and doesn’t repeat the last one.</p>
        <Segmented label="Language" value={lang} onChange={(l) => { setLang(l); setCopied('') }} items={[['uz', 'O‘zbek'], ['ru', 'Русский']]} />
      </div>
      <div role="group" aria-label="Situation" className="grid grid-cols-2 gap-2 md:grid-cols-5">
        {SITUATIONS.map((x) => (
          <button key={x.key} type="button" aria-pressed={sit === x.key} onClick={() => pick(x.key)} className={`focus-ring flex flex-col items-start rounded-[16px] px-4 py-3 text-left transition ${x.tint} ${sit === x.key ? 'ring-2 ring-current ' + x.ink : 'opacity-75 hover:opacity-100'}`}>
            <span className={`block text-[15px] font-extrabold ${x.ink}`}>{x.title}</span>
            <span className="mt-0.5 block text-[12.5px] leading-snug text-paper-dim">{x.hint}</span>
          </button>
        ))}
      </div>
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
        <ol className={`${cardCls} order-2 overflow-hidden lg:order-1`}>
          {shown.map((t, i) => (
            <li key={i} className="border-t border-line first:border-0">
              <button type="button" aria-pressed={n === i} onClick={() => { setN(i); setCopied('') }} className={`focus-ring flex w-full items-start gap-3 px-4 py-3 text-left ${n === i ? s.tint : 'hover:bg-panel-2'}`}>
                <span className={`w-6 shrink-0 pt-px text-right text-[13px] font-extrabold tabular-nums ${n === i ? s.ink : 'text-mist'}`}>{i + 1}</span>
                <span className="text-[14.5px] leading-relaxed text-paper">{t}</span>
              </button>
            </li>
          ))}
        </ol>
        <aside className={`order-1 rounded-[24px] p-5 lg:sticky lg:top-4 lg:order-2 ${s.tint}`}>
          <p className={`mb-3 text-[14px] font-extrabold ${s.ink}`}>On the parent’s phone</p>
          <Bubble text={shown[n]} />
          <p className="mt-3 text-[13px] text-paper-dim">The names{needsNumbers ? ' and numbers' : ''} are examples. The real ones are filled in for each child.</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" onClick={() => onTest(shown[n])} className={blueBtn}>Test on my phone</button>
            {!needsNumbers && <button type="button" onClick={() => onUse(forSendNow())} className={`${quietBtn} bg-panel`}>Use in Send now</button>}
            <button type="button" onClick={() => copy(list.join('\n'), 'These 20 texts are copied.')} className={`${quietBtn} bg-panel`}>Copy these 20 for Eskiz</button>
          </div>
          {copied && <p role="status" className="mt-2 text-[13px] font-bold text-paper">{copied}</p>}
        </aside>
      </div>
    </div>
  )
}

// First name for the SMS, guessed from the profile name (either order, surnames dropped).
const SURNAME = /(ov|ova|ev|eva|yev|yeva|ovich|evich|ovna|evna|qizi|o'g'li|ugli)$/i
const ASCII = /^[ -~]*$/
function guessChildName(full) {
  const words = String(full || '').replace(/[ʻʼ’‘`´]/g, "'").replace(/[,.;]/g, ' ').trim().split(/\s+/)
  const w = words.find((x) => x.length > 1 && !SURNAME.test(x))
  return w && ASCII.test(w) ? w.charAt(0).toUpperCase() + w.slice(1).toLowerCase() : ''
}

function ParentRow({ student, saved, ready, onSaved }) {
  const start = () => ({
    phone: saved ? prettyPhone(saved.phone) : '',
    parent: saved?.parent_name || '',
    child: saved?.child_name || guessChildName(student.full_name || student.username),
    lang: saved?.lang || 'uz',
    agreed: Boolean(saved?.confirmed_at),
    on: saved ? saved.sms_enabled !== false && !saved.paused : true,
  })
  const [f, setF] = useState(start)
  const [state, setState] = useState('')
  useEffect(() => { setF(start()) }, [saved]) // eslint-disable-line
  const set = (k, v) => { setF((p) => ({ ...p, [k]: v })); setState('') }
  const phone = parsePhone(f.phone)
  const first = start()
  const changed = Object.keys(f).some((k) => f[k] !== first[k])
  const name = student.full_name || student.username

  const save = async () => {
    if (!f.phone.trim()) {
      if (!saved) return setState('Type a phone number first')
      const { error } = await supabase.from('parent_phones').delete().eq('student_id', student.id)
      if (error) return setState(error.message)
      return onSaved(student.id, null)
    }
    if (!phone) return setState('Use a number like +998 90 123 45 67')
    const row = { student_id: student.id, phone, parent_name: f.parent.trim(), sms_enabled: f.on }
    if (ready) {
      if (!f.child.trim()) return setState('Write the child’s name for the SMS')
      if (f.lang === 'uz' && !ASCII.test(f.child + f.parent)) return setState("Uzbek SMS: Latin letters and a plain ' only")
      Object.assign(row, { child_name: f.child.trim(), lang: f.lang, paused: false, confirmed_at: f.agreed ? saved?.confirmed_at || new Date().toISOString() : null })
    }
    setState('Saving…')
    const { data, error } = await supabase.from('parent_phones').upsert(row, { onConflict: 'student_id' }).select().single()
    if (error) return setState(error.message)
    setState('')
    onSaved(student.id, data)
  }
  const onKey = (e) => e.key === 'Enter' && changed && save()
  const long = ready && f.phone && f.child.length + f.parent.length > (f.lang === 'ru' ? 21 : 26)
  const cols = ready ? 'lg:grid-cols-[minmax(0,1.1fr)_170px_minmax(0,1fr)_minmax(0,0.8fr)_112px_150px_92px]' : 'lg:grid-cols-[minmax(0,1.2fr)_190px_minmax(0,1fr)_150px_92px]'

  return (
    <li className={`grid grid-cols-2 items-center gap-2 border-t border-line py-3 first:border-0 ${cols}`}>
      <div className="col-span-2 min-w-0 lg:col-span-1">
        <p className="truncate text-[15px] font-extrabold text-paper">{name}</p>
        <p className="truncate text-[12px] text-mist">{student.groups.join(', ')}</p>
      </div>
      <input type="tel" value={f.phone} onChange={(e) => set('phone', e.target.value)} onKeyDown={onKey} placeholder="+998 90 123 45 67" aria-label={`Parent phone for ${name}`} className={`${inputCls} col-span-2 tabular-nums lg:col-span-1 ${f.phone && !phone ? 'border-urgent' : ''}`} />
      <input value={f.parent} onChange={(e) => set('parent', e.target.value)} onKeyDown={onKey} placeholder={f.lang === 'ru' ? 'Марина Ивановна' : 'Dilnoza opa'} aria-label={`How to address the parent of ${name}`} className={inputCls} />
      {ready && <input value={f.child} onChange={(e) => set('child', e.target.value)} onKeyDown={onKey} placeholder="Child’s name" aria-label={`Name of ${name} in the SMS`} className={inputCls} />}
      {ready && (
        <select value={f.lang} onChange={(e) => set('lang', e.target.value)} aria-label={`SMS language for ${name}`} className={`${inputCls} px-2`}>
          <option value="uz">O‘zbek</option>
          <option value="ru">Русский</option>
        </select>
      )}
      <div className="flex flex-col gap-1 text-[13px] font-semibold text-paper-dim">
        {ready && <label className="flex items-center gap-2"><input type="checkbox" checked={f.agreed} onChange={(e) => set('agreed', e.target.checked)} className="h-4 w-4 accent-brass" />Parent agreed</label>}
        <label className="flex items-center gap-2"><input type="checkbox" checked={f.on} onChange={(e) => set('on', e.target.checked)} className="h-4 w-4 accent-brass" />Automatic SMS</label>
      </div>
      <div className="col-span-2 text-right lg:col-span-1">{changed ? <button type="button" onClick={save} className={blueBtn}>Save</button> : saved ? <span className="text-[13px] font-extrabold text-reading">Saved</span> : <span className="text-[13px] text-mist">No number</span>}</div>
      {(state || long) && <p className={`col-span-2 text-[13px] font-bold lg:col-span-full ${state && state !== 'Saving…' ? 'text-urgent' : 'text-mist'}`}>{state || 'Long names: fewer texts fit. Use a shorter form.'}</p>}
    </li>
  )
}

function Parents({ ready, students, groups, setGroups, phones, setPhones }) {
  const [group, setGroup] = useState('all')
  const [q, setQ] = useState('')
  const [missing, setMissing] = useState(false)
  const active = groups.find((g) => g.id === group)
  const shown = students.filter((s) => (group === 'all' || s.groupIds.includes(group)) && (!missing || !phones[s.id]) && `${s.full_name || ''} ${s.username || ''}`.toLowerCase().includes(q.trim().toLowerCase()))
  const toggleGroup = async () => {
    const on = active.parent_sms_enabled === false
    const { error } = await supabase.from('groups').update({ parent_sms_enabled: on }).eq('id', active.id)
    if (!error) setGroups((gs) => gs.map((g) => (g.id === active.id ? { ...g, parent_sms_enabled: on } : g)))
  }
  return (
    <section className={`${cardCls} p-5 sm:p-6`}>
      <div className="flex flex-wrap items-center gap-2">
        <select value={group} onChange={(e) => setGroup(e.target.value)} aria-label="Group" className={`${inputCls} sm:w-44`}>
          <option value="all">All groups</option>
          {groups.map((g) => <option key={g.id} value={g.id}>{groupDisplayName(g.name)}{g.parent_sms_enabled === false ? ' (SMS off)' : ''}</option>)}
        </select>
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search a student" aria-label="Search a student" className={`${inputCls} sm:w-64`} />
        <label className="flex items-center gap-2 px-1 text-[14px] font-semibold text-paper-dim"><input type="checkbox" checked={missing} onChange={(e) => setMissing(e.target.checked)} className="h-4 w-4 accent-brass" />Without a number</label>
        {active && <button type="button" onClick={toggleGroup} className={`${quietBtn} sm:ml-auto`}>{active.parent_sms_enabled === false ? 'Turn automatic SMS on' : 'Turn automatic SMS off'} for {groupDisplayName(active.name)}</button>}
      </div>
      <p className="mt-3 text-[13px] text-paper-dim">{ready ? 'Type the number and how you address the parent, then press Enter. Without “Parent agreed” no automatic SMS goes out.' : 'Type the number and how you address the parent, then press Enter. Language and “Parent agreed” appear here after the database step.'} Only teachers see these numbers.</p>
      {shown.length ? <ul className="mt-2">{shown.map((s) => <ParentRow key={s.id} student={s} saved={phones[s.id]} ready={ready} onSaved={(id, row) => setPhones((p) => { const n = { ...p }; if (row) n[id] = row; else delete n[id]; return n })} />)}</ul> : <p className="mt-4 text-sm font-semibold text-mist">No students match.</p>}
    </section>
  )
}

const KIND = { auto: 'Homework', manual: 'Homework', test: 'Test', thanks: 'Thank you', custom: 'Your message', report: 'Monthly report', lesson: 'Before lesson', dry_run: 'Trial' }
function History({ log, students }) {
  const nameOf = Object.fromEntries(students.map((s) => [s.id, s.full_name || s.username]))
  if (!log.length) return <p className={`${cardCls} p-6 text-center text-[15px] font-semibold text-paper-dim`}>No SMS yet.</p>
  return (
    <ul className={`${cardCls} px-5 sm:px-6`}>
      {log.map((r) => {
        const st = r.kind === 'dry_run' ? ['Not sent', 'bg-panel-2 text-mist'] : r.status === 'sent' ? ['Accepted', 'bg-reading-tint text-reading'] : r.status === 'failed' ? ['Failed', 'bg-urgent-tint text-urgent'] : ['No answer', 'bg-vocab-tint text-vocab']
        return (
          <li key={r.id} className="border-t border-line py-4 first:border-0">
            <p className="flex flex-wrap items-center gap-2 text-[13px] text-mist">
              <span className="text-[15px] font-extrabold text-paper">{r.student_id ? nameOf[r.student_id] || 'Student' : 'You'}</span>
              <span>{KIND[r.kind] || r.kind}</span><span className="tabular-nums">{prettyPhone(r.phone)}</span>
              <span>{new Date(r.created_at).toLocaleString('en-GB', { timeZone: 'Asia/Tashkent', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</span>
              <span className={`ml-auto rounded-xl px-2.5 py-1 text-[12px] font-extrabold ${st[1]}`}>{st[0]}</span>
            </p>
            <p className="mt-1.5 text-[14px] leading-relaxed text-paper-dim">{r.message}</p>
            {r.error && <p className="mt-1 text-[13px] font-bold text-urgent">{r.error}</p>}
          </li>
        )
      })}
    </ul>
  )
}

export default function ParentSms() {
  const [tab, setTab] = useState('lessons')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [old, setOld] = useState({}) // parent_sms_settings: texts for Send now
  const [settings, setSettings] = useState(null) // parent_msg_settings, null before migration_230
  const [groups, setGroups] = useState([])
  const [students, setStudents] = useState([])
  const [phones, setPhones] = useState({})
  const [log, setLog] = useState([])
  const [testText, setTestText] = useState(ESKIZ_TEST_TEXTS[0])
  const [testPhone, setTestPhone] = useState('')
  const [draft, setDraft] = useState('')
  const ready = Boolean(settings)

  const loadLog = async () => {
    const { data } = await supabase.from('parent_sms_log').select('*').order('created_at', { ascending: false }).limit(100)
    setLog(data || [])
  }
  useEffect(() => {
    ;(async () => {
      const [s, m, g, mem, p] = await Promise.all([
        supabase.from('parent_sms_settings').select('*').eq('id', 1).maybeSingle(),
        supabase.from('parent_msg_settings').select('*').eq('id', 1).maybeSingle(),
        supabase.from('groups').select('id, name, parent_sms_enabled').order('created_at'),
        supabase.from('group_members').select('group_id, student_id, profiles!inner(id, full_name, username, status, role)').eq('profiles.status', 'approved').limit(5000),
        supabase.from('parent_phones').select('*').limit(5000),
      ])
      const bad = s.error || g.error || mem.error || p.error
      if (bad) { setError(bad.message); setLoading(false); return }
      setOld(s.data || {})
      setSettings(m.error ? null : m.data || null)
      if (m.data?.test_phone) setTestPhone(prettyPhone(m.data.test_phone))
      setGroups(g.data || [])
      const names = Object.fromEntries((g.data || []).map((x) => [x.id, groupDisplayName(x.name)]))
      const by = {}
      for (const r of mem.data || []) {
        const pr = r.profiles
        if (!pr || (pr.role && pr.role !== 'student')) continue
        by[pr.id] ||= { ...pr, groupIds: [], groups: [] }
        by[pr.id].groupIds.push(r.group_id)
        by[pr.id].groups.push(names[r.group_id] || '')
      }
      setStudents(Object.values(by).sort((a, b) => (a.full_name || a.username || '').localeCompare(b.full_name || b.username || '')))
      setPhones(Object.fromEntries((p.data || []).map((x) => [x.student_id, x])))
      await loadLog()
      setLoading(false)
    })()
  }, [])

  const saveOld = async (patch) => {
    const { error: e } = await supabase.from('parent_sms_settings').update(patch).eq('id', 1)
    if (!e) setOld((o) => ({ ...o, ...patch }))
    return !e
  }

  if (loading) return <p className="text-sm font-semibold text-mist">Loading…</p>
  if (error) return <p className={`${cardCls} p-6 text-[15px] font-bold text-urgent`}>{error}</p>

  return (
    <div className="flex flex-col gap-5">
      <Segmented label="Parent SMS" value={tab} onChange={(t) => { setTab(t); if (t === 'history') loadLog() }} items={TABS} />
      {old.enabled && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[16px] bg-vocab-tint px-4 py-3">
          <p className="text-[14px] font-bold text-paper">The old automatic homework SMS is still on (9:00 every day).</p>
          <button type="button" onClick={() => saveOld({ enabled: false })} className={blueBtn}>Switch it off</button>
        </div>
      )}
      {tab === 'lessons' && (
        <>
          <Lessons ready={ready} settings={settings} setSettings={setSettings} students={students} phones={phones} goTo={setTab} testPhone={testPhone} />
          <TestCard text={testText} setText={setTestText} phone={testPhone} setPhone={setTestPhone} onSent={loadLog} />
        </>
      )}
      {tab === 'texts' && <Texts onTest={(t) => { setTestText(t); setTab('lessons') }} onUse={(t) => { setDraft(t); setTab('send') }} />}
      {tab === 'parents' && <Parents ready={ready} students={students} groups={groups} setGroups={setGroups} phones={phones} setPhones={setPhones} />}
      {tab === 'send' && (
        <SendNow key={draft} draft={draft} students={students} phones={phones} groups={groups} template={(old.template || '').trim()} thanksTemplate={old.thanks_template || ''} onSaveThanks={(t) => saveOld({ thanks_template: t })} onSaveTemplate={(t) => saveOld({ template: t })} onSent={loadLog} />
      )}
      {tab === 'history' && <History log={log} students={students} />}
    </div>
  )
}
