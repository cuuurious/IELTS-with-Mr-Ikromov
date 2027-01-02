import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { supabase } from '../../lib/supabaseClient'
import { bannerText, dayMonth, isBanner, longDay, monthName } from '../../lib/payments'

/*
 * What a student sees about the monthly payment (migration_260, 2 Jan 2027).
 * If the check fails for any reason the student sees nothing: a bad connection
 * or a missing migration must never lock anybody out.
 */

const read = (k) => { try { return window.sessionStorage.getItem(k) } catch { return null } }
const write = (k, v) => { try { window.sessionStorage.setItem(k, v) } catch { /* private mode */ } }
const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Tashkent' })

// eslint-disable-next-line react-refresh/only-export-components
export function usePayment(studentId) {
  const [status, setStatus] = useState(null)
  const checkedAt = useRef(0)

  const load = useCallback(async () => {
    checkedAt.current = Date.now()
    const { data, error } = await supabase.rpc('pay_my_status')
    if (!error && data) setStatus(data)
  }, [])

  useEffect(() => {
    if (!studentId) return undefined
    load()
    // A tab left open for hours asks again when the student comes back to it.
    const back = () => {
      if (document.visibilityState === 'visible' && Date.now() - checkedAt.current > 3600000) load()
    }
    document.addEventListener('visibilitychange', back)
    return () => document.removeEventListener('visibilitychange', back)
  }, [studentId, load])

  return { status, setStatus }
}

function CardIcon({ className }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="5.5" width="18" height="13" rx="2.5" /><path d="M3 10h18M7 15h3" />
    </svg>
  )
}

export function PaymentBanner({ status, studentId }) {
  const key = `ielts:${studentId}:payBanner`
  const [closed, setClosed] = useState(() => read(key) === today())
  if (!status) return null
  const [before, bold, after] = isBanner(status) ? bannerText(status) : []
  return (
    <>
      {status.welcome && (
        <section className="rounded-[20px] border border-reading/40 bg-reading-tint px-5 py-4">
          <h2 className="text-[15px] font-extrabold text-reading">Welcome to the group</h2>
          <p className="mt-1 text-[15px] leading-6 text-paper">Dear student, we are delighted to have you with us. Your first three lessons are our welcome to you, and we look forward to learning together.</p>
        </section>
      )}
      {bold && !closed && (
        <section aria-label="Payment reminder" className="flex items-start gap-3 rounded-[20px] border border-saffron/50 bg-vocab-tint py-4 pl-5 pr-3">
          <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-saffron text-onsaffron"><CardIcon className="h-5 w-5" /></span>
          <div className="min-w-0 flex-1">
            <h2 className="text-[15px] font-extrabold text-vocab">Payment reminder</h2>
            <p className="mt-1 text-[15px] leading-6 text-paper">{before}<strong>{bold}</strong>{after}</p>
          </div>
          <button type="button" aria-label="Close the reminder for today" onClick={() => { write(key, today()); setClosed(true) }} className="focus-ring flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-paper-dim hover:text-paper">
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
          </button>
        </section>
      )}
    </>
  )
}

const main = 'focus-ring min-h-12 w-full rounded-[14px] bg-saffron px-5 text-[15px] font-extrabold text-onsaffron hover:brightness-105 disabled:opacity-60'
const quiet = 'focus-ring min-h-12 w-full rounded-[14px] border border-line px-5 text-[15px] font-extrabold text-paper hover:border-brass disabled:opacity-60'

function Letter({ title, children }) {
  return (
    <>
      <div className="registan-band px-6 py-4 text-[14px] font-extrabold text-white">IELTS with Mr Ikromov</div>
      <div className="px-6 pt-6">
        <h2 id="pay-title" className="font-brand text-[20px] font-semibold leading-7 text-paper">{title}</h2>
        <div className="mt-3 flex flex-col gap-3 text-[15px] leading-6 text-paper">
          <p>Dear student,</p>
          {children}
          <p className="text-paper-dim">With warm regards,<br />IELTS with Mr Ikromov</p>
        </div>
      </div>
    </>
  )
}

export function PaymentGate({ status, setStatus, studentId, onSignOut }) {
  const key = `ielts:${studentId}:payPopup`
  const [seen, setSeen] = useState(() => read(key) === today())
  const [answer, setAnswer] = useState(null) // null | 'found' | 'missing'
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const box = useRef(null)

  const paused = status?.mode === 'paused'
  const open = Boolean(answer) || paused || (status?.mode === 'popup' && !seen)

  // Keep the page behind still, and keep the keyboard inside the box.
  useEffect(() => {
    if (!open) return undefined
    const before = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    box.current?.focus()
    const keys = (e) => {
      if (e.key !== 'Tab' || !box.current) return
      const items = [...box.current.querySelectorAll('button:not([disabled])')]
      if (!items.length) return
      const first = items[0]
      const last = items[items.length - 1]
      if (!box.current.contains(document.activeElement) || (e.shiftKey && (document.activeElement === first || document.activeElement === box.current))) { e.preventDefault(); last.focus() }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus() }
    }
    document.addEventListener('keydown', keys)
    return () => { document.body.style.overflow = before; document.removeEventListener('keydown', keys) }
  }, [open, answer])

  if (!open) return null

  const close = () => { write(key, today()); setSeen(true); setAnswer(null) }
  const check = async () => {
    setBusy(true)
    setFailed(false)
    const { data, error } = await supabase.rpc('pay_recheck')
    setBusy(false)
    if (error || !data) return setFailed(true)
    setStatus(data)
    setAnswer(['popup', 'paused'].includes(data.mode) ? 'missing' : 'found')
  }

  const month = status?.month ? monthName(status.month) : ''
  let body
  if (answer === 'found') {
    body = (
      <>
        <Letter title="Thank you, and welcome back">
          <p>Your payment has been recorded and your access is fully restored.</p>
          <p>We are happy to continue working with you.</p>
        </Letter>
        <div className="p-6"><button type="button" className={main} onClick={close}>Continue to the website</button></div>
      </>
    )
  } else if (answer === 'missing') {
    body = (
      <>
        <Letter title="We cannot see your payment yet">
          <p>Payments are recorded by the cashier on the same day. If you have already paid, kindly show your receipt at the centre, and we will record it promptly.</p>
          <p>Thank you for your patience.</p>
        </Letter>
        <div className="flex flex-col gap-3 p-6">
          <button type="button" className={main} disabled={busy} onClick={check}>{busy ? 'Checking…' : 'Check again'}</button>
          {paused
            ? <button type="button" className={quiet} onClick={onSignOut}>Log out</button>
            : <button type="button" className={quiet} onClick={close}>Continue to the website</button>}
        </div>
      </>
    )
  } else if (paused) {
    body = (
      <>
        <Letter title="Payment is needed to continue">
          <p>We have truly enjoyed working with you and would be glad to keep doing so.</p>
          <p>Your {month} payment has not yet been recorded, so the website is paused for now. Kindly visit the centre cashier, and your access will reopen as soon as the payment is marked.</p>
        </Letter>
        <div className="flex flex-col gap-3 p-6">
          <button type="button" className={main} disabled={busy} onClick={check}>{busy ? 'Checking…' : 'I have already paid'}</button>
          <button type="button" className={quiet} onClick={onSignOut}>Log out</button>
        </div>
      </>
    )
  } else {
    body = (
      <>
        <Letter title="We hope to continue together">
          <p>It has been a pleasure to work with you, and we would be glad to keep doing so.</p>
          <p>
            Your {month} payment, due on {dayMonth(status.due)}, has not yet been recorded. We kindly ask you to visit the centre cashier at your earliest convenience.
            {status.pause && <> Your access stays open until your lesson on <strong>{longDay(status.pause)}</strong>.</>}
          </p>
        </Letter>
        <div className="flex flex-col gap-3 p-6">
          <button type="button" className={main} onClick={close}>Continue to the website</button>
          <button type="button" className={quiet} disabled={busy} onClick={check}>{busy ? 'Checking…' : 'I have already paid'}</button>
        </div>
      </>
    )
  }

  return createPortal(
    <div className={`fixed inset-0 z-[99990] overflow-y-auto ${paused ? 'bg-ink' : 'bg-black/60'}`}>
      <div className="flex min-h-full items-center justify-center p-4">
        <div ref={box} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="pay-title" className="w-full max-w-[440px] overflow-hidden rounded-[20px] border border-line bg-panel shadow-2xl outline-none">
          {body}
          {failed && <p role="alert" className="px-6 pb-6 text-[14px] font-bold text-urgent">We could not check just now. Please look at your internet connection and try again.</p>}
        </div>
      </div>
    </div>,
    document.body,
  )
}
