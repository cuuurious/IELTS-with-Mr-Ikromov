import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase } from '../lib/supabaseClient'
import NativePage from '../components/practice/NativePage'
import { nativeContent, toServerAnswers } from '../lib/nativePages'
import AuthShell, { AuthField, AuthNotice, authInputClass, authPrimaryButtonClass } from '../components/AuthShell'

/*
 * ENTRY TEST (2026-11-11) — /entry, no account.
 *
 * 1. Details: the 4-digit code Mr Ikromov gives out (a link can carry it:
 *    /entry?code=1234), name, phone, target band, exam date, how they
 *    heard about the center.
 * 2. Listening Part 2 (10 questions, the recording plays once).
 * 3. Reading Passage 1 of a full test (13 questions, 20 minutes; the
 *    other two passages and the workshops are hidden).
 * 4. Result: estimated band and level. The teacher gets a Telegram
 *    message and sees everything in the "Entry tests" tab.
 *
 * Tests come from pools of 10 (migration_124 picks the least used), so
 * people sitting next to each other get different ones. Progress is kept
 * in this browser, so a reload continues where the person was.
 *
 * 2026-12-29: both parts are screens of the site. The page has no answers; the server marks them
 * (entry_submit, migration 192).
 */

const STORE = 'ielts-entry-test'
const READING_SECONDS = 20 * 60

const HEARD = ['Instagram', 'Telegram', 'A friend or family', 'A current student', 'Google', 'Other']
const TARGETS = ['5.0', '5.5', '6.0', '6.5', '7.0', '7.5', '8.0', '8.5', '9.0']

const loadState = () => {
  try {
    return JSON.parse(localStorage.getItem(STORE) || 'null')
  } catch {
    return null
  }
}
const saveState = (s) => {
  try {
    if (s) localStorage.setItem(STORE, JSON.stringify(s))
    else localStorage.removeItem(STORE)
  } catch {
    /* private mode: the test still works, it just can't survive a reload */
  }
}

/** Only Passage 1 of a full Reading test, without its Workshop and its own clock. */
function firstPassage(c) {
  const only = (html) => {
    const box = new DOMParser().parseFromString(html, 'text/html').body
    box.querySelectorAll('.nr-part').forEach((el) => el.dataset.part !== '0' && el.remove())
    return box.innerHTML
  }
  const [first] = c.parts
  return {
    kind: 'reading',
    title: first.title,
    info: `Questions ${first.from}–${first.to}`,
    parts: [first],
    passage: only(c.passage),
    questions: only(c.questions),
    multiMax: c.multiMax,
    qs: Object.fromEntries(Object.entries(c.qs).filter(([q]) => Number(q) >= first.from && Number(q) <= first.to)),
  }
}

const friendlyError = (message = '') => {
  if (/wrong_code/.test(message)) return 'That code is not right. Ask Mr Ikromov for today’s code.'
  if (/name_needed/.test(message)) return 'Please write your full name.'
  if (/phone_needed/.test(message)) return 'Please write a phone number we can call.'
  if (/too_many/.test(message)) return 'Too many people are starting right now. Please wait a minute and try again.'
  if (/fetch|network|load failed/i.test(message)) return 'The connection dropped. Check your internet and try again.'
  return 'Something went wrong. Please try again.'
}

function bandText(b) {
  return b == null ? '—' : Number(b).toFixed(1)
}

/* ---------------- one test section, full screen ---------------- */

const readAnswers = (key) => {
  try {
    return JSON.parse(localStorage.getItem(key) || '{}') || {}
  } catch {
    return {}
  }
}

function SectionFrame({ state, section, onDone }) {
  const autosaveKey = `${STORE}:${state.id}:${section}:answers`
  const [content, setContent] = useState(null)
  const [answers, setAnswers] = useState(() => readAnswers(autosaveKey))
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [now, setNow] = useState(Date.now())
  const doneRef = useRef(false)
  const url = section === 'listening' ? state.listening_url : state.reading_url
  const endsAt = state.readingEndsAt || 0

  useEffect(() => {
    let cancelled = false
    setContent(null)
    setError('')
    nativeContent(url).then((c) => {
      if (cancelled) return
      if (c) setContent(section === 'reading' ? firstPassage(c) : c)
      else setError('The test could not load. Check your internet and open this page again.')
    })
    return () => {
      cancelled = true
    }
  }, [url, section])

  const change = (next) => {
    setAnswers(next)
    try {
      localStorage.setItem(autosaveKey, JSON.stringify(next))
    } catch {
      /* ignore */
    }
  }

  const save = useCallback(async () => {
    if (doneRef.current || !content) return
    doneRef.current = true
    setSaving(true)
    setError('')
    for (let attempt = 0; attempt < 6; attempt += 1) {
      const { data, error: rpcError } = await supabase.rpc('entry_submit', {
        p_id: state.id,
        p_secret: state.secret,
        p_section: section,
        p_answers: toServerAnswers(content, answers),
      })
      if (!rpcError) {
        onDone(data || {})
        return
      }
      if (/not_found|bad_result|no_key/.test(rpcError.message || '')) break
      await new Promise((r) => setTimeout(r, 2000 * (attempt + 1)))
    }
    doneRef.current = false
    setSaving(false)
    setError('Your answers could not be saved — the connection dropped. Check your internet and press Submit again.')
  }, [section, state.id, state.secret, onDone, content, answers])

  // Reading: 20 minutes, then the answers are handed in by themselves.
  useEffect(() => {
    if (section !== 'reading') return undefined
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [section])
  const left = section === 'reading' ? Math.max(0, Math.round((endsAt - now) / 1000)) : null
  const timeUp = useRef(false)
  useEffect(() => {
    if (section === 'reading' && left === 0 && content && !timeUp.current) {
      timeUp.current = true
      save()
    }
  }, [section, left, content, save])

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-ink">
      <div className="flex shrink-0 items-center gap-3 border-b border-line bg-panel px-4 py-2.5">
        <img src="/mrikromov.jpg" alt="" className="h-8 w-8 rounded-full object-cover" />
        <div className="min-w-0 flex-1">
          <p className="truncate font-brand text-[14px] font-semibold text-paper">
            {section === 'listening' ? 'Part 1 of 2 · Listening' : 'Part 2 of 2 · Reading'}
          </p>
          <p className="truncate text-[12px] font-semibold text-mist">
            {section === 'listening'
              ? 'Press play once — the recording is not repeated. Press Submit when it ends.'
              : 'Read the passage and answer questions 1–13.'}
          </p>
        </div>
        {left != null && (
          <span className={`rounded-[12px] px-3 py-1.5 font-brand text-[15px] font-semibold tabular-nums ${left <= 120 ? 'bg-urgent-tint text-urgent' : 'bg-panel-2 text-paper'}`}>
            {String(Math.floor(left / 60)).padStart(2, '0')}:{String(left % 60).padStart(2, '0')}
          </span>
        )}
        <button type="button" onClick={save} disabled={!content || saving} className="focus-ring h-10 rounded-[14px] bg-saffron px-4 text-[14px] font-extrabold text-[#17213a] disabled:opacity-50">
          {saving ? 'Saving…' : 'Submit'}
        </button>
      </div>
      {error && (
        <div className="shrink-0 px-4 py-2">
          <AuthNotice>{error}</AuthNotice>
        </div>
      )}
      {content ? (
        <div className="min-h-0 w-full flex-1 bg-white">
          <NativePage content={content} answers={answers} onChange={change} locked={saving || left === 0} />
        </div>
      ) : (
        !error && <p className="py-16 text-center text-sm font-semibold text-mist">Loading the test…</p>
      )}
    </div>
  )
}

/* ---------------- the page ---------------- */

export default function EntryTest() {
  const [state, setState] = useState(() => loadState())
  const [form, setForm] = useState(() => {
    const code = new URLSearchParams(window.location.search).get('code') || ''
    return { code: code.replace(/\D/g, '').slice(0, 4), name: '', phone: '+998 ', target: '', examDate: '', heard: '' }
  })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const update = (s) => {
    setState(s)
    saveState(s)
  }

  const start = async (event) => {
    event.preventDefault()
    setBusy(true)
    setError('')
    const { data, error: rpcError } = await supabase.rpc('entry_start', {
      p_code: form.code.trim(),
      p_name: form.name,
      p_phone: form.phone,
      p_target: form.target ? Number(form.target) : null,
      p_exam_date: form.examDate || null,
      p_heard: form.heard || null,
      p_user_agent: navigator.userAgent,
    })
    setBusy(false)
    if (rpcError) {
      setError(friendlyError(rpcError.message))
      return
    }
    update({ ...data, name: form.name.trim(), stage: 'intro' })
  }

  const field = (key) => ({ value: form[key], onChange: (e) => setForm((f) => ({ ...f, [key]: e.target.value })) })
  const firstName = (state?.name || '').split(/\s+/)[0]

  if (state?.stage === 'listening') {
    return <SectionFrame state={state} section="listening" onDone={() => update({ ...state, stage: 'between' })} />
  }
  if (state?.stage === 'reading') {
    return <SectionFrame state={state} section="reading" onDone={(res) => update({ ...state, stage: 'result', result: res })} />
  }

  const shell = (cardTitle, cardSubtitle, children, footer) => (
    <AuthShell
      title="Entry test — find your level."
      subtitle="About 35 minutes: one listening section and one reading passage. No account needed."
      cardTitle={cardTitle}
      cardSubtitle={cardSubtitle}
      footer={footer}
    >
      {children}
    </AuthShell>
  )

  if (state?.stage === 'intro') {
    return shell(
      `Hi ${firstName}!`,
      'Two parts, like the real IELTS exam.',
      <div className="flex flex-col gap-4">
        <ol className="flex flex-col gap-3">
          <li className="rounded-[14px] bg-panel-2 px-4 py-3">
            <p className="text-[15px] font-extrabold text-paper">1 · Listening — about 10 minutes</p>
            <p className="text-[13px] font-semibold leading-snug text-mist">Use headphones if you can. The recording plays once; answer while you listen, then press Submit.</p>
          </li>
          <li className="rounded-[14px] bg-panel-2 px-4 py-3">
            <p className="text-[15px] font-extrabold text-paper">2 · Reading — 20 minutes</p>
            <p className="text-[13px] font-semibold leading-snug text-mist">One passage with 13 questions. When the time is up, your answers are handed in by themselves.</p>
          </li>
        </ol>
        <p className="text-[13px] font-semibold text-mist">Don’t close this page. If it reloads, you continue where you were.</p>
        <button type="button" className={authPrimaryButtonClass} onClick={() => update({ ...state, stage: 'listening' })}>
          Start Listening
        </button>
      </div>
    )
  }

  if (state?.stage === 'between') {
    return shell(
      'Listening done',
      'Next: Reading, 20 minutes.',
      <div className="flex flex-col gap-4">
        <p className="text-[14px] font-semibold leading-relaxed text-paper">Take a breath. The timer starts when you press the button.</p>
        <button
          type="button"
          className={authPrimaryButtonClass}
          onClick={() => update({ ...state, stage: 'reading', readingEndsAt: Date.now() + READING_SECONDS * 1000 })}
        >
          Start Reading
        </button>
      </div>
    )
  }

  if (state?.stage === 'result') {
    const r = state.result || {}
    return shell(
      `Well done, ${firstName}!`,
      'Your entry test result',
      <div className="flex flex-col gap-4">
        <div className="rounded-[20px] bg-panel-2 px-5 py-5 text-center">
          <p className="text-[13px] font-extrabold uppercase tracking-wide text-mist">Estimated band</p>
          <p className="font-brand text-[48px] font-semibold leading-tight text-brass">{bandText(r.band)}</p>
          <p className="text-[16px] font-extrabold text-paper">{r.level || ''}</p>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-[14px] bg-panel-2 px-4 py-3 text-center">
            <p className="text-[12px] font-extrabold uppercase tracking-wide text-listening">Listening</p>
            <p className="font-brand text-[22px] font-semibold text-paper">{bandText(r.listening_band)}</p>
          </div>
          <div className="rounded-[14px] bg-panel-2 px-4 py-3 text-center">
            <p className="text-[12px] font-extrabold uppercase tracking-wide text-reading">Reading</p>
            <p className="font-brand text-[22px] font-semibold text-paper">{bandText(r.reading_band)}</p>
          </div>
        </div>
        <p className="text-[13px] font-semibold leading-relaxed text-mist">
          This is an estimate from two short sections. Mr Ikromov will contact you soon about the right group for you.
        </p>
        <a href="https://t.me/TeamMrIkromov" target="_blank" rel="noopener noreferrer" className={authPrimaryButtonClass}>
          Message Mr Ikromov in Telegram
        </a>
      </div>,
      <button type="button" onClick={() => update(null)} className="focus-ring rounded font-semibold text-paper hover:underline">
        Another person wants to take the test
      </button>
    )
  }

  return shell(
    'Start the entry test',
    'Fill in your details. Mr Ikromov will contact you with your result.',
    <form onSubmit={start} className="flex flex-col gap-4">
      {error && <AuthNotice>{error}</AuthNotice>}
      <AuthField label="Test code" hint="The 4-digit code from Mr Ikromov.">
        <input {...field('code')} inputMode="numeric" maxLength={4} required autoComplete="off" className={`${authInputClass} tracking-[0.4em]`} placeholder="0000" />
      </AuthField>
      <AuthField label="Full name">
        <input {...field('name')} required minLength={2} maxLength={80} autoComplete="name" className={authInputClass} placeholder="First and last name" />
      </AuthField>
      <AuthField label="Phone number">
        <input {...field('phone')} required type="tel" autoComplete="tel" className={authInputClass} placeholder="+998 90 123 45 67" />
      </AuthField>
      <div className="grid grid-cols-2 gap-3">
        <AuthField label="Target band">
          <select {...field('target')} className={authInputClass}>
            <option value="">Not sure</option>
            {TARGETS.map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>
        </AuthField>
        <AuthField label="Exam date (if booked)">
          <input {...field('examDate')} type="date" className={authInputClass} />
        </AuthField>
      </div>
      <AuthField label="How did you hear about us?">
        <select {...field('heard')} className={authInputClass}>
          <option value="">Choose…</option>
          {HEARD.map((h) => (
            <option key={h} value={h}>{h}</option>
          ))}
        </select>
      </AuthField>
      <button type="submit" disabled={busy} className={authPrimaryButtonClass}>
        {busy ? 'Starting…' : 'Continue'}
      </button>
    </form>
  )
}
