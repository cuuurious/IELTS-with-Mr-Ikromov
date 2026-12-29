// password-reset-link (29 Dec 2026, migration_180): sends the "choose a new password" email for a username or
// email WITHOUT ever showing the visitor the full email address. Answers only { status, masked }.
// Deploy with --no-verify-jwt: it is used before signing in.
import { createClient } from 'npm:@supabase/supabase-js@2'

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...CORS, 'Content-Type': 'application/json' } })

export const mask = (email: string) => {
  const [name, domain] = email.split('@')
  if (!domain) return '***'
  return `${name.slice(0, 1)}${'*'.repeat(Math.max(2, Math.min(6, name.length - 1)))}@${domain}`
}

export async function handle(req: Request, env: (k: string) => string | undefined, make = createClient): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  if (req.method !== 'POST') return json({ status: 'error', message: 'POST only' }, 405)
  let login = ''
  try { login = String((await req.json())?.login || '').trim().toLowerCase() } catch { /* empty body */ }
  if (!login || login.length > 120) return json({ status: 'none' })

  const url = env('SUPABASE_URL')!, service = env('SUPABASE_SERVICE_ROLE_KEY')!, anon = env('SUPABASE_ANON_KEY')!
  const admin = make(url, service, { auth: { persistSession: false } })
  const { data: target, error } = await admin.rpc('password_reset_target', { p_login: login })
  if (error) return json({ status: 'error', message: 'Could not look up the account. Please try again.' }, 500)
  if (!target) return json({ status: 'none' })
  if (target === 'no-email') return json({ status: 'no-email' })

  const pub = make(url, anon, { auth: { persistSession: false } })
  const { error: sendError } = await pub.auth.resetPasswordForEmail(String(target), { redirectTo: 'https://ieltswithmrikromov.com/reset-password' })
  if (sendError) {
    const m = String(sendError.message || '')
    if (/only request this after|rate limit/i.test(m)) return json({ status: 'wait', masked: mask(String(target)) })
    return json({ status: 'error', message: 'Could not send the email. Please try again in a minute.' }, 500)
  }
  return json({ status: 'sent', masked: mask(String(target)) })
}

if (import.meta.main) Deno.serve((req) => handle(req, (k) => Deno.env.get(k)))
