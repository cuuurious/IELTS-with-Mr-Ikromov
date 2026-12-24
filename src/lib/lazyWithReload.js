import { lazy } from 'react'

/*
 * React.lazy() with one safety net (2026-09-30).
 *
 * Splitting the app into separate downloads means a browser that still
 * has the OLD version open can ask for a piece that no longer exists
 * right after a new version is deployed ("Failed to fetch dynamically
 * imported module"). Instead of showing a broken screen, reload the page
 * once so it picks up the new version. The sessionStorage flag stops it
 * from ever reload-looping if something else is wrong.
 */
const FLAG = 'ielts:chunkReloaded'

/*
 * 2026-12-23: a reload alone was not enough. During a push, Cloudflare answers a script file that is not there yet with
 * the home page (status 200), and a browser without the site's helper (sw.js) keeps that wrong copy for 4 hours, so the
 * reload loads the same broken copy and shows "Couldn't load this page". Before reloading, every script and style file
 * this page asked for is fetched again past the browser's copy (cache: 'reload'), which replaces any wrong copy.
 * Only runs after a failure, so normal visits download nothing extra.
 */
export async function refreshAssetCopies() {
  try {
    const urls = new Set()
    for (const e of performance.getEntriesByType('resource')) {
      if (e.name.startsWith(`${location.origin}/assets/`)) urls.add(e.name.split('#')[0])
    }
    document.querySelectorAll('script[src*="/assets/"], link[href*="/assets/"]').forEach((el) => {
      urls.add(new URL(el.getAttribute('src') || el.getAttribute('href'), location.href).href)
    })
    await Promise.race([
      Promise.all([...urls].slice(0, 200).map((u) => fetch(u, { cache: 'reload' }).catch(() => null))),
      new Promise((r) => setTimeout(r, 8000)),
    ])
  } catch {
    // best effort: the reload still happens
  }
}

export function lazyWithReload(factory) {
  return lazy(async () => {
    try {
      const mod = await factory()
      try {
        window.sessionStorage.removeItem(FLAG)
      } catch {
        // storage unavailable — nothing to clear
      }
      return mod
    } catch (err) {
      let alreadyReloaded = false
      try {
        alreadyReloaded = window.sessionStorage.getItem(FLAG) === '1'
        if (!alreadyReloaded) window.sessionStorage.setItem(FLAG, '1')
      } catch {
        alreadyReloaded = true
      }
      if (!alreadyReloaded) {
        await refreshAssetCopies()
        window.location.reload()
        // Never resolves — the page is reloading.
        return new Promise(() => {})
      }
      throw err
    }
  })
}
