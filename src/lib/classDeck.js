import { supabase } from './supabaseClient'

/**
 * Class-screen slideshows (teacher only). One self-contained HTML file per lesson:
 * private bucket "fcourse", path lesson-NN/deck-class.html (names starting "deck" are teacher-only by the storage rule).
 * The file is fetched with the teacher's login and shown INSIDE the site (Jasur, 1 Jan 2027: "i want it to be opened
 * inside the website"): a full-page layer with a Back bar on top and the deck in a frame below it, loaded from a
 * blob: address of this site. The deck's own keys still work there: arrows, F (full screen, allowed on the frame) and
 * W (the teacher window, which opens from the same blob address and talks to the frame).
 */
export const classDeckPath = (n) => `lesson-${String(n).padStart(2, '0')}/deck-class.html`

/*
 * The deck remembers its last slide in localStorage under "cs:" + its <title>, and because the blob page shares
 * this site's origin, that memory is shared by every group. Keep it for a reopen during the same lesson (deck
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

let open = null // the layer on screen now, if any

function closeDeck() {
  if (!open) return
  const { layer, url, overflow, onKey } = open
  open = null
  document.removeEventListener('keydown', onKey, true)
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {})
  layer.remove()
  document.body.style.overflow = overflow
  // Give a teacher window a moment to notice, then free the file.
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function button(text, onClick, main) {
  const b = document.createElement('button')
  b.type = 'button'
  b.textContent = text
  b.onclick = onClick
  b.style.cssText = `height:40px;padding:0 16px;border:0;border-radius:12px;font:800 15px/1 Inter,system-ui,sans-serif;cursor:pointer;flex:none;${
    main ? 'background:#ffffff;color:#17213a' : 'background:rgba(255,255,255,.16);color:#ffffff'}`
  return b
}

function showDeck(n, url) {
  closeDeck()
  const layer = document.createElement('div')
  layer.setAttribute('role', 'dialog')
  layer.setAttribute('aria-label', `Lesson ${n} class screen`)
  layer.style.cssText = 'position:fixed;inset:0;z-index:2147483000;display:flex;flex-direction:column;background:#0f1a33'

  const bar = document.createElement('div')
  bar.style.cssText = 'display:flex;align-items:center;gap:12px;padding:8px 12px;background:linear-gradient(90deg,#2456b0,#1f8f95);color:#fff;flex:none'
  const back = button('← Back to the site', closeDeck, true)
  const title = document.createElement('div')
  title.style.cssText = 'flex:1;min-width:0;font:800 16px/1.2 Inter,system-ui,sans-serif;white-space:nowrap;overflow:hidden;text-overflow:ellipsis'
  title.textContent = `Lesson ${n}: class screen`
  const hint = document.createElement('div')
  hint.style.cssText = 'font:600 13px/1.2 Inter,system-ui,sans-serif;opacity:.85;white-space:nowrap'
  hint.textContent = 'Arrows move the slides. W opens the teacher window. Esc goes back.'
  if (window.innerWidth < 760) hint.style.display = 'none'

  const frame = document.createElement('iframe')
  frame.title = `Lesson ${n} class screen`
  frame.src = url
  frame.allow = 'fullscreen; autoplay'
  frame.allowFullscreen = true
  frame.style.cssText = 'flex:1;width:100%;border:0;background:#fff'
  frame.onload = () => {
    try {
      frame.contentWindow.focus()
      // Escape inside the deck goes back to the site, unless the deck has its own menu, blank screen or picture open
      // (Escape closes those first, as before). In full screen the browser uses Escape to leave full screen.
      frame.contentWindow.addEventListener('keydown', (e) => {
        if (e.key !== 'Escape' || document.fullscreenElement) return
        const d = frame.contentDocument
        const busy = ['menu', 'blank', 'ov'].some((id) => {
          const el = d?.getElementById(id)
          if (!el) return false
          const s = frame.contentWindow.getComputedStyle(el)
          return s.display !== 'none' && s.visibility !== 'hidden' && Number(s.opacity) > 0 && el.getClientRects().length > 0
        })
        if (!busy) closeDeck()
      }, true)
    } catch { frame.focus() }
  }

  const full = button('Full screen', () => { (frame.requestFullscreen?.() || Promise.resolve()).catch(() => {}); frame.focus() })
  bar.append(back, title, hint, full)
  layer.append(bar, frame)

  const onKey = (e) => { if (e.key === 'Escape' && !document.fullscreenElement) closeDeck() }
  document.addEventListener('keydown', onKey, true)
  open = { layer, url, overflow: document.body.style.overflow, onKey }
  document.body.style.overflow = 'hidden'
  document.body.appendChild(layer)
}

// Each deck is downloaded once per visit: the big cover on the Class screen and the deck itself share it,
// so the deck opens at once after its cover has shown (1 Jan 2027).
const cache = new Map()
export function classDeckHtml(n) {
  if (!cache.has(n)) {
    const p = supabase.storage.from('fcourse').download(classDeckPath(n)).then(({ data, error }) => {
      if (error || !data) throw new Error(error?.message || 'file not found')
      return data.text()
    })
    p.catch(() => cache.delete(n))
    cache.set(n, p)
  }
  return cache.get(n)
}

export async function openClassDeck(n) {
  try {
    const html = await classDeckHtml(n)
    forgetOldPlace(n, html)
    showDeck(n, URL.createObjectURL(new Blob([html], { type: 'text/html;charset=utf-8' })))
    return { ok: true }
  } catch (e) {
    return { ok: false, message: e?.message || 'try again' }
  }
}

export { closeDeck as closeClassDeck }
