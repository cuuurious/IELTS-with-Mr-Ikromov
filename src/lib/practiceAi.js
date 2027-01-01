import { supabase } from './supabaseClient'

/*
 * "Check with AI" on the practice pages (2026-12-29). One shared check for the whole site:
 * the server function practice-ai-check takes a star, marks the work with OpenAI and saves
 * the result for the teacher. The stars are counted by the server (practice_stars_today),
 * never here.
 *
 * AI_CHECK_LIVE: migration 175 and the function are on the server since 29 Dec 2026;
 * until then students do not see the button.
 */
export const AI_CHECK_LIVE = true
export const MIN_WORDS = 20

export const countWords = (t) => String(t || '').trim().split(/\s+/).filter(Boolean).length

// '/practice/writing/task2/T01_x.html' -> 'practice/writing/task2/T01_x'
export const sourceId = (url) => String(url || '').replace(/^https?:\/\/[^/]+/, '').replace(/^\/+/, '').replace(/[?#].*$/, '').replace(/\.html$/, '')

// { limit, used, left, resets_at }, or null when the server has no stars yet.
export async function starsToday() {
  if (!AI_CHECK_LIVE) return null
  try {
    const { data, error } = await supabase.rpc('practice_stars_today')
    return error || !data || !Number.isFinite(Number(data.limit)) ? null : { ...data, limit: Number(data.limit), left: Number(data.left) || 0 }
  } catch {
    return null
  }
}

const starsWord = (n) => `${n} star${n === 1 ? '' : 's'}`

export function starsBackAt(iso) {
  const d = iso ? new Date(iso) : null
  return d && !Number.isNaN(d.getTime()) ? d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : 'midnight'
}

// The server's result in the shape WritingFeedback already draws for homework.
export function toFeedback(result, { task, words }) {
  const r = result || {}
  return { status: 'done', task, words, overall_band: r.overall_band ?? r.band ?? null, summary: r.summary || '', criteria: r.criteria || [], strengths: r.strengths || [], improvements: r.improvements || [], corrections: r.corrections || [], better_version: r.better_version || '' }
}

// Mark one Writing page. Resolves to { ai, left } or { error, left?, noStars? }.
export async function checkWriting({ url, ctx, text, process = null }) {
  // process: how the essay was written (writingGuard.js); a flagged check waits for the teacher (held)
  const body = { kind: ctx.task, source: sourceId(url), prompt: ctx.question, text, process }
  if (ctx.image) body.image_url = ctx.image
  if (ctx.sample) body.sample = ctx.sample
  let data = null
  try {
    const res = await supabase.functions.invoke('practice-ai-check', { body })
    data = res.data
    if (!data && res.error) {
      try {
        data = await res.error.context?.json?.()
      } catch {
        /* no readable answer */
      }
    }
  } catch {
    /* no internet */
  }
  const left = Number.isFinite(Number(data?.stars_left)) ? Number(data.stars_left) : undefined
  if (data?.ok) return { ai: toFeedback(data.result, { task: ctx.task, words: countWords(text) }), left, held: Boolean(data.held) }
  if (data?.error === 'no_stars') return { error: `You have used all your stars for today. New stars come at ${starsBackAt(data.resets_at)}.`, left: 0, noStars: true }
  if (data?.error === 'ai_failed') return { error: 'The check did not finish and your star was given back. Try again in a minute.', left }
  if (data?.error === 'bad_input') return { error: data.message || 'This text cannot be checked.', left }
  return { error: 'The check could not be sent. Look at your internet connection and try again.', left }
}

// Mark one Speaking part from the Practice Bank (30 Dec): the recordings are already in storage.
// Resolves to { result, left } or { error, left?, noStars? }.
export async function checkSpeakingPart({ source, part, answers, process }) {
  const body = { kind: 'speaking', part, source, prompt: answers.map((a) => a.q).join(' | ').slice(0, 2900), answers, process }
  let data = null
  try {
    const res = await supabase.functions.invoke('practice-ai-check', { body })
    data = res.data
    if (!data && res.error) {
      try {
        data = await res.error.context?.json?.()
      } catch {
        /* no readable answer */
      }
    }
  } catch {
    /* no internet */
  }
  const left = Number.isFinite(Number(data?.stars_left)) ? Number(data.stars_left) : undefined
  if (data?.ok) return { result: data.result, left, held: Boolean(data.held) }
  if (data?.error === 'no_stars') return { error: `You have used all your stars for today. New stars come at ${starsBackAt(data.resets_at)}.`, left: 0, noStars: true }
  if (data?.error === 'ai_failed') return { error: data.message || 'The check did not finish and your star was given back. Try again in a minute.', left }
  if (data?.error === 'bad_input') return { error: data.message || 'This part cannot be checked.', left }
  return { error: 'The check could not be sent. Look at your internet connection and try again.', left }
}

// Several parts marked one by one, joined into one feedback: the band is the average of the parts.
export function joinSpeakingResults(parts) {
  const ok = parts.filter((p) => p && Number.isFinite(Number(p.overall_band)))
  if (!ok.length) return null
  if (ok.length === 1) return { status: 'done', ...ok[0] }
  const avg = (xs) => Math.round((xs.reduce((a, b) => a + b, 0) / xs.length) * 2) / 2
  const names = [...new Set(ok.flatMap((p) => (p.criteria || []).map((c) => c.name)))]
  return {
    status: 'done',
    overall_band: avg(ok.map((p) => Number(p.overall_band))),
    criteria: names.map((name) => {
      const cs = ok.map((p) => (p.criteria || []).find((c) => c.name === name)).filter(Boolean)
      return { name, band: avg(cs.map((c) => Number(c.band) || 0)), comment: cs.map((c) => c.comment).filter(Boolean).join(' ') }
    }),
    summary: ok.map((p) => p.summary).filter(Boolean).join(' '),
    strengths: [...new Set(ok.flatMap((p) => p.strengths || []))].slice(0, 5),
    improvements: [...new Set(ok.flatMap((p) => p.improvements || []))].slice(0, 5),
    answers: ok.flatMap((p) => p.answers || []),
    say_it_better: ok.flatMap((p) => p.say_it_better || []).slice(0, 8),
    exercises: ok.flatMap((p) => p.exercises || []).slice(0, 3),
    grammar_structures: ok.flatMap((p) => p.grammar_structures || []).slice(0, 6),
    useful_collocations: ok.flatMap((p) => p.useful_collocations || []).slice(0, 8),
  }
}

export const starLabel =(stars) => (stars ? `${starsWord(stars.left)} left today` : '')
