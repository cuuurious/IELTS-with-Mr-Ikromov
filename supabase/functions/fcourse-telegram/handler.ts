// Telegram webhook: the student presses "Connect Telegram" on the site, Telegram opens t.me/<bot>?start=<token>,
// and the bot receives "/start <token>". We link the chat to the student with the one-time token.
export type Deps = {
  secret: string                                   // TELEGRAM_WEBHOOK_SECRET (set with setWebhook secret_token)
  link: (token: string, chat: number) => Promise<string | null>   // rpc fcourse_telegram_link
  send: (chat: number, text: string) => Promise<void>
}
export async function handle(req: { headers: (n: string) => string | null; json: () => Promise<any> }, d: Deps): Promise<{ status: number; body: string }> {
  if (!d.secret || req.headers('x-telegram-bot-api-secret-token') !== d.secret) return { status: 401, body: 'no' }
  let upd: any
  try { upd = await req.json() } catch { return { status: 400, body: 'bad json' } }
  const m = upd?.message
  const chat = m?.chat?.id
  const text = String(m?.text || '').trim()
  if (typeof chat !== 'number' || m?.chat?.type !== 'private') return { status: 200, body: 'ignored' }
  const mm = /^\/start(?:@\w+)?\s+([A-Za-z0-9_-]{16,64})$/.exec(text)
  if (!mm) {
    await d.send(chat, 'Hello! To get reminders, open ieltswithmrikromov.com, go to Foundation course → My progress and press “Connect Telegram”.')
    return { status: 200, body: 'help' }
  }
  const student = await d.link(mm[1], chat)
  await d.send(chat, student
    ? 'Connected ✅ You will get a message when a new lesson opens, before a deadline, and if a lesson is Late.'
    : 'This link has expired or was already used. Press “Connect Telegram” on the site again.')
  return { status: 200, body: student ? 'linked' : 'expired' }
}
