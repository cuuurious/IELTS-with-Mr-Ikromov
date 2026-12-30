/*
 * Grammar lessons and Vocabulary units are marked by the server (2026-12-29, migration 191). The pages carry no
 * answers: each answer the student gives is sent to the server, which says whether it is right.
 */
import { supabase } from './supabaseClient'

const wait = (ms) => new Promise((res) => setTimeout(res, ms))

async function call(name, args) {
  let error
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    const r = await supabase.rpc(name, args).then(
      (x) => x,
      (err) => ({ error: err })
    )
    if (!r.error) return r.data
    error = r.error
    if (error.code === 'P0001') break // the server's own refusal: asking again changes nothing
    await wait(attempt * 700)
  }
  throw new Error(error.message)
}

/** Grammar: ask(key, answer) -> { ok, a, e }. Answers given at the same moment travel together. */
export function grammarMarker(url) {
  let queue = []
  const send = () => {
    const now = queue
    queue = []
    call('lesson_check', { p_page: url, p_items: now.map((q) => [q.key, q.value]) }).then(
      (out) => now.forEach((q, i) => q.yes(out[i])),
      (err) => now.forEach((q) => q.no(err))
    )
  }
  return (key, value) =>
    new Promise((yes, no) => {
      if (!queue.length) setTimeout(send, 30)
      queue.push({ key, value: String(value ?? ''), yes, no })
    })
}

/** Grammar: the explanations of the answers that were right before, { key: text }. */
export async function knownExplanations(url, log) {
  const right = (log || []).filter((e) => e[2]).slice(-600)
  if (!right.length) return {}
  const out = await Promise.race([call('lesson_check', { p_page: url, p_items: right.map((e) => [e[0], String(e[1] ?? '')]) }).catch(() => null), wait(2500)])
  return Object.fromEntries(right.map((e, i) => [e[0], out?.[i]?.e]).filter((x) => x[1]))
}

/** Grammar: the right answers of these questions, { key: { a, e } }. Refused while the homework is open. */
export const grammarReview = (url, keys) => call('lesson_review', { p_page: url, p_keys: keys })

/** Vocabulary: want = { "1.2": [0, 3], "2.1": "all" } -> { "1.2": { "0": { a } } }. */
export const vocabAnswers = (url, want) => call('lesson_vocab', { p_page: url, p_want: want })
