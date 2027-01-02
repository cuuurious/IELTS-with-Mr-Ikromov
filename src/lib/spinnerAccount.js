import { supabase } from './supabaseClient'
import { readBag, saveBag } from './spinnerBag'

// The spinner's memory in the account: table spinner_seen, written only by spinner_mark() (migration 205).
const UUID = /^[0-9a-f-]{36}$/i
const where = (owner = '') => (owner.startsWith('group:') ? { col: 'group_id', id: owner.slice(6) } : UUID.test(owner) ? { col: 'student_id', id: owner } : null)

/** Bring what the account remembers onto this device. Quiet when it cannot: the device copy is used. */
export async function pullBags(owner, topics) {
  const w = where(owner)
  if (!w || !topics.length) return
  const { data, error } = await supabase.from('spinner_seen').select('topic_id, times, done_at, seen_at').eq(w.col, w.id).order('seen_at').range(0, 1999)
  if (error || !data?.length) return
  const sectionOf = Object.fromEntries(topics.map((t) => [t.id, t.section]))
  const bags = {}
  data.forEach((r) => {
    const s = sectionOf[r.topic_id]
    if (!s) return
    const b = (bags[s] = bags[s] || readBag(owner, s))
    if (r.times > (b.seen[r.topic_id] || 0)) b.seen[r.topic_id] = r.times
    if (r.done_at) b.done[r.topic_id] = 1
    if (r.times) b.last = r.topic_id
  })
  Object.entries(bags).forEach(([s, b]) => saveBag(owner, s, b))
}

/** Tell the account: 'show', 'skip' or 'done'. Returns the coins just earned (0 most of the time). */
export async function tellAccount(owner, topicId, action) {
  const w = where(owner)
  if (!w) return 0
  try {
    const { data, error } = await supabase.rpc('spinner_mark', { p_topic: topicId, p_action: action, p_group: w.col === 'group_id' ? w.id : null })
    return error ? 0 : Number(data) || 0
  } catch { return 0 }
}
