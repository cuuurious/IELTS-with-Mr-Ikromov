/*
 * What the speaking spinner has already shown, for one student or one group.
 *   - A question comes back only when every question in the pool has been shown the same number of times.
 *   - With "Every topic" on, topics take turns too: a topic comes back only when every topic that still has
 *     unseen questions has had its turn.
 * Kept in the account (spinnerAccount.js, migration 205), with a copy on this device so the spinner also works
 * when the account cannot be reached.
 * Bag: { seen: { [id]: times }, done: { [id]: 1 }, last: id }. done = the student answered it on the clock.
 */
const memory = new Map() // used when the browser blocks storage
const keyOf = (owner, section) => `mri-spin2:${owner || 'me'}:${section}`

export function readBag(owner, section) {
  const key = keyOf(owner, section)
  let bag = memory.get(key)
  try { bag = JSON.parse(localStorage.getItem(key) || 'null') || bag } catch { /* private mode */ }
  return { seen: bag?.seen || {}, done: bag?.done || {}, last: bag?.last ?? null }
}
export function saveBag(owner, section, bag) {
  const key = keyOf(owner, section)
  memory.set(key, bag)
  try { localStorage.setItem(key, JSON.stringify(bag)) } catch { /* private mode */ }
}

const any = (a, rnd) => a[Math.floor(rnd() * a.length)]
const leastOf = (pool, bag) => Math.min(...pool.map((t) => bag.seen[t.id] || 0))

/** The questions of the pool that have not come yet in this pass. */
export function unseen(pool, bag) {
  const least = leastOf(pool, bag)
  return pool.filter((t) => (bag.seen[t.id] || 0) === least)
}

/** The topics whose turn it is: they still have unseen questions and have come least often in this pass. */
export function topicsDue(pool, bag, from = unseen(pool, bag)) {
  const least = leastOf(pool, bag)
  const turns = {}
  from.forEach((t) => { turns[t.category] = 0 })
  pool.forEach((t) => { if (t.category in turns && (bag.seen[t.id] || 0) > least) turns[t.category] += 1 })
  const few = Math.min(...Object.values(turns))
  return [...new Set(from.map((t) => t.category))].filter((c) => turns[c] === few)
}

/** Choose the next question. Returns it with the bag to save once it has really been shown. */
export function nextTopic(pool, bag, { rotate = false, rnd = Math.random } = {}) {
  if (!pool.length) return null
  const fresh = unseen(pool, bag)
  let from = fresh.length > 1 ? fresh.filter((t) => t.id !== bag.last) : fresh
  if (rotate) {
    const due = topicsDue(pool, bag, from)
    const lastCat = pool.find((t) => t.id === bag.last)?.category
    const cat = any(due.length > 1 ? due.filter((c) => c !== lastCat) : due, rnd)
    from = from.filter((t) => t.category === cat)
  }
  const topic = any(from, rnd)
  return { topic, bag: { ...bag, seen: { ...bag.seen, [topic.id]: (bag.seen[topic.id] || 0) + 1 }, last: topic.id } }
}

/** A skipped question goes back in the wheel. It stays "last", so the next spin gives a different one. */
export function putBack(bag, id) {
  const seen = { ...bag.seen, [id]: Math.max(0, (bag.seen[id] || 0) - 1) }
  if (!seen[id]) delete seen[id]
  return { ...bag, seen }
}

/** The topic map of one part. Part 1 needs one answer a topic; Parts 2 and 3 have few topics, so three. Same rule in migration 205. */
export const answersNeeded = (section, count) => Math.min(section === 'speaking_p1' ? 1 : 3, count)
export function topicMap(list, bag, section) {
  const map = new Map()
  list.forEach((t) => {
    const m = map.get(t.category) || { category: t.category, count: 0, done: 0, shown: 0 }
    m.count += 1
    if (bag.done[t.id]) m.done += 1
    if (bag.seen[t.id]) m.shown += 1
    map.set(t.category, m)
  })
  return [...map.values()].map((m) => {
    const need = answersNeeded(section, m.count)
    return { ...m, need, got: Math.min(m.done, need), finished: m.done >= need }
  })
}
