// Monthly payments (migration_260). Words and dates only, so they can be tested without a browser.
// The server decides what a student sees; this file turns it into sentences.

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

// 'YYYY-MM-DD' is a calendar day in Tashkent: read it as UTC so no device time zone can move it.
const parts = (iso) => {
  const d = new Date(`${String(iso).slice(0, 10)}T00:00:00Z`)
  return { dow: d.getUTCDay(), day: d.getUTCDate(), month: d.getUTCMonth(), year: d.getUTCFullYear() }
}
export const longDay = (iso) => { const p = parts(iso); return `${DAYS[p.dow]}, ${p.day} ${MONTHS[p.month]}` }
export const dayMonth = (iso) => { const p = parts(iso); return `${p.day} ${MONTHS[p.month]}` }
export const shortDay = (iso) => { const p = parts(iso); return `${DAYS[p.dow].slice(0, 3)} ${p.day}` }
export const monthName = (iso) => MONTHS[parts(iso).month]
export const monthYear = (iso) => `${monthName(iso)} ${parts(iso).year}`
export const addMonths = (iso, n) => {
  const p = parts(iso)
  return new Date(Date.UTC(p.year, p.month + n, 1)).toISOString().slice(0, 10)
}
export const slotText = (slots = []) => {
  const names = ['', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
  const times = [...new Set(slots.map((s) => s.time))]
  return times.length === 1
    ? `${slots.map((s) => names[s.dow]).join(', ')} · ${times[0]}`
    : slots.map((s) => `${names[s.dow]} ${s.time}`).join(', ')
}

// [before, bold, after]
export function bannerText(s) {
  const month = monthName(s.month)
  if (s.mode === 'due') {
    return s.new
      ? ['Dear student, we hope you have enjoyed your first lessons with us. Your payment is due ', `today, ${longDay(s.due)}`, '. Kindly visit the centre cashier so that we can continue together.']
      : [`Dear student, your ${month} payment is due `, `today, ${longDay(s.due)}`, '. Kindly visit the centre cashier so that we can continue together.']
  }
  if (s.mode === 'overdue') {
    return ['Dear student, your payment was due on ', longDay(s.due), ' and has not yet been recorded. Kindly visit the centre cashier so that we can continue together.']
  }
  return s.new
    ? ['Dear student, we would be glad to see you at the centre cashier by ', longDay(s.due), ', so that we can continue together.']
    : [`Dear student, we are delighted to have you with us and look forward to continuing together. Kindly settle your ${month} payment at the centre cashier by `, longDay(s.due), '.']
}

export const isBanner = (s) => ['banner', 'due', 'overdue'].includes(s?.mode)

// What a teacher sees next to a name.
export function rowStatus(r, pausing) {
  if (r.free) return { key: 'free', label: 'Studies free' }
  if (r.paid) return { key: 'paid', label: 'Paid' }
  if (!r.plan) return { key: 'skip', label: 'Not asked this month' }
  if (r.plan.new && (r.mode === 'none' || r.mode === 'banner')) return { key: 'welcome', label: 'Welcome lessons' }
  if (r.mode === 'paused') return { key: 'paused', label: pausing ? 'Site paused' : 'Would be paused' }
  if (r.lessons) return { key: 'extended', label: `Extended · +${r.lessons} ${r.lessons === 1 ? 'lesson' : 'lessons'}` }
  if (r.mode === 'popup') return { key: 'popup', label: 'Not paid · pop-up' }
  return { key: 'unpaid', label: 'Not paid' }
}

export function tally(rows, pausing) {
  const c = { all: rows.length, paid: 0, unpaid: 0, welcome: 0, extended: 0, paused: 0, other: 0 }
  for (const r of rows) {
    const k = rowStatus(r, pausing).key
    if (k === 'free' || k === 'skip') c.other += 1
    else if (k === 'paid' || k === 'welcome') c[k] += 1
    else {
      c.unpaid += 1
      if (k === 'paused') c.paused += 1
      if (k === 'extended') c.extended += 1
    }
  }
  return c
}
