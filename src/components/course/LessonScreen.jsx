import { useEffect, useRef, useState } from 'react'
import { BASE_CSS, portCss, portEnv, siteIsDark } from '../practice/portEnv'
import { finishedParts, lessonPieces } from '../../lib/pcourseLesson'
import run from './lessonEngine'
import lessonStyle from './lessonStyle.css?raw'

/*
 * A lesson of the Intensive IELTS course as a screen of the site (2026-12-29): no frame. The lesson's text comes
 * from the database without answers (pcourse.js); its script and styles are part of the site (lessonEngine.js,
 * lessonStyle.css).
 *
 *   page        { content, state }   the lesson (or { html, state }, an uploaded lesson file) and the student's saved work (names "mri_pb5_...")
 *   part        'reading' | 'listening': only that part (normal homework)
 *   onState     ({ state, parts }) after every change
 *   onSubmit    (part, payload) -> promise of the answers of that part
 *   back        a ref: back.current() closes the lesson's own window and says true when there was one
 */
const PARTS_CSS = '#p_speak>*:not(.banner):not(.pcsp){display:none!important}#p_speak .pcsp{display:block!important}@media(max-width:700px){.exam .elogo{max-width:none!important;flex:0 0 auto;margin-right:4px}#pcbar{flex-wrap:wrap}#pcbar button{white-space:nowrap}}'
const ONE_PART_CSS = `${['start', 'listen', 'read', 'write', 'speak', 'ans'].map((k) => `#t_${k}`).join(',')},[data-go],#pt,:has(>#pb){display:none!important}`

/*
 * The lessons were made with MuseoModerno (headings) and Manrope (text). Since 1 Jan 2027 they use the site's own
 * Inter, like every other page, so the lesson's own font files are no longer loaded. The exam screens keep Arial
 * and the reading passages keep their serif face: those are named directly in the styles and stay as they are.
 */
const SITE_FONT = "Inter,-apple-system,BlinkMacSystemFont,system-ui,sans-serif"
const ownFonts = (text) => text
  .replace(/(["']?)\b(MuseoModerno|Manrope)\b\1(\s*,\s*(MuseoModerno|Manrope|system-ui|sans-serif))*/g, SITE_FONT)
const placeFonts = (css) => css.replace(/@font-face\s*\{[^}]*\}/g, '')

/* The text a student selected inside the lesson (browsers hide it from the outside in different ways). */
function selectionIn(root) {
  if (root.getSelection) return root.getSelection()
  const s = window.getSelection()
  const r = s?.getComposedRanges?.({ shadowRoots: [root] })?.[0]
  if (!r) return s
  const range = document.createRange()
  range.setStart(r.startContainer, r.startOffset)
  range.setEnd(r.endContainer, r.endOffset)
  return { isCollapsed: range.collapsed, getRangeAt: () => range, removeAllRanges: () => s.removeAllRanges() }
}

export default function LessonScreen({ page, part = null, start = null, onState, onSubmit, onSpeaking, back = null }) {
  const host = useRef(null)
  const startAt = useRef(start)
  startAt.current = start
  const say = useRef({})
  say.current = { onState, onSubmit, onSpeaking }
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    const el = host.current
    const root = el.shadowRoot || el.attachShadow({ mode: 'open' })
    const state = { ...page.state }
    const get = (k) => (k in state ? state[k] : null)
    let timer = 0
    let last = ''
    let port = null
    let sizes = null
    let send = () => {}
    setFailed(false)
    try {
      const { data, lang, css = lessonStyle, body } = page.content || lessonPieces(page.html)
      send = () => {
        window.clearTimeout(timer)
        timer = 0
        const m = { state: { ...state }, parts: finishedParts(data, lang, get) }
        const text = JSON.stringify(m)
        if (text === last) return
        last = text
        say.current.onState?.(m)
      }
      const later = () => {
        window.clearTimeout(timer)
        timer = window.setTimeout(send, 700)
      }
      root.innerHTML = `<style>${BASE_CSS}${portCss(ownFonts(placeFonts(ownFonts(css))))}\n${PARTS_CSS}${part ? ONE_PART_CSS : ''}</style><div class="pg-html"><div class="pg-body">${ownFonts(body)}</div></div>`
      const fit = () => el.style.setProperty('--page-h', `${el.clientHeight}px`)
      fit()
      sizes = new ResizeObserver(fit)
      sizes.observe(el)
      port = portEnv({
        root,
        html: root.querySelector('.pg-html'),
        body: root.querySelector('.pg-body'),
        data: { DATA: data, LANG: lang },
        dark: siteIsDark,
        post: () => {},
        storage: {
          get,
          set: (k, v) => {
            state[k] = v
            later()
          },
          remove: (k) => {
            delete state[k]
            later()
          },
        },
      })
      port.env.window.getSelection = () => selectionIn(root)
      port.env.lesson = {
        part,
        submit: (p, payload) => Promise.resolve(say.current.onSubmit(p, payload)),
        speaking: () => say.current.onSpeaking?.(),
      }
      run(port.env)
      // Open the lesson at the part the student pressed, not at the tab they used last time.
      const start = startAt.current
      if (!part && start) {
        const go = (t) => root.getElementById('t_' + t)?.click()
        const tab = { reading: 'read', listening: 'listen', writing: 'write', speaking: 'speak' }[start]
        if (tab) go(tab)
        else if (start === 'lb_reading' || start === 'lb_listening') {
          // A lesson has several Language Boxes of each kind: show the tab and scroll to the first one.
          const kind = start === 'lb_reading' ? 'R' : 'L'
          const box = (lang || []).find((x) => x.kind === kind)
          const btn = box && root.querySelector(`[data-lb="${CSS.escape(box.id)}"]`)
          const pane = btn?.closest('[id^="p_"]')
          go(pane ? pane.id.slice(2) : kind === 'R' ? 'read' : 'listen')
          if (btn) window.requestAnimationFrame(() => btn.scrollIntoView({ block: 'center', behavior: 'smooth' }))
        }
      }
      timer = window.setTimeout(send, 1500)
    } catch (e) {
      console.error(e)
      setFailed(true)
    }
    const hidden = () => document.hidden && send()
    document.addEventListener('visibilitychange', hidden)
    window.addEventListener('pagehide', send)

    if (back)
      back.current = () => {
        const modal = root.querySelector('#modal.on .cl') || root.querySelector('.econf.on [data-no]')
        const box = root.getElementById('lb_ov')
        const exam = root.querySelector('.exam.on [id^="eclose_"]')
        const btn = modal || (box?.style.display === 'flex' ? root.getElementById('lb_close') : null) || exam
        btn?.click()
        return Boolean(btn)
      }
    return () => {
      document.removeEventListener('visibilitychange', hidden)
      window.removeEventListener('pagehide', send)
      send()
      window.speechSynthesis?.cancel()
      sizes?.disconnect()
      root.querySelectorAll('audio').forEach((a) => a.pause())
      port?.stop()
      if (back) back.current = null
      root.innerHTML = ''
    }
  }, [page, part, back])

  if (failed) return <p className="p-6 text-sm font-semibold text-coral">This lesson could not open. Close it and open it again.</p>
  return <div ref={host} className="h-full" />
}
