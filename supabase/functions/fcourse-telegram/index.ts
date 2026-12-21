import { createClient } from 'npm:@supabase/supabase-js@2'
import { handle } from './handler.ts'
// Deploy: npx supabase functions deploy fcourse-telegram --no-verify-jwt --project-ref grdfwleehlgoooizyowz
// Secrets: TELEGRAM_BOT_TOKEN, TELEGRAM_WEBHOOK_SECRET (any long random text). Then tell Telegram:
//   https://api.telegram.org/bot<TOKEN>/setWebhook?url=https://grdfwleehlgoooizyowz.supabase.co/functions/v1/fcourse-telegram&secret_token=<TELEGRAM_WEBHOOK_SECRET>
const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
const bot = Deno.env.get('TELEGRAM_BOT_TOKEN') || ''
Deno.serve(async (req) => {
  const r = await handle({ headers: (n) => req.headers.get(n), json: () => req.json() }, {
    secret: Deno.env.get('TELEGRAM_WEBHOOK_SECRET') || '',
    link: async (token, chat) => {
      const { data, error } = await admin.rpc('fcourse_telegram_link', { p_token: token, p_chat: chat })
      if (error) throw new Error(error.message)
      return data
    },
    send: async (chat, text) => {
      await fetch(`https://api.telegram.org/bot${bot}/sendMessage`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ chat_id: chat, text }) })
    },
  })
  return new Response(r.body, { status: r.status })
})
