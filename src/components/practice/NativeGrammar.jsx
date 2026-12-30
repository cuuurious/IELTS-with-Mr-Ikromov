import { useEffect, useRef, useState } from 'react'
import { GRAMMAR_CSS } from './grammarCss'
import { mountGrammar } from './grammarEngine'
import { grammarMarker, grammarReview, knownExplanations } from '../../lib/lessonMarks'

/*
 * The site's own Grammar lesson screen (2026-12-29): the lesson text, its exercises, stars and points, with the
 * lesson's own look. Every answer is marked at once by the server (lessonMarks.js); the page holds no answers; the first answers go to the server, which works out
 * the homework score. The saved work is { log: [[key, answer, right]], page, text }.
 */
export default function NativeGrammar({ content, answers, onChange, review = null, locked = false }) {
  const host = useRef(null)
  const ans = useRef(answers || {})
  ans.current = answers || {}
  const change = useRef(onChange)
  change.current = onChange
  const still = useRef(false) // handed in: the lesson can be read and played with, but nothing is saved
  still.current = locked || !!review
  const handedIn = !!review
  const [ready, setReady] = useState(null) // { of: content, known } once the saved answers have their explanations

  useEffect(() => {
    let on = true
    knownExplanations(content.url, ans.current.log).then((known) => on && setReady({ of: content, known }))
    return () => {
      on = false
    }
  }, [content])

  useEffect(() => {
    if (ready?.of !== content) return undefined
    const el = host.current
    const root = el.shadowRoot || el.attachShadow({ mode: 'open' })
    root.innerHTML = `<style>${GRAMMAR_CSS}</style>${content.body}`
    const save = (patch) => {
      if (still.current) return
      ans.current = { ...ans.current, ...patch }
      change.current?.(ans.current)
    }
    const saved = ans.current
    const lesson = mountGrammar(root, el, {
      ex: structuredClone(content.items),
      dice: content.dice,
      log: saved.log,
      page: saved.page,
      text: saved.text,
      known: ready.known,
      onAsk: grammarMarker(content.url),
      onReview: (keys) => grammarReview(content.url, keys),
      onLog: (log) => save({ log }),
      onPage: (page) => save({ page }),
      onText: (text) => save({ text: text.slice(0, 20000) }),
    })
    return () => lesson.destroy()
  }, [content, ready, handedIn])

  return <div ref={host} className="h-full" />
}
