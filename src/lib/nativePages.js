/*
 * The site's own practice screens (2026-12-19). Pages that have been moved into the site are listed in
 * /native/index.json; their content (questions, pictures, audio, NO answers) is /native/<path>.json, built by
 * tools/native-pages/build.mjs from the old HTML page. Answers are only ever marked on the server
 * (native_page_check, submit_homework_score2 with p_details.answers).
 *
 * Everything here falls back quietly: if the list, the content or the server function is missing, the caller
 * keeps showing the old HTML page, so this code can be pushed before the SQL is run.
 */
import { supabase } from './supabaseClient'

let indexPromise = null
export function nativeIndex() {
  if (!indexPromise) {
    indexPromise = fetch('/native/index.json', { cache: 'no-cache' })
      .then((r) => (r.ok ? r.json() : {}))
      .catch(() => {
        indexPromise = null // try again next time
        return {}
      })
  }
  return indexPromise
}

const cleanUrl = (url) => String(url || '').split('#')[0].split('?')[0]
export const nativeJsonUrl = (url) => `/native/${cleanUrl(url).replace(/^\/practice\//, '').replace(/\.html$/, '.json')}`

/** The page's site content, or null when the page has not been moved into the site. */
export async function nativeContent(url) {
  const clean = cleanUrl(url)
  if (!/^\/practice\//.test(clean)) return null
  const idx = await nativeIndex()
  if (!idx[clean]) return null
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      const r = await fetch(nativeJsonUrl(clean), { cache: 'no-cache' })
      if (r.ok) {
        const data = await r.json()
        // Listening content has `parts`; Reading content has `passage` + `questions` (2026-12-29: Reading was
        // refused here, so its site screens never opened).
        const ok = data && (Array.isArray(data.parts) || (data.kind === 'reading' && data.passage && data.questions) || ((data.kind === 'grammar' || data.kind === 'vocabulary') && data.body && data.items) || (data.kind === 'port' && data.engine && data.body !== undefined))
        return ok ? data : null
      }
      if (r.status === 404) return null
    } catch {
      /* network: try again */
    }
    await new Promise((res) => setTimeout(res, attempt * 1000))
  }
  return null
}

const missingFn = (e) => e && (e.code === 'PGRST202' || /could not find the function/i.test(e.message || ''))

/**
 * Can the server mark this page? true when native_page_check exists and holds the page's keys
 * (an open homework page answers "your homework", which also means yes).
 */
export async function serverCanMark(url) {
  const { error } = await supabase.rpc('native_page_check', { p_page: cleanUrl(url), p_answers: {} }).then(
    (r) => r,
    (err) => ({ error: err })
  )
  if (!error) return true
  if (missingFn(error)) return false
  return /your homework/i.test(error.message || '')
}

/**
 * The Workshop parts that show answers (paraphrase table, evidence hunt) and the explanations. In practice each
 * explanation opens with its own answered question, and the Workshop parts when every question has an answer
 * (migration 192); after a homework hand-in everything opens.
 */
export async function fetchExtras(url, answers) {
  const page = cleanUrl(url)
  let { data, error } = await supabase.rpc('native_page_extras', { p_page: page, p_answers: answers || {} })
  if (missingFn(error)) ({ data, error } = await supabase.rpc('native_page_extras', { p_page: page })) // before migration 192
  if (error) throw new Error(error.message)
  return data
}

/** Workshop words in the shape saveWorkshopWords() reads (it looks for "const D={...};"). */
export const workshopWordsSource = (content) => (content?.workshop ? `const D=${JSON.stringify({ words: content.workshop.words })};\n` : '')

/** Check answers on the server (practice, or the review after a homework hand-in). */
export async function checkOnServer(url, answers) {
  const { data, error } = await supabase.rpc('native_page_check', { p_page: cleanUrl(url), p_answers: answers || {} })
  if (error) throw new Error(error.message)
  return data
}

export { isAnswered, isLesson, lessonProgress, questionNumbers, toServerAnswers } from './nativeAnswers'

/** Page folders that have a site screen (the index decides page by page). */
// Folders with a site screen: Listening parts and pre-tests, Reading by question type (2026-12-19), single Reading passages and full Reading tests, Grammar lessons, Vocabulary units (2026-12-29).
export const NATIVE_RE = /^\/practice\/(listening\/part-[1-4]|listening-pretest|reading|reading-single|reading-full|grammar|vocabulary|vocabulary-advanced)\//

/**
 * Pages with a script of their own (2026-12-29): Writing tasks and lessons, Writing Lab, Shadowing. They need no
 * answers on the server; their screen is PortedPage and they talk to the site as the old pages did.
 */
export const PORT_RE = /^\/practice\/(writing|task1-lessons|task2-lessons|writing-lab|shadowing)\//

// The videos were written with the first project's address; the site's own project is used instead.
export const SITE_PROJECT_URL = String(import.meta.env?.VITE_SUPABASE_URL || 'https://grdfwleehlgoooizyowz.supabase.co').replace(/\/+$/, '')

/** Answers kept on this device while the student works (a phone may reload the page). */
const draftKey = (who, url) => `ielts-native:${who || 'me'}:${cleanUrl(url)}`
export function loadNativeDraft(who, url) {
  try {
    const raw = localStorage.getItem(draftKey(who, url))
    const d = raw ? JSON.parse(raw) : null
    return d && Date.now() - (d.at || 0) < 14 * 86400000 ? d.ans || {} : {}
  } catch {
    return {}
  }
}
/** When this device's copy was last saved (0 = there is none). */
export function nativeDraftTime(who, url) {
  try {
    return JSON.parse(localStorage.getItem(draftKey(who, url)) || 'null')?.at || 0
  } catch {
    return 0
  }
}
export function saveNativeDraft(who, url, ans) {
  try {
    localStorage.setItem(draftKey(who, url), JSON.stringify({ at: Date.now(), ans }))
  } catch {
    /* storage full or blocked */
  }
}
export function clearNativeDraft(who, url) {
  try {
    localStorage.removeItem(draftKey(who, url))
  } catch {
    /* ignore */
  }
}
