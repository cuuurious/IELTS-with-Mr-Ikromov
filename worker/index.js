/*
 * MISSING SCRIPT FILES (2026-12-23). The site is a single-page app, so any unknown address gets index.html. That is right
 * for pages like /app, but wrong for /assets/*.js: right after a push, a phone that still runs the old version (or reaches
 * a Cloudflare edge before the new files arrive) asks for a script file that is not there, gets the HTML page instead,
 * and the browser keeps that wrong copy for 4 hours ("Couldn't load this page" until then).
 * Cloudflare runs this only for /assets/* (wrangler.jsonc "run_worker_first"). Real files pass through untouched; a
 * missing one gets a plain 404 that is never cached, so the site's automatic reload fixes it a moment later.
 */
export default {
  async fetch(request, env) {
    const res = await env.ASSETS.fetch(request)
    const type = res.headers.get('content-type') || ''
    if (res.ok && type.includes('text/html')) {
      return new Response('Not found', {
        status: 404,
        headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' },
      })
    }
    return res
  },
}
