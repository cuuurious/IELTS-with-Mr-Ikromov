// Shared by the Parent SMS page (split out of ParentSms.jsx, 2 Jan 2027).
const PLACEHOLDERS = [
  { key: '{student}', label: 'Student name' },
  { key: '{homework}', label: 'Homework titles' },
  { key: '{count}', label: 'How many' },
  { key: '{date}', label: 'Deadline date' },
  { key: '{group}', label: 'Group' },
]

const SAMPLE = {
  '{student}': 'Aliyev Vali',
  '{homework}': 'Writing Task 2, Reading Passage 1',
  '{count}': '2',
  '{date}': '18.10.2026',
  '{group}': 'Group 71',
}

export const fillSample = (template) => PLACEHOLDERS.reduce((t, p) => t.replaceAll(p.key, SAMPLE[p.key]), template || '').trim()

// 160 Latin letters fit one SMS (153 per part when longer); Cyrillic 70 (67 per part).
const GSM = /^[A-Za-z0-9 @£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ!"#¤%&'()*+,\-./:;<=>?¡ÄÖÑÜ§¿äöñüà^{}\\[~\]|€‘’ʻʼ`]*$/
export function smsParts(text) {
  const latin = GSM.test(text)
  const one = latin ? 160 : 70
  const many = latin ? 153 : 67
  const n = text.length
  return { latin, length: n, parts: n === 0 ? 0 : n <= one ? 1 : Math.ceil(n / many), limit: n <= one ? one : many * Math.ceil(n / many) }
}

// Shows 998901234567 as +998 90 123 45 67.
export function prettyPhone(digits) {
  const d = String(digits || '').replace(/\D/g, '')
  if (d.length !== 12) return digits || ''
  return `+${d.slice(0, 3)} ${d.slice(3, 5)} ${d.slice(5, 8)} ${d.slice(8, 10)} ${d.slice(10)}`
}

// Accepts "+998 90 123-45-67", "90 123 45 67", "998901234567" …
export function parsePhone(raw) {
  let d = String(raw || '').replace(/\D/g, '')
  if (d.length === 9) d = '998' + d
  return /^998\d{9}$/.test(d) ? d : null
}

export async function fnErrorMessage(error, data) {
  if (data?.error) return data.error
  try {
    const body = await error?.context?.json?.()
    if (body?.error) return body.error
  } catch {
    /* ignore */
  }
  return error?.message || 'Something went wrong.'
}

export const card = 'rounded-[20px] border border-line bg-panel'
export const sectionTitle = 'font-brand text-[17px] font-semibold text-brass'

export const PRICE_PER_SMS = 160 // so'm, the price Eskiz showed on 2 Jan 2027

