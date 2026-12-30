import { useEffect, useRef, useState } from 'react'
import { vocabAnswers } from '../../lib/lessonMarks'
import { BASE_CSS, portEnv, siteIsDark } from './portEnv'
import { mountVocab } from './vocabEngine'

/*
 * The site's own Vocabulary unit (2026-12-29): word cards, matching games, exercises and the unit's test, with the
 * unit's own look. Answers are marked when the student presses Check, as before; the first answer to each question goes
 * to the server, which works out the homework score. The saved work is { log: [[key, answer, right]], done: [exercise],
 * ex, wm, ws, test, card, page }, so a student comes back to the same place with the same answers.
 */
const PHONE = `.step .no{color:inherit}.steps .row{flex-wrap:wrap}.tf{flex-wrap:wrap}.qb{min-width:0}
@media (max-width:560px){.qs select,.qs input[type=text],.form input[type=text]{max-width:100%}.form input[type=text],table input[type=text]{min-width:min(90px,100%)!important;width:130px}.form{overflow-x:auto}.form table{font-size:14px}table.t{font-size:14px}table.t td,table.t th{overflow-wrap:anywhere}}
main img{max-width:100%;height:auto}`

export default function NativeVocab({ content, answers, onChange, review = null, locked = false }) {
  const host = useRef(null)
  const ans = useRef(answers || {})
  ans.current = answers || {}
  const change = useRef(onChange)
  change.current = onChange
  const still = useRef(false) // handed in: the unit can be read and played with, but nothing is saved
  still.current = locked || !!review
  const handedIn = !!review
  const [ready, setReady] = useState(null) // { of: content, known } once the answers of the checked exercises are here

  useEffect(() => {
    let on = true
    const want = {}
    for (const [id, e] of Object.entries(ans.current.ex || {})) if (e?.c) want[id] = 'all'
    if (ans.current.test?.sub) for (const e of content.items.test.ex) want[e.id] = 'all'
    const asked = Object.keys(want).length ? vocabAnswers(content.url, want).catch(() => ({})) : Promise.resolve({})
    asked.then((known) => on && setReady({ of: content, known }))
    return () => {
      on = false
    }
  }, [content])

  useEffect(() => {
    if (ready?.of !== content) return undefined
    const el = host.current
    const root = el.shadowRoot || el.attachShadow({ mode: 'open' })
    root.innerHTML = `<style>${BASE_CSS}${content.css}\n${PHONE}</style><div class="pg-html"><div class="pg-body">${content.body}</div></div>`
    const html = root.querySelector('.pg-html')
    const fit = () => el.style.setProperty('--page-h', `${el.clientHeight}px`)
    fit()
    const sizes = new ResizeObserver(fit)
    sizes.observe(el)
    const memory = {}
    const page = portEnv({
      root,
      html,
      body: root.querySelector('.pg-body'),
      storage: { // the unit keeps only its light or dark look here
        get: (k) => memory[k] ?? localStorage.getItem(k),
        set: (k, v) => {
          memory[k] = v
          try {
            localStorage.setItem(k, v)
          } catch {
            /* storage full or blocked */
          }
        },
        remove: (k) => delete memory[k],
      },
      dark: siteIsDark,
      post: () => {},
    })
    page.env.document.title = content.title
    const save = (patch) => {
      if (still.current) return
      ans.current = { ...ans.current, ...patch }
      change.current?.(ans.current)
    }
    const stop = mountVocab(page.env, {
      unit: structuredClone(content.items),
      known: ready.known,
      words: content.words,
      sent: content.sent,
      scripts: content.scripts,
      audio: content.audio,
      saved: structuredClone(ans.current),
      on: {
        ask: (want) => vocabAnswers(content.url, want),
        answer: (key, value, right) => {
          const log = ans.current.log || []
          if (!log.some((x) => x[0] === key)) save({ log: [...log, [key, value.slice(0, 200), right]] })
        },
        done: (done) => save({ done }),
        keep: save,
      },
    })
    return () => {
      stop()
      page.stop()
      sizes.disconnect()
      root.innerHTML = ''
    }
  }, [content, ready, handedIn])

  return <div ref={host} className="h-full" />
}
