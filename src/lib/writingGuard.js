/*
 * WRITING GUARD (2027-01-01, Jasur: students pasted AI essays). Put on the essay boxes of a Writing page:
 *   - pasting and dropping text in is blocked (moving the student's own words inside the essay still works)
 *   - it counts what a teacher needs to judge how the essay was written:
 *       tries   blocked paste tries
 *       jumps   chunks of 30+ letters that appeared in one go (dictation, auto-typers), jumpl their letters
 *       leaves  times the student left the page while writing, away  seconds away
 *       secs    seconds the page was open
 * The Intensive course has the same rules inside its own lesson script (lessonEngine.js).
 *
 *   const g = guardBoxes(root, { onBlocked })   root: the page's element or shadow root
 *   g.stats()  the counts, sent with the AI check
 *   g.lock()   time is up: the boxes become read-only
 *   g.stop()   remove everything
 */
const FROM_PASTE = /^insertFrom(Paste|Drop)/

export function guardBoxes(root, { onBlocked } = {}) {
  const s = { tries: 0, jumps: 0, jumpl: 0, leaves: 0, away: 0 }
  const opened = Date.now()
  let own = ''
  let gone = 0
  const lens = new WeakMap()
  const isBox = (el) => el && el.tagName === 'TEXTAREA' && !el.hasAttribute('data-noreport')
  const box = (e) => (isBox(e.target) ? e.target : null)

  const keep = (e) => {
    const b = box(e)
    if (b) own = b.value.slice(b.selectionStart, b.selectionEnd)
  }
  const block = (e, text) => {
    if (text && own && text.trim() === own.trim()) return
    e.preventDefault()
    s.tries += 1
    onBlocked?.()
  }
  const onPaste = (e) => {
    if (!box(e)) return
    let t = ''
    try {
      t = e.clipboardData.getData('text')
    } catch {
      /* no clipboard */
    }
    block(e, t)
  }
  const onDrop = (e) => {
    if (!box(e)) return
    let t = ''
    try {
      t = e.dataTransfer.getData('text')
    } catch {
      /* nothing */
    }
    block(e, t)
  }
  const onBefore = (e) => {
    if (box(e) && FROM_PASTE.test(e.inputType || '')) block(e, e.data || '')
  }
  const onFocus = (e) => {
    const b = box(e)
    if (b && !lens.has(b)) lens.set(b, b.value.length)
  }
  const onInput = (e) => {
    const b = box(e)
    if (!b) return
    const before = lens.has(b) ? lens.get(b) : b.value.length
    const d = b.value.length - before
    lens.set(b, b.value.length)
    if (d >= 30 && !/^(insertFrom(Paste|Drop)|history)/.test(e.inputType || '')) {
      s.jumps += 1
      s.jumpl += d
    }
  }
  const leave = () => {
    if (gone) return
    gone = Date.now()
    s.leaves += 1
  }
  const back = () => {
    if (!gone) return
    s.away += (Date.now() - gone) / 1000
    gone = 0
  }
  const vis = () => (document.visibilityState === 'hidden' ? leave() : back())

  const on = [
    [root, 'copy', keep, true],
    [root, 'cut', keep, true],
    [root, 'paste', onPaste, true],
    [root, 'drop', onDrop, true],
    [root, 'beforeinput', onBefore, true],
    [root, 'focusin', onFocus, true],
    [root, 'input', onInput, true],
    [document, 'visibilitychange', vis, false],
    [window, 'blur', leave, false],
    [window, 'focus', back, false],
  ]
  on.forEach(([t, type, fn, cap]) => t.addEventListener(type, fn, cap))

  return {
    stats: () => ({ ...s, away: Math.round(s.away + (gone ? (Date.now() - gone) / 1000 : 0)), secs: Math.round((Date.now() - opened) / 1000) }),
    lock: () => root.querySelectorAll('textarea').forEach((t) => isBox(t) && (t.readOnly = true)),
    stop: () => on.forEach(([t, type, fn, cap]) => t.removeEventListener(type, fn, cap)),
  }
}
