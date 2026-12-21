import { createClient } from 'npm:@supabase/supabase-js@2'
import { run } from './handler.ts'
// Deploy: npx supabase functions deploy fcourse-cleanup --no-verify-jwt --project-ref grdfwleehlgoooizyowz
// Secret: CRON_SECRET. Schedule once a day with the header x-cron-secret.
const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
Deno.serve(async (req) => {
  const r = await run({
    secret: Deno.env.get('CRON_SECRET') || '',
    headerSecret: req.headers.get('x-cron-secret'),
    expired: async () => { const { data, error } = await admin.rpc('fcourse_expired_recordings'); if (error) throw new Error(error.message); return (data || []).map((x: any) => x.path) },
    remove: async (paths) => { const { data, error } = await admin.storage.from('fcourse-rec').remove(paths); if (error) throw new Error(error.message); return (data || []).map((x: any) => x.name) },
    forget: async (paths) => { const { data, error } = await admin.rpc('fcourse_forget_recordings', { p_paths: paths }); if (error) throw new Error(error.message); return data || 0 },
  })
  return new Response(JSON.stringify(r), { status: r.status, headers: { 'content-type': 'application/json' } })
})
