import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

if (!supabaseUrl || !supabaseAnonKey) {
  console.warn(
    'Missing Supabase env vars. Copy .env.example to .env and fill in your project URL + anon key.'
  )
}

/*
 * On phones (Samsung in particular) a tab can get reloaded or killed by
 * the OS's memory/battery management at literally any moment — including
 * right in the middle of a small write, like flipping a homework
 * submission's status to "done". When that happens mid-request, the
 * browser normally cancels the fetch outright, so the write never
 * reaches the server: the student sees their files were uploaded fine,
 * taps Submit, the app reloads, and the submission is still stuck on
 * "not yet" because that one request never landed.
 *
 * `fetch`'s `keepalive` option exists for exactly this situation — "let
 * this request finish even though the page is going away" (it's the
 * same mechanism behind navigator.sendBeacon). BUT it has a sharp edge
 * that bit us: Chrome caps ALL of a page's *combined* in-flight
 * keepalive requests at 64KB total — not per request. An earlier
 * version of this turned keepalive on for every small write across the
 * whole app (auth included), and once enough of those piled up, some
 * completely unrelated request — signing in, for instance — started
 * failing outright with "TypeError: Failed to fetch". That's a much
 * worse bug than the one this was trying to fix.
 *
 * So this now only touches the handful of writes that actually need to
 * survive a mid-request reload: finishing a homework submission,
 * recording its completion, and sending a chat message. Everything
 * else — auth, reads, every other write — gets a completely normal
 * fetch, so there's no realistic way to bump into that 64KB cap.
 */
const KEEPALIVE_MAX_BODY_BYTES = 60000

const KEEPALIVE_PATH_PATTERNS = [
  '/rest/v1/submissions',
  '/rest/v1/homework_completions',
  '/rest/v1/messages',
  '/rest/v1/group_messages',
]

function reliableFetch(input, init = {}) {
  try {
    const method = String(init?.method || 'GET').toUpperCase()

    const url =
      typeof input === 'string'
        ? input
        : input?.url || ''

    const isTargetWrite =
      (method === 'POST' || method === 'PATCH') &&
      KEEPALIVE_PATH_PATTERNS.some((path) => url.includes(path))

    const body = init?.body
    const bodySize =
      typeof body === 'string'
        ? body.length
        : body?.byteLength || body?.size || 0

    if (
      isTargetWrite &&
      !init.keepalive &&
      bodySize > 0 &&
      bodySize < KEEPALIVE_MAX_BODY_BYTES
    ) {
      return fetch(input, { ...init, keepalive: true })
    }
  } catch {
    // If anything above goes wrong, fall through to a completely normal
    // fetch below rather than risk breaking the request.
  }

  return fetch(input, init)
}

/*
 * WRONG PHONE/PC CLOCK (2026-11-09). The server says when a sign-in token
 * runs out as an exact time ("expires_at"). On a device whose clock is
 * an hour or more fast, that time is already in the past the moment the
 * token arrives, so the site renewed the token every ~30 seconds for
 * hours (some students: 1,000+ renewals a morning) until the renewals
 * tripped over each other and the student was thrown out. Here the
 * end time is re-counted from this device's own clock (now + the
 * token's lifetime), so a wrong clock no longer matters.
 */
// CONNECTION WATCH (2026-11-11): students said the site "logs out and
// doesn't work for ~10 minutes", but the server saw nothing wrong — the
// requests weren't reaching it. When requests to the database start
// failing and later get through again, this tells the error reporter how
// long the gap was, so the Errors page shows it.
let downSince = 0
// 2026-12-23: 1,615 such reports a week, nearly all from phones that went to sleep (or switched to another app) with the
// site open: the browser stops the requests, they "fail", and the gap lasts until the student comes back. Those are not
// outages, and they buried the real errors on the Errors page. A gap during which the page was hidden is marked
// "hidden", and the error reporter skips it (the event itself still fires, because sign-in retries listen for it).
let lastHiddenAt = 0
try {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') lastHiddenAt = Date.now()
  })
} catch {
  /* no document (never in the browser) */
}

// IKROCOINS (2 Jan 2027): after anything was saved, tell the page, so the purse can look if coins came in (coinPurse.js).
function tellSaved(input, init, res) {
  try {
    const url = typeof input === 'string' ? input : input?.url || ''
    const method = String(init?.method || 'GET').toUpperCase()
    if (!res.ok || method === 'GET' || method === 'HEAD') return
    if (!/\/(rest|functions)\/v1\//.test(url) || /\/rpc\/my_coins|\/v1\/(group_)?messages/.test(url)) return
    window.dispatchEvent(new CustomEvent('ielts-saved'))
  } catch {
    /* never in the way of the request itself */
  }
}

async function clockSafeFetch(input, init) {
  let res
  try {
    res = await reliableFetch(input, init)
  } catch (err) {
    if (err?.name !== 'AbortError' && !downSince) downSince = Date.now()
    throw err
  }
  tellSaved(input, init, res)
  if (downSince) {
    const seconds = Math.round((Date.now() - downSince) / 1000)
    const wasHidden = lastHiddenAt >= downSince - 5000 || document.visibilityState === 'hidden'
    downSince = 0
    if (seconds >= 20) {
      try {
        window.dispatchEvent(new CustomEvent('ielts-connection-restored', { detail: { seconds, online: navigator.onLine, hidden: wasHidden } }))
      } catch {
        /* ignore */
      }
    }
  }
  try {
    const url = typeof input === 'string' ? input : input?.url || ''
    if (!res.ok || !url.includes('/auth/v1/token')) return res
    const data = await res.clone().json()
    if (!data || typeof data.expires_in !== 'number') return res
    data.expires_at = Math.floor(Date.now() / 1000) + data.expires_in
    return new Response(JSON.stringify(data), {
      status: res.status,
      statusText: res.statusText,
      headers: { 'Content-Type': 'application/json' },
    })
  } catch {
    return res
  }
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  global: { fetch: clockSafeFetch },
})

// We authenticate with Supabase's email/password auth, but students and the
// teacher only ever type a "username". This turns a username into a stable,
// fake-but-valid email address for the auth layer.
export const usernameToEmail = (username) =>
  `${username.trim().toLowerCase().replace(/[^a-z0-9_.-]/g, '')}@users.ielts-mrikromov.app`
