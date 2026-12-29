// practice-ai-check (29 Dec 2026, migration_175)
// AI checking for the practice pages, paid with the student's daily AI stars (6 a day).
// A thin door in front of ai-grading's 'practice_check' action, so the practice pages have
// one stable name. The caller's own sign-in is passed on; ai-grading checks it, takes the star,
// marks the answer and gives the star back if marking fails.
//
// Body: { kind: 'task1' | 'task2' | 'speaking', part?: 1|2|3, source, prompt, text?, audio? (data URL),
//         image_url? (data URL, Task 1), sample? (model answer, up to 6000 chars), secs? }
// Returns: { ok: true, stars_left, result } | { ok: false, error: 'no_stars' | 'bad_input' | 'ai_failed', ... }
//
// Deploy: npx supabase functions deploy practice-ai-check --project-ref grdfwleehlgoooizyowz

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  const auth = req.headers.get('Authorization')
  if (!auth) return new Response(JSON.stringify({ ok: false, error: 'bad_input', message: 'Sign in first.' }), { status: 401, headers: { ...CORS, 'Content-Type': 'application/json' } })
  const body = await req.json().catch(() => ({}))
  const res = await fetch(`${Deno.env.get('SUPABASE_URL')}/functions/v1/ai-grading`, {
    method: 'POST',
    headers: { Authorization: auth, apikey: Deno.env.get('SUPABASE_ANON_KEY') || '', 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...body, action: 'practice_check' }),
  })
  return new Response(await res.text(), { status: res.status, headers: { ...CORS, 'Content-Type': 'application/json' } })
})
