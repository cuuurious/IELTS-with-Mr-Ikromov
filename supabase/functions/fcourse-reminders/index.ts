import { createClient } from 'npm:@supabase/supabase-js@2'
import { run } from './handler.ts'
// Deploy: npx supabase functions deploy fcourse-reminders --no-verify-jwt --project-ref grdfwleehlgoooizyowz
// Secrets: TELEGRAM_BOT_TOKEN, CRON_SECRET. Schedule it every 15 minutes (Supabase Dashboard → Integrations → Cron, or pg_cron + pg_net)
// with the header  x-cron-secret: <CRON_SECRET>.
const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
const bot = Deno.env.get('TELEGRAM_BOT_TOKEN') || ''
Deno.serve(async (req) => {
  const r = await run({
    secret: Deno.env.get('CRON_SECRET') || '',
    headerSecret: req.headers.get('x-cron-secret'),
    due: async () => { const { data, error } = await admin.rpc('fcourse_reminders_due'); if (error) throw new Error(error.message); return data || [] },
    mark: async (student, lesson, kind) => { await admin.rpc('fcourse_reminder_mark', { p_student: student, p_lesson: lesson, p_kind: kind }) },
    send: async (chat, text) => (await fetch(`https://api.telegram.org/bot${bot}/sendMessage`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ chat_id: chat, text }) })).ok,
  })
  return new Response(JSON.stringify(r), { status: r.status, headers: { 'content-type': 'application/json' } })
})
