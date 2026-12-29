import { useEffect, useRef, useState } from 'react'
import WritingFeedback from '../homework/WritingFeedback'
import { isWritingUrl, portContext, writingContext } from '../../lib/writingAi'
import { MIN_WORDS, checkWriting, countWords, starLabel, starsToday } from '../../lib/practiceAi'

/*
 * AI marking of a Writing Task 1 / Task 2 page opened as practice (2026-12-29).
 * Gives the page's player its top-bar button, status line and feedback screen.
 * Homework is marked by its own route in HtmlTask and costs no stars.
 */
export default function useWritingCheck({ url, html, content = null }) {
  const on = isWritingUrl(url)
  const [stars, setStars] = useState(null)
  const [text, setText] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const [state, setState] = useState(null) // { ai } or { error }
  const [open, setOpen] = useState(false)
  const busy = useRef(false)

  useEffect(() => {
    if (!on) return undefined
    let live = true
    starsToday().then((s) => live && setStars(s))
    const onMessage = (e) => hear.current(e.data)
    window.addEventListener('message', onMessage)
    return () => {
      live = false
      window.removeEventListener('message', onMessage)
    }
  }, [on])

  // What the page says: from the old page's frame, or straight from the site's own screen.
  const hear = useRef((d) => {
      if (d?.type === 'ielts-workshop-text' && Array.isArray(d.texts)) setText(String(d.texts[0]?.text || '').slice(0, 20000))
      if (d?.type === 'ielts-essay-submitted') {
        setSubmitted(true)
        if (typeof d.text === 'string') setText(d.text.slice(0, 20000))
      }
  })

  if (!on) return { on: false, hear: hear.current }

  const words = countWords(text)
  const marking = state?.ai?.status === 'processing'
  const run = async () => {
    if (busy.current) return
    busy.current = true
    const ctx = content ? await portContext(content) : writingContext(html, url)
    const essay = text
    setState({ text: essay, ai: { status: 'processing', task: ctx.task } })
    setOpen(true)
    const res = await checkWriting({ url, ctx, text: essay })
    setState(res.ai ? { text: essay, ai: res.ai } : { text: essay, error: res.error })
    if (res.left !== undefined) setStars((s) => (s ? { ...s, left: res.left } : s))
    busy.current = false
  }

  const status = open
    ? 'AI feedback on your writing'
    : !stars
      ? `${words} words. Press Submit in the page when you finish.`
      : !submitted
        ? `${words} words. Submit in the page, then check it with AI. ${starLabel(stars)}.`
        : stars.left > 0
          ? `Submitted. A check costs 1 star. ${starLabel(stars)}.`
          : 'Submitted. You have no stars left today.'

  const same = state?.ai?.status === 'done' && state.text === text
  const btn = 'focus-ring h-10 shrink-0 rounded-[12px] px-3.5 text-sm font-extrabold hover:brightness-105 disabled:opacity-50 sm:px-5'
  const action = open ? (
    <button type="button" onClick={() => setOpen(false)} className={`${btn} bg-saffron text-[#17213a]`}>Back to my writing</button>
  ) : same || marking ? (
    <button type="button" onClick={() => setOpen(true)} className={`${btn} bg-white/15 text-white`}>{marking ? 'Marking…' : `Feedback · ${Number(state.ai.overall_band).toFixed(1)}`}</button>
  ) : stars && submitted ? (
    <button type="button" onClick={run} disabled={stars.left < 1 || words < MIN_WORDS} title={words < MIN_WORDS ? `Write at least ${MIN_WORDS} words first` : 'Costs 1 star'} className={`${btn} bg-saffron text-[#17213a]`}>
      Check with AI<span className="hidden sm:inline"> · 1 star</span>
    </button>
  ) : null

  const cover = open ? (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-4 py-5 sm:py-8">
      {state?.error ? (
        <section className="rounded-[20px] bg-urgent-tint px-4 py-3 text-sm font-bold text-coral">{state.error}</section>
      ) : (
        <WritingFeedback results={{ texts: [{ text: state?.text || '' }], ai: state?.ai }} practice />
      )}
    </div>
  ) : null

  return { on: true, hear: hear.current, badge: `${words}w`, status, action, cover, closeCover: () => setOpen(false) }
}
