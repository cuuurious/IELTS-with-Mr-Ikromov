import { useEffect, useRef, useState } from 'react'
import WritingFeedback from '../homework/WritingFeedback'
import { isWritingUrl, portContext, writingContext } from '../../lib/writingAi'
import { MIN_WORDS, checkWriting, countWords, sourceId, starLabel, starsToday } from '../../lib/practiceAi'
import { supabase } from '../../lib/supabaseClient'

// Once the sample answer has been shown, only the essay handed in before it can be marked (Jasur, 30 Dec).
const seenKey = (url) => `mri-sample-seen:${sourceId(url)}`
const seenBefore = (url) => {
  try {
    return localStorage.getItem(seenKey(url))
  } catch {
    return null
  }
}

/*
 * AI marking of a Writing Task 1 / Task 2 page opened as practice (2026-12-29).
 * Gives the page's player its top-bar button, status line and feedback screen.
 * Homework is marked by its own route in HtmlTask and costs no stars.
 */
// 2027-01-01 (Jasur): an exam clock like the real test, Task 1 20 minutes, Task 2 40. It starts when the task is
// first opened and keeps running if the page is closed and opened again (3 hours later it starts afresh).
const clockKey = (url) => `mri-wclock:${sourceId(url)}`
function clockStart(url) {
  try {
    const old = Number(localStorage.getItem(clockKey(url)))
    if (old && Date.now() - old < 3 * 3600 * 1000) return old
    const now = Date.now()
    localStorage.setItem(clockKey(url), String(now))
    return now
  } catch {
    return Date.now()
  }
}
const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`

export default function useWritingCheck({ url, html, content = null, guard = null }) {
  const on = isWritingUrl(url)
  const limit = /task1|\/t1|Task ?1/i.test(url || '') ? 20 * 60 : 40 * 60
  const [started] = useState(() => (on ? clockStart(url) : 0))
  const [now, setNow] = useState(() => Date.now())
  const [pasteNote, setPasteNote] = useState(false)
  const [held, setHeld] = useState(false)
  const [stars, setStars] = useState(null)
  const [text, setText] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const [state, setState] = useState(null) // { ai } or { error }
  const [open, setOpen] = useState(false)
  // 'fresh': no sample seen yet. 'locked': the essay handed in now is the one that is marked.
  // 'seen': the sample was shown before (an earlier visit, or the task was already marked), so no band or star.
  const [lock, setLock] = useState(() => (on && seenBefore(url) ? 'seen' : 'fresh'))
  const lockRef = useRef(lock)
  lockRef.current = lock
  const busy = useRef(false)

  useEffect(() => {
    if (!on) return undefined
    let live = true
    starsToday().then((s) => live && setStars(s))
    // One AI check per Writing task: a task that was already marked is not marked again.
    supabase
      .from('practice_ai_checks')
      .select('id', { count: 'exact', head: true })
      .eq('source', sourceId(url))
      .in('status', ['done', 'processing'])
      .then(({ count }) => live && count > 0 && lockRef.current === 'fresh' && setLock('seen'))
    // migration_200: the server knows if the sample was shown on another device or before the browser was cleared.
    supabase.rpc('practice_sample_status', { p_source: sourceId(url) }).then(({ data }) => live && data?.seen && lockRef.current === 'fresh' && setLock('seen'), () => {})
    const clock = window.setInterval(() => setNow(Date.now()), 1000)
    const onMessage = (e) => hear.current(e.data)
    window.addEventListener('message', onMessage)
    return () => {
      live = false
      window.clearInterval(clock)
      window.removeEventListener('message', onMessage)
    }
  }, [on])

  // What the page says: from the old page's frame, or straight from the site's own screen.
  const hear = useRef((d) => {
      if (d?.type === 'mri-paste-blocked') {
        setPasteNote(true)
        window.setTimeout(() => setPasteNote(false), 6000)
        return
      }
      // After the first submit the text is frozen: changes made while reading the sample are not marked.
      if (lockRef.current !== 'fresh') {
        if (d?.type === 'ielts-essay-submitted') setSubmitted(true)
        return
      }
      if (d?.type === 'ielts-workshop-text' && Array.isArray(d.texts)) setText(String(d.texts[0]?.text || '').slice(0, 20000))
      if (d?.type === 'ielts-essay-submitted') {
        setSubmitted(true)
        if (typeof d.text === 'string') setText(d.text.slice(0, 20000))
        // migration_200: the server keeps a fingerprint of this essay; the AI check marks only this one.
        supabase.rpc('practice_sample_shown', { p_source: sourceId(url), p_text: String(d.text || '').slice(0, 20000) }).then(({ data }) => {
          if (data && data.first === false && data.same === false) setLock('seen')
        }, () => {})
        lockRef.current = 'locked'
        setLock('locked')
        try {
          localStorage.setItem(seenKey(url), new Date().toISOString())
        } catch {
          /* private mode: the lock still holds while this page is open */
        }
      }
  })

  if (!on) return { on: false, hear: hear.current }

  const words = countWords(text)
  const left = Math.max(0, limit - Math.floor((now - started) / 1000))
  const timeUp = lock === 'fresh' && !submitted && left <= 0
  if (timeUp) guard?.current?.lock()
  const marking = state?.ai?.status === 'processing'
  const run = async () => {
    if (busy.current) return
    busy.current = true
    const ctx = content ? await portContext(content) : writingContext(html, url)
    const essay = text
    setState({ text: essay, ai: { status: 'processing', task: ctx.task } })
    setOpen(true)
    const res = await checkWriting({ url, ctx, text: essay, process: guard?.current?.stats() || null })
    if (res.held) setHeld(true)
    setState(res.ai ? { text: essay, ai: res.ai } : { text: essay, error: res.error })
    if (res.left !== undefined) setStars((s) => (s ? { ...s, left: res.left } : s))
    busy.current = false
  }

  const status = open
    ? 'AI feedback on your writing'
    : pasteNote
      ? 'Pasting is turned off. Type your own answer, like in the real IELTS. Your teacher sees how each essay was written.'
      : timeUp
      ? 'Time is up. Press Submit in the page to hand in what you wrote.'
    : lock === 'seen'
      ? 'You have seen the sample answer for this task, so this one is practice only: no AI band or star. Pick a new task for a band.'
      : !stars
      ? `${words} words. Press Submit in the page when you finish.`
      : !submitted
        ? `${mmss(left)} left · ${words} words. Careful: after Submit you see the sample answer and your essay is locked. Only this essay gets an AI band and a star. ${starLabel(stars)}.`
        : stars.left > 0
          ? `Submitted. A check costs 1 star. ${starLabel(stars)}.`
          : 'Submitted. You have no stars left today.'

  const same = state?.ai?.status === 'done' && state.text === text
  const btn = 'focus-ring h-10 shrink-0 rounded-[12px] px-3.5 text-sm font-extrabold hover:brightness-105 disabled:opacity-50 sm:px-5'
  const action = open ? (
    <button type="button" onClick={() => setOpen(false)} className={`${btn} bg-saffron text-[#17213a]`}>Back to my writing</button>
  ) : same || marking ? (
    <button type="button" onClick={() => setOpen(true)} className={`${btn} bg-white/15 text-white`}>{marking ? 'Marking…' : `Feedback · ${Number(state.ai.overall_band).toFixed(1)}`}</button>
  ) : lock === 'seen' ? null : stars && submitted ? (
    <button type="button" onClick={run} disabled={stars.left < 1 || words < MIN_WORDS} title={words < MIN_WORDS ? `Write at least ${MIN_WORDS} words first` : 'Costs 1 star'} className={`${btn} bg-saffron text-[#17213a]`}>
      Check with AI<span className="hidden sm:inline"> · 1 star</span>
    </button>
  ) : null

  const cover = open ? (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-4 py-5 sm:py-8">
      {state?.error ? (
        <section className="rounded-[20px] bg-urgent-tint px-4 py-3 text-sm font-bold text-coral">{state.error}</section>
      ) : (
        <>
          {held && <section className="rounded-[20px] bg-panel-2 px-4 py-3 text-sm font-bold text-paper">Your teacher looks at this essay before its points count in the ranking.</section>}
          <WritingFeedback results={{ texts: [{ text: state?.text || '' }], ai: state?.ai }} practice />
        </>
      )}
    </div>
  ) : null

  return { on: true, hear: hear.current, badge: `${words}w`, status, action, cover, closeCover: () => setOpen(false) }
}
