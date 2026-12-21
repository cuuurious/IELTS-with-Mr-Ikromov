// Runs every 15 minutes (cron). Sends each reminder once (fcourse_reminder_mark remembers it).
export type Due = { student_id: string; chat_id: number; kind: 'opened' | 'due_soon' | 'late'; lesson: number; title: string; at: string | null }
export type Deps = {
  secret: string
  headerSecret: string | null
  due: () => Promise<Due[]>
  mark: (student: string, lesson: number, kind: string) => Promise<void>
  send: (chat: number, text: string) => Promise<boolean>
}
const when = (iso: string | null) => (iso ? new Date(iso).toLocaleString('en-GB', { timeZone: 'Asia/Tashkent', weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '')
export const textFor = (r: Due) =>
  r.kind === 'opened' ? `📘 Lesson ${r.lesson} is open: ${r.title}. Class page and Workbook are ready.`
  : r.kind === 'due_soon' ? `⏰ Lesson ${r.lesson} (${r.title}) is due ${when(r.at)}. Finish it on time to keep your points.`
  : `⚠️ Lesson ${r.lesson} (${r.title}) is Late. You can still finish it, but it gives 0 points. The next lesson is open now.`
export async function run(d: Deps): Promise<{ status: number; sent: number; failed: number }> {
  if (!d.secret || d.headerSecret !== d.secret) return { status: 401, sent: 0, failed: 0 }
  let sent = 0, failed = 0
  for (const r of await d.due()) {
    let ok = false
    try { ok = await d.send(r.chat_id, textFor(r)) } catch { ok = false }
    if (ok) { await d.mark(r.student_id, r.lesson, r.kind); sent++ } else failed++   // not marked: tried again at the next run
  }
  return { status: 200, sent, failed }
}
