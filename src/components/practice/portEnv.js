/*
 * The small world a ported page's script runs in (2026-12-29): its own `document`, `window` and `localStorage`,
 * which only reach the page's own element. Timers and listeners are remembered, so closing the page stops them all.
 *
 *   root      the shadow root;  html, body  the two boxes that stand for <html> and <body>
 *   storage   { get(key), set(key, value), remove(key) } the student's saved work
 *   post(d)   a message to the site (the same messages the old pages sent)
 *   dark()    is the site in dark mode?
 */
export function portEnv({ root, html, body, storage, post, dark, data }) {
  const offs = []
  const timers = new Set()
  let alive = true
  const listen = (target, type, fn, opt) => {
    target.addEventListener(type, fn, opt)
    offs.push(() => target.removeEventListener(type, fn, opt))
  }
  const later = (start, stop, once) => (fn, ms, ...rest) => {
    if (!alive) return 0
    const id = start(() => {
      if (once) timers.delete(entry)
      if (alive) fn(...rest)
    }, ms)
    const entry = { id, stop }
    timers.add(entry)
    return id
  }
  const cancel = (stop) => (id) => {
    stop(id)
    for (const t of timers) if (t.id === id && t.stop === stop) timers.delete(t)
  }
  const stopTimeout = (id) => globalThis.clearTimeout(id)
  const stopInterval = (id) => globalThis.clearInterval(id)
  const stopFrame = (id) => globalThis.cancelAnimationFrame(id)

  const document = {
    body,
    documentElement: html,
    head: root,
    title: '',
    createElement: (tag) => globalThis.document.createElement(tag),
    createTextNode: (text) => globalThis.document.createTextNode(text),
    getElementById: (id) => root.getElementById(id),
    querySelector: (sel) => root.querySelector(sel),
    querySelectorAll: (sel) => root.querySelectorAll(sel),
    addEventListener: (type, fn, opt) => listen(globalThis.document, type, fn, opt),
    get activeElement() {
      return root.activeElement
    },
    get fullscreenElement() {
      return globalThis.document.fullscreenElement
    },
    exitFullscreen: () => globalThis.document.exitFullscreen?.(),
  }
  const localStorage = {
    getItem: (k) => storage.get(k),
    setItem: (k, v) => storage.set(k, String(v)),
    removeItem: (k) => storage.remove(k),
  }
  const parent = { postMessage: (d) => post(d) }
  const matchMedia = (q) => (/prefers-color-scheme:\s*dark/.test(q) ? { matches: dark(), addEventListener() {} } : globalThis.matchMedia(q))
  const waiting = [] // what the script asked to run on "load"
  const fromSite = [] // what the script asked to run on a message from the site
  const env = {
    document,
    localStorage,
    parent,
    matchMedia,
    data,
    setTimeout: later((f, ms) => globalThis.setTimeout(f, ms), stopTimeout, true),
    setInterval: later((f, ms) => globalThis.setInterval(f, ms), stopInterval, false),
    requestAnimationFrame: later((f) => globalThis.requestAnimationFrame(f), stopFrame, true),
    clearTimeout: cancel(stopTimeout),
    clearInterval: cancel(stopInterval),
    /** Buttons of the page's own HTML (data-onclick="name", data-oninput="name"). */
    connect(fns) {
      const all = { print: () => globalThis.print(), ...fns }
      root.querySelectorAll('[data-onclick],[data-oninput]').forEach((el) => {
        const click = all[el.dataset.onclick]
        const input = all[el.dataset.oninput]
        if (click) el.addEventListener('click', () => click())
        if (input) el.addEventListener('input', () => input())
      })
    },
  }
  const own = {
    parent,
    localStorage,
    document,
    matchMedia,
    scrollTo: (x, y) => (typeof x === 'object' ? html.scrollTo(x) : html.scrollTo(x, y)),
    addEventListener(type, fn, opt) {
      if (type === 'load') waiting.push(fn)
      else if (type === 'message') fromSite.push(fn)
      else if (type === 'scroll') listen(html, type, fn, opt)
      else listen(globalThis, type, fn, opt)
    },
  }
  env.window = new Proxy(own, {
    get(t, k) {
      if (k in t) return t[k]
      // Scripts add this to a box's place on the screen, so the bar above the page is taken off.
      if (k === 'scrollY' || k === 'pageYOffset') return html.scrollTop - html.getBoundingClientRect().top
      const v = globalThis[k]
      // Browser functions want to be called on the real window; classes (MediaRecorder...) must stay as they are.
      return typeof v === 'function' && /^[a-z]/.test(String(k)) && !/^webkit/.test(String(k)) ? v.bind(globalThis) : v
    },
    set(t, k, v) {
      t[k] = v
      return true
    },
    has: (t, k) => k in t || k in globalThis,
  })
  return {
    env,
    loaded: () => waiting.splice(0).forEach((fn) => fn()),
    tell: (d) => alive && fromSite.forEach((fn) => fn({ data: d })),
    stop() {
      alive = false
      timers.forEach((t) => t.stop(t.id))
      timers.clear()
      offs.splice(0).forEach((off) => off())
    },
  }
}

/** The two boxes that stand for <html> and <body> of a page. */
export const BASE_CSS = `:host{display:block;height:100%;position:relative;overflow:hidden;transform:translateZ(0);--page-h:100%}
.pg-html{height:100%;overflow-y:auto;overflow-x:hidden;background:#fff;color:#000;font:16px/1.5 system-ui,sans-serif;text-align:left;letter-spacing:normal;color-scheme:light;-webkit-overflow-scrolling:touch}
.pg-html[data-theme="dark"]{color-scheme:dark}
.pg-body{min-height:100%}
`

export const siteIsDark = () => {
  const t = document.documentElement.getAttribute('data-theme')
  return t === 'dark' || (t !== 'light' && Boolean(window.matchMedia?.('(prefers-color-scheme: dark)').matches))
}

/** The page's own styles, moved from html/body to the two boxes PortedPage draws. */
export function portCss(css) {
  return css
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/:root\b/g, '.pg-html')
    .replace(/(^|[\s,}>])html(?=[\s,.[{:>])(?![^{}]*;)/g, '$1.pg-html')
    .replace(/(^|[\s,}>])body(?=[\s,.[{:>])(?![^{}]*;)/g, '$1.pg-body')
    .replace(/100d?vh/g, 'var(--page-h)')
    .replace(/([\d.]+)vh\b/g, (m, n) => `calc(var(--page-h) * ${+n / 100})`)
    .replace(/\n\s*\n/g, '\n')
    .trim()
}
