import { supabase } from './supabaseClient'

/**
 * Class-screen slideshows (teacher only). One self-contained HTML file per lesson:
 * private bucket "fcourse", path lesson-NN/deck-class.html (names starting "deck" are teacher-only by the storage rule).
 * The file is fetched with the teacher's login and opened in its own browser tab from a blob: address, so that
 * keys, full screen (F) and the teacher window (W) all work. Keep the site tab open while teaching:
 * the teacher window is opened from the same blob address.
 */
export const classDeckPath = (n) => `lesson-${String(n).padStart(2, '0')}/deck-class.html`

/*
 * The deck remembers its last slide in localStorage under "cs:" + its <title>, and because the blob page shares
 * this site's origin, that memory is shared by every group. Keep it for a reopen during the same lesson (tab
 * closed by mistake), but start from slide 1 when the lesson was last opened more than 3 hours ago, so the next
 * group does not start on the previous group's last slide.
 */
function forgetOldPlace(n, html) {
  try {
    const title = (/<title>([\s\S]*?)<\/title>/i.exec(html)?.[1] || '').trim()
    const stampKey = `cs-opened:${n}`
    const last = Number(localStorage.getItem(stampKey) || 0)
    if (title && Date.now() - last > 3 * 3600 * 1000) localStorage.removeItem(`cs:${title}`)
    localStorage.setItem(stampKey, String(Date.now()))
  } catch { /* storage blocked: the deck simply resumes where it was */ }
}

export async function openClassDeck(n) {
  // Open the tab first (inside the click), fill it afterwards, so the pop-up blocker lets it through.
  const w = window.open('about:blank', '_blank')
  // Pop-up blocked: stop here. Opening the deck in this tab instead would throw the site away, and the
  // blob address (and with it the teacher window and refresh) dies with the page that made it.
  if (!w) return { ok: false, message: 'the browser blocked the new tab. Allow pop-ups for this site and press the button again' }
  w.document.title = `Lesson ${n} class screen…`
  try {
    const { data, error } = await supabase.storage.from('fcourse').download(classDeckPath(n))
    if (error || !data) throw new Error(error?.message || 'file not found')
    const html = await data.text()
    forgetOldPlace(n, html)
    const url = URL.createObjectURL(new Blob([html], { type: 'text/html;charset=utf-8' }))
    if (!w.closed) w.location.href = url
    else return { ok: false, message: 'the new tab was closed before the deck loaded' }
    return { ok: true }
  } catch (e) {
    if (w && !w.closed) w.close()
    return { ok: false, message: e?.message || 'try again' }
  }
}
