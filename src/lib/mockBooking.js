// Shared helpers for mock registration (migration 210).
// Every time is shown in Tashkent time, whatever the device is set to.
const TZ = 'Asia/Tashkent'
const fmt = (iso, o) => new Intl.DateTimeFormat('en-GB', { timeZone: TZ, ...o }).format(new Date(iso))

export const timeOf = (iso) => fmt(iso, { hour: '2-digit', minute: '2-digit', hour12: false })
export const dayOf = (iso) => fmt(iso, { weekday: 'long', day: 'numeric', month: 'long' })
export const shortDayOf = (iso) => fmt(iso, { weekday: 'short', day: 'numeric', month: 'short' })
export const whenOf = (iso) => `${shortDayOf(iso)}, ${timeOf(iso)}`
export const dayKeyOf = (iso) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(new Date(iso))
export const todayKey = () => dayKeyOf(Date.now())

// Tashkent has no summer time, so the offset is always +05:00.
export const tashkentIso = (day, time) => new Date(`${day}T${time}:00+05:00`).toISOString()
export const addDays = (day, n) => dayKeyOf(new Date(`${day}T12:00:00+05:00`).getTime() + n * 86400000)

export const money = (n) => (Number(n) === 0 ? 'Free' : `${String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} so’m`)

export const groupByDay = (rows, key) => {
  const map = new Map()
  rows.forEach((r) => {
    const k = dayKeyOf(r[key])
    if (!map.has(k)) map.set(k, [])
    map.get(k).push(r)
  })
  return [...map.entries()]
}

export const countdown = (ms) => {
  const s = Math.max(0, Math.floor(ms / 1000))
  const d = Math.floor(s / 86400)
  const h = Math.floor((s % 86400) / 3600)
  const m = Math.floor((s % 3600) / 60)
  if (d > 0) return `${d} day${d === 1 ? '' : 's'} ${h} h`
  return [h, m, s % 60].map((x) => String(x).padStart(2, '0')).join(':')
}

// Same window the server checks: the main exam takes about 3 hours and
// Speaking is at most 7 days before or after it.
export const speakingFits = (mainIso, slot) => {
  const main = new Date(mainIso).getTime()
  const s = new Date(slot.starts_at).getTime()
  const overlaps = s < main + 180 * 60000 && s + slot.duration_minutes * 60000 > main
  return !overlaps && Math.abs(s - main) <= 7.5 * 86400000
}

export const STATUS = {
  awaiting_payment: { label: 'Waiting for payment', cls: 'bg-saffron/20 text-paper' },
  confirmed: { label: 'Booked', cls: 'bg-reading-tint text-reading' },
  started: { label: 'In progress', cls: 'bg-saffron/20 text-paper' },
  finished: { label: 'Finished', cls: 'bg-panel-2 text-paper-dim' },
  missed: { label: 'Missed', cls: 'bg-urgent-tint text-coral' },
  rejected: { label: 'Receipt refused', cls: 'bg-urgent-tint text-coral' },
  cancelled: { label: 'Cancelled', cls: 'bg-panel-2 text-mist' },
  expired: { label: 'Not paid', cls: 'bg-panel-2 text-mist' },
}
