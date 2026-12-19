import { useEffect, useRef, useState } from 'react'
import { supabase } from './supabaseClient'

/*
 * Workshop gate for the thematic Reading pages (2026-11-05).
 * Mr Ikromov: students must finish the page's Workshop (word cards,
 * meaning match, translation match, use the words, paraphrase table,
 * evidence hunt) before the page counts as done and the score is taken.
 *
 * The helper inside the page (HtmlTask HELPER) reports which Workshop
 * tabs show a tick: { type: 'ielts-workshop-progress', total, done }.
 * Ticks are kept in this browser per student and page, so a student who
 * closes the page half-way keeps the parts already finished.
 *
 * 2026-12-03: the ticks are also kept on the server (table workshop_progress), so
 * they follow the student to another phone or computer, and a retake of the same
 * test never asks for the Workshop again.
 */

// Thematic Reading pages (#ws-overlay) and Full Reading Tests (#wsOverlay, one Workshop per passage, 2026-11-23).
export const needsWorkshop = (url, html) => /\/practice\/reading(-full)?\//.test(url || '') && /id=["']ws-?[oO]verlay["']/.test(html || '')

const keyFor = (url, studentId) => `ielts:workshop:${studentId || 'me'}:${url}`

function readSaved(key) {
  try {
    const v = JSON.parse(window.localStorage.getItem(key) || 'null')
    if (v && Array.isArray(v.done)) return { total: Number(v.total) || null, done: v.done.map(String) }
  } catch {
    /* private window */
  }
  return { total: null, done: [] }
}

/** Workshop parts already finished on this device (the site's own Reading screen shows their ticks). */
export const workshopDoneList = (url, studentId) => readSaved(keyFor(url, studentId)).done

export function useWorkshopGate(url, studentId, on) {
  const key = keyFor(url, studentId)
  const [prog, setProg] = useState(() => readSaved(key))

  const synced = useRef('')
  useEffect(() => {
    setProg(readSaved(key))
    synced.current = ''
  }, [key])

  // Bring the server copy in (union with what this device has), then keep it up to date.
  const isId = /^[0-9a-f-]{36}$/i.test(String(studentId || ''))
  useEffect(() => {
    if (!on || !isId || !url) return undefined
    let alive = true
    supabase
      .from('workshop_progress')
      .select('total, done')
      .eq('student_id', studentId)
      .eq('url', url)
      .maybeSingle()
      .then(
        ({ data }) => {
          if (!alive) return
          if (data && Array.isArray(data.done)) {
            setProg((cur) => {
              const done = [...new Set([...cur.done, ...data.done.map(String)])].slice(0, 12)
              const total = Math.max(Number(data.total) || 0, Number(cur.total) || 0) || null
              const next = { total, done }
              try {
                window.localStorage.setItem(key, JSON.stringify(next))
              } catch {
                /* private window */
              }
              return next
            })
          }
          synced.current = key
        },
        () => {
          if (alive) synced.current = key
        }
      )
    return () => {
      alive = false
    }
  }, [on, isId, studentId, url, key])

  const progKey = `${prog.total}|${prog.done.join(',')}`
  useEffect(() => {
    if (!on || !isId || !url || !prog.done.length || synced.current !== key) return undefined
    const t = setTimeout(() => {
      supabase
        .from('workshop_progress')
        .upsert({ student_id: studentId, url, total: prog.total || null, done: prog.done, updated_at: new Date().toISOString() }, { onConflict: 'student_id,url' })
        .then(() => {}, () => {})
    }, 800)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [progKey, on, isId, studentId, url, key])

  useEffect(() => {
    if (!on) return undefined
    const onMessage = (e) => {
      const d = e.data
      if (!d || d.type !== 'ielts-workshop-progress') return
      setProg((cur) => {
        const done = [...new Set([...cur.done, ...(Array.isArray(d.done) ? d.done.map((x) => String(x).slice(0, 60)) : [])])].slice(0, 12)
        const total = Number(d.total) > 0 ? Number(d.total) : cur.total
        const next = { total, done }
        try {
          window.localStorage.setItem(key, JSON.stringify(next))
        } catch {
          /* private window */
        }
        return next
      })
    }
    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  }, [on, key])

  const count = prog.done.length
  const complete = !on || (prog.total > 0 && count >= prog.total)
  const label = !on ? '' : prog.total ? `Workshop ${Math.min(count, prog.total)}/${prog.total}` : count ? `Workshop ${count} done` : 'Workshop not started'
  return { on, complete, count, total: prog.total, label }
}

// Ask the page to open its Workshop.
export function openWorkshop() {
  // The site's own Reading screen (2026-12-19) listens for this; the old pages get the message below.
  try {
    window.dispatchEvent(new Event('ielts-open-workshop'))
  } catch {
    /* ignore */
  }
  try {
    document.querySelector('iframe[data-ielts-page]')?.contentWindow?.postMessage({ type: 'ielts-open-workshop' }, '*')
  } catch {
    /* ignore */
  }
}

/*
 * Workshop words → My words (2026-11-05). When a student finishes a
 * page's Workshop, its word bank (word, meaning, Uzbek, example) goes into
 * their own list, which comes back in the daily My words review. Once per
 * page and student; words already in the list are left as they are.
 */
export function workshopWords(html) {
  const m = /const D=(\{[\s\S]*?\});\s*\n/.exec(html || '')
  if (!m) return []
  try {
    const d = JSON.parse(m[1])
    return (Array.isArray(d.words) ? d.words : [])
      .map((w) => ({
        word: String(w.head || '').trim().slice(0, 120),
        definition: String(w.df || '').trim().slice(0, 400) || null,
        uzbek_translation: String(w.uz || '').trim().slice(0, 300) || null,
        example_sentence: String(w.ex || '').trim().slice(0, 400) || null,
      }))
      .filter((w) => w.word)
      .slice(0, 80)
  } catch {
    return []
  }
}

export async function saveWorkshopWords(supabase, { url, html, title, studentId }) {
  const key = `ielts:workshop-words:${studentId || 'me'}:${url}`
  try {
    if (window.localStorage.getItem(key)) return 0
  } catch {
    /* private window */
  }
  const words = workshopWords(html)
  if (!words.length) return 0
  const source = `Workshop · ${String(title || '').slice(0, 80)}`
  const { error } = await supabase.from('student_words').upsert(
    words.map((w) => ({ ...w, source })),
    { onConflict: 'user_id,word', ignoreDuplicates: true }
  )
  if (error) return 0
  try {
    window.localStorage.setItem(key, '1')
  } catch {
    /* private window */
  }
  return words.length
}
