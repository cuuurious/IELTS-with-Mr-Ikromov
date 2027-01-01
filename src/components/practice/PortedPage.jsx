import { useEffect, useRef, useState } from 'react'
import { SITE_PROJECT_URL } from '../../lib/nativePages'
import { BASE_CSS, portEnv, siteIsDark } from './portEnv'
import { openPortStore } from './portStore'
import { guardBoxes } from '../../lib/writingGuard'

/*
 * The site's own screen for pages with a script of their own (2026-12-29): Writing Task 1 and 2, the Writing
 * lessons, Writing Lab and Shadowing. The page is drawn inside one element of the site (no frame), keeps its own
 * look, and tells the site the same things the old page did (`onMessage`): the text, the score, "submitted".
 *
 *   back    a ref: back.current() closes the page's own Workshop or pop-up and says true when there was one
 *   locked  the work was just handed in: nothing is saved until the student types again
 *   guard   a ref: Writing Task 1 / 2 only, the writing guard (no pasting, how the essay was written; writingGuard.js)
 */
const ENGINES = import.meta.glob('./ports/*.js')

// Task 1 on a phone: the graphic and the writing box are two tabs, as on the old page.
const TASK1_PHONE = `.pg-body.phone .left-panel{border:0}.pg-body.phone.write .left-panel{display:none}.pg-body.phone:not(.write) .right-panel{display:none}
.phone-tabs{display:flex;gap:6px;padding:8px 20px;position:sticky;top:60px;z-index:5;background:#fff;border-bottom:1px solid #e5e7eb}
.phone-tabs button{flex:1;height:40px;border-radius:10px;border:1.5px solid #d97706;background:#fff;color:#92400e;font-weight:800;font-size:.95rem}.phone-tabs button.on{background:#d97706;color:#fff}`
const LESSON_PHONE = '@media (max-width:600px){table.t{font-size:15px}.t th,.t td{padding:7px 8px;overflow-wrap:anywhere}.chip{white-space:normal}}'
const NARROW = '@media (max-width:479px){.header .brand{display:none}.header{padding:0 12px}}@media (max-width:600px){.ws-body table{font-size:14px}.ws-body td,.ws-body th{padding:6px;overflow-wrap:anywhere}}'

function phoneTabs(root, body) {
  const panels = root.querySelector('.panels-container')
  if (!panels) return
  const bar = document.createElement('div')
  bar.className = 'phone-tabs'
  const make = (name, write) => {
    const b = document.createElement('button')
    b.type = 'button'
    b.textContent = name
    b.onclick = () => {
      show(write)
      if (write) root.getElementById('answer')?.focus()
    }
    bar.appendChild(b)
    return b
  }
  const show = (write) => {
    body.classList.toggle('write', write)
    a.className = write ? '' : 'on'
    w.className = write ? 'on' : ''
  }
  const a = make('Graphic', false)
  const w = make('Write', true)
  panels.parentNode.insertBefore(bar, panels)
  const lead = root.querySelector('.task-prompt strong')
  if (lead) lead.textContent = 'Study the task below, then press Write to write your report.'
  body.classList.add('phone')
  show(false)
}

export default function PortedPage({ content, studentId, draftId = null, onMessage, locked = false, back = null, guard = null }) {
  const host = useRef(null)
  const say = useRef(onMessage)
  say.current = onMessage
  const still = useRef(false)
  const store = useRef(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    still.current = locked
    if (locked) store.current?.drop()
  }, [locked])

  useEffect(() => {
    const el = host.current
    const root = el.shadowRoot || el.attachShadow({ mode: 'open' })
    let live = true
    let page = null
    let sizes = null
    let watch = null
    let textTimer = 0
    let guarded = null
    setFailed(false)
    const post = (d) => live && say.current?.(d)

    const start = async () => {
      const [engine, saved] = await Promise.all([ENGINES[`./ports/${content.engine}.js`](), openPortStore({ content, studentId, draftId })])
      if (!live) return
      store.current = saved
      root.innerHTML = `<style>${BASE_CSS}${content.css}\n${/^task[12]$/.test(content.type) ? NARROW : LESSON_PHONE}${content.type === 'task1' ? TASK1_PHONE : ''}</style><div class="pg-html"><div class="pg-body">${content.body}</div></div>`
      const html = root.querySelector('.pg-html')
      const body = root.querySelector('.pg-body')
      const fit = () => el.style.setProperty('--page-h', `${el.clientHeight}px`)
      fit()
      sizes = new ResizeObserver(fit)
      sizes.observe(el)

      const storage = {
        get: saved.get,
        set: (k, v) => !still.current && saved.set(k, v),
        remove: (k) => !still.current && saved.remove(k),
      }
      const score = (s, m) => Number(m) > 0 && post({ type: 'ielts-workshop-score', score: Number(s), max: Number(m), parts: [], qs: [] })
      const data = content.data?.src ? { ...content.data, src: content.data.src.replace(/^https:\/\/[a-z]+\.supabase\.co/, SITE_PROJECT_URL) } : content.data
      page = portEnv({
        root,
        html,
        body,
        storage,
        data: structuredClone(data),
        dark: siteIsDark,
        post: (d) => {
          // The lessons ask for their saved work with a message; it is in the same store.
          if (d?.type === 'ielts-lab-load') page.tell({ type: 'ielts-lab-state', id: d.id, data: saved.get(`ielts-lab:${d.id}`), theme: siteIsDark() ? 'dark' : 'light' })
          else if (d?.type !== 'ielts-lab-save') post(d)
        },
      })
      page.env.window.reportScore = score

      // What the student typed goes to the site (the essay is what is handed in).
      const texts = () => {
        window.clearTimeout(textTimer)
        textTimer = window.setTimeout(() => {
          const out = [...root.querySelectorAll('textarea:not([data-noreport])')].map((t, i) => ({ id: t.id || `box${i + 1}`, text: t.value.slice(0, 20000) }))
          const list = out.filter((t) => /^task[12]$/.test(content.type) || t.text.trim().length > 20)
          if (list.length) post({ type: 'ielts-workshop-text', texts: list })
        }, 400)
      }
      const ownTexts = /^task1-lessons$|^writing-lab$/.test(content.type)
      if (!ownTexts) {
        body.addEventListener('input', texts, true)
        body.addEventListener('click', texts, true)
      }
      body.addEventListener('input', () => (still.current = false), true)

      engine.default(page.env)
      page.loaded()
      for (const [id, text] of saved.old) {
        const box = id && root.getElementById(id)
        if (box && !box.value) {
          box.value = text
          box.dispatchEvent(new Event('input', { bubbles: true }))
        }
      }
      if (content.type === 'task1' && window.innerWidth < 760) phoneTabs(root, body)
      if (guard && /^task[12]$/.test(content.type)) {
        guarded = guardBoxes(root, { onBlocked: () => post({ type: 'mri-paste-blocked' }) })
        guard.current = guarded
      }
      if (content.type === 'task2-lessons') {
        // "12 / 40 done": the lesson's own count is its score.
        const count = root.getElementById('pnum')
        const tell = () => {
          const m = /(\d+)\s*\/\s*(\d+)\s*done/.exec(count?.textContent || '')
          if (m) score(m[1], m[2])
        }
        if (count) {
          watch = new MutationObserver(tell)
          watch.observe(count, { childList: true, characterData: true, subtree: true })
          tell()
        }
      }
      if (!ownTexts) texts()
    }
    start().catch((e) => {
      console.error(e)
      if (live) setFailed(true)
    })

    const seen = (n) => n && getComputedStyle(n).display !== 'none'
    if (back)
      back.current = () => {
        const confirmBox = root.getElementById('confirm')
        if (confirmBox?.classList.contains('show')) {
          confirmBox.classList.remove('show')
          return true
        }
        const btn = content.type === 'task1' ? seen(root.getElementById('results')) && root.querySelector('[data-onclick="backToEdit"]') : content.type === 'task2' ? seen(root.getElementById('workshopView')) && root.getElementById('hdrBack') : null
        if (!btn) return false
        btn.click()
        return true
      }
    return () => {
      live = false
      window.clearTimeout(textTimer)
      sizes?.disconnect()
      watch?.disconnect()
      guarded?.stop()
      if (guard) guard.current = null
      root.querySelectorAll('video,audio').forEach((m) => m.pause())
      page?.stop()
      store.current?.close()
      store.current = null
      if (back) back.current = null
      root.innerHTML = ''
    }
  }, [content, studentId, draftId, back, guard])

  if (failed) return <p className="p-6 text-sm font-semibold text-coral">This page could not open. Check your internet connection, close it and open it again.</p>
  return <div ref={host} className="h-full" />
}
