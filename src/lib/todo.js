import { supabase } from './supabaseClient'

/*
 * TO-DO LIST on the student Home page (2 Jan 2027, migration_206).
 * The server builds the list (todo_home), so what counts as "done" is decided there and never in the browser.
 * This file holds the calls and the words the student sees.
 */
const OFFLINE = 'No connection to the site. Check your internet and try again.'

async function rpc(name, args) {
  const { data, error } = await supabase.rpc(name, args).then((r) => r, (error) => ({ error }))
  if (!error) return data
  const e = new Error(!error.message || /failed to fetch|networkerror|load failed|timeout/i.test(error.message) ? OFFLINE : error.message)
  // The list is not on the server yet (migration_206 not run): Home simply stays as it was.
  e.missing = error.code === 'PGRST202' || error.code === '42883'
  throw e
}

export const loadTodo = () => rpc('todo_home')
export const addTodo = (title, scope) => rpc('todo_add', { p_title: title, p_scope: scope })
// migration_206b: a student's own task is 1 to 5 Practice Bank pages, and it ticks itself when all of them are finished.
export const MAX_PAGES = 5
export const addBankTodo = (ids, due) => rpc('todo_add_pages', { p_pages: ids, p_due: due })
export const usedWriting = () => rpc('todo_used_writing')
export const tickTodo = (kind, id, on) => rpc('todo_tick', { p_kind: kind, p_id: id, p_on: on })
export const deleteTodo = (id) => rpc('todo_delete', { p_id: id })
export const groupTodo = (group) => rpc('todo_group_overview', { p_group: group })
export const addGroupTodo = (group, title, due) => rpc('todo_group_add', { p_group: group, p_title: title, p_due: due })
export const deleteGroupTodo = (id) => rpc('todo_group_delete', { p_id: id })

const TZ = 'Asia/Tashkent'
export const dayKey = (d) => new Date(d).toLocaleDateString('en-CA', { timeZone: TZ })
export const plusDays = (key, n) => new Date(Date.parse(`${key}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10)

/** "today", "tomorrow", "Friday" (within a week) or "Mon 12 Jan", for a date like 2027-01-08. */
export function dayWord(key, today) {
  if (key === today) return 'today'
  if (key === plusDays(today, 1)) return 'tomorrow'
  const d = new Date(`${key}T00:00:00Z`)
  return key > today && key < plusDays(today, 7)
    ? d.toLocaleDateString('en-GB', { timeZone: 'UTC', weekday: 'long' })
    : d.toLocaleDateString('en-GB', { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short' }).replace(',', '')
}
const timeOf = (iso) => new Date(iso).toLocaleTimeString('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit' })
export const when = (iso, today) => `${dayWord(dayKey(iso), today)} ${timeOf(iso)}`
const parts = (n) => (n === 1 ? '1 part left' : `${n} parts left`)

const SITE = /^(mr\.?\s*ikromov'?s ielts|ielts with mr\.? ikromov)\s*[·—–-]\s*/i
/** A Practice Bank page in a few words. Writing topics and full Reading test passages stay secret, as in the bank. */
export function pageName(i) {
  const raw = String(i?.title || '').replace(SITE, '').trim()
  const t = raw.replace(/\s*·\s*/g, ', ')
  const kind = i?.kind || ''
  const no = Number(/(\d+)/.exec(String(i?.url || '').split('/').pop())?.[1] || i?.position || 0)
  if (kind.startsWith('t1:')) return `Writing Task 1, graph ${no}`
  if (kind.startsWith('t2:')) return `Writing Task 2, question ${no}`
  if (i?.box === 'reading' && kind === 'full') return `Reading ${/^Test\s*\d+/i.exec(t)?.[0] || t}`
  if (i?.box === 'reading' && kind === 'passage') return `Reading ${t}`
  if (i?.box === 'listening') return /^listening/i.test(t) ? t : `Listening ${t.replace(/^(Part \d)\s*[-–]\s*/, '$1, ')}`
  if (i?.box === 'speaking' && kind !== 'shadowing') {
    return `Speaking ${kind === 'full' ? 'full test' : kind.replace('part', 'Part ')}: ${raw.replace(/^Part \d\s*·\s*/, '').replace(/^(Topic|Set) \d+:\s*/, '').replace(/\s*·\s*/g, ', ')}`
  }
  if (i?.box === 'vocabulary') return `${kind === 'advanced' ? 'Advanced vocabulary' : 'Vocabulary'} ${t.replace(/^Vocabulary for IELTS( Advanced)?,\s*/i, '')}`
  if (/^t[12]lesson$/.test(kind)) return `Writing ${t}`
  if (kind === 'lab') return `Sentence Lab, ${t}`
  return t
}
const MANY = { reading: 'Reading pages', listening: 'Listening tests', writing: 'Writing pages', speaking: 'Speaking tasks', vocabulary: 'Vocabulary units', grammar: 'Grammar lessons' }
/** "Reading Passage 1: …" for one page, "2 Reading passages" for more. */
export function pagesName(pages) {
  const items = pages.map((p) => p.item)
  if (items.length === 1) return pageName(items[0])
  const box = items.every((i) => i.box === items[0]?.box) && items[0]?.box
  return `${items.length} ${items.every((i) => i.kind === 'passage') ? 'Reading passages' : MANY[box] || 'Practice Bank pages'}`
}

/** The name and the small line under it. */
export function describe(t, today, typeLabel = (x) => x) {
  if (t.kind === 'foundation') {
    return {
      name: `Foundation Lesson ${t.no}`,
      // Every part handed in but not finished yet: a part still needs a pass mark or is being checked.
      info: t.done ? 'Finished' : t.missed ? `Missed. ${t.left > 0 ? parts(t.left) : 'Almost finished'}, you can still finish it` : `${t.left > 0 ? parts(t.left) : 'Almost finished'}${t.due_at ? `, before class ${when(t.due_at, today)}` : ''}`,
    }
  }
  if (t.kind === 'intensive') return { name: `Intensive Day ${t.no}`, info: t.done ? 'Finished' : `Today, ${parts(t.left)}` }
  if (t.kind === 'homework') return { name: `Homework: ${t.title}`, info: t.done ? 'Handed in' : t.missed ? 'Missed. You can still hand it in' : t.due_at ? `Before ${when(t.due_at, today)}` : 'No deadline' }
  if (t.kind === 'group') return { name: t.title, info: t.done ? 'Done' : t.missed ? 'From your teacher, missed. Tick it when you finish' : `From your teacher, for ${dayWord(t.due_on, today)}` }
  if (t.kind === 'own' && t.bank) {
    const n = t.pages.length
    const did = t.pages.filter((p) => p.done).length
    const by = when(t.due_at, today)
    const some = n > 1 ? `${did} of ${n} done` : ''
    return { name: pagesName(t.pages), info: t.done ? 'Finished' : t.missed ? `Late, it was for ${by}. ${some ? `${some}, you` : 'You'} can still finish it` : some ? `${some}, before ${by}` : `Before ${by}` }
  }
  if (t.kind === 'own') return { name: t.title, info: t.scope === 'today' ? 'Today' : 'This week' }
  const title = String(t.item?.title || '').replace(/^(mr\.?\s*ikromov'?s ielts|ielts with mr\.? ikromov)\s*[·—–-]\s*/i, '').replace(/^Vocabulary for IELTS( Advanced)?\s*·\s*/i, '').replace(/\s*·\s*/g, ', ')
  if (t.kind === 'weak') return { name: `Practise ${typeLabel(t.item?.question_type)}`, info: t.done ? 'Finished' : 'You lose the most marks here' }
  if (t.kind === 'vocabulary') return { name: `Vocabulary ${title}`, info: t.done ? 'Finished' : 'New words for this week' }
  return { name: `Reading: ${title}`, info: t.done ? 'Finished' : 'One passage in the Practice Bank' }
}

/** Missed first, then the nearest deadline (an Intensive lesson is for today), finished ones last. */
export function sortMust(list, today) {
  const rank = (t) => (t.done ? 2 : t.missed ? 0 : 1)
  const at = (t) => (t.due_at ? Date.parse(t.due_at) : t.kind === 'intensive' ? Date.parse(`${today}T23:59:59+05:00`) : Infinity)
  return [...list].sort((a, b) => rank(a) - rank(b) || (at(a) === at(b) ? 0 : at(a) - at(b)))
}
