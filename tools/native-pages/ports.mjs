/*
 * Pages with a script of their own (2026-12-29): Writing tasks, Writing lessons, Writing Lab, Shadowing.
 * Each page becomes { kind:'port', engine, css, body, data } in public/native, and its script becomes a normal
 * module of the site in src/components/practice/ports. Pages with the same script share one module.
 * PortedPage.jsx draws them inside one element (a shadow root); the scripts get their own small `document`,
 * `window` and `localStorage` from portEnv.js, so they never touch the rest of the site.
 */
import { portCss } from '../../src/components/practice/portEnv.js'

const HEAD = (from) => `/* eslint-disable */
// Made by tools/native-pages/ports.mjs from ${from}. Change it there, not here.
export default function run(env) {
  const { document, window, localStorage, parent, matchMedia, setTimeout, clearTimeout, setInterval, clearInterval, requestAnimationFrame, data: DATA_ } = env;
  (function () {
`
const TAIL = '\n  })();\n}\n'

const part = (html, re) => [...html.matchAll(re)].map((m) => m[1])

/** One balanced JSON value that starts at `from`; returns [value, end]. */
function jsonAt(src, from) {
  let depth = 0
  let str = false
  for (let i = from; i < src.length; i += 1) {
    const c = src[i]
    if (str) {
      if (c === '\\') i += 1
      else if (c === '"') str = false
    } else if (c === '"') str = true
    else if (c === '{' || c === '[') depth += 1
    else if (c === '}' || c === ']') {
      depth -= 1
      if (!depth) return [JSON.parse(src.slice(from, i + 1)), i + 1]
    }
  }
  throw new Error('data not closed')
}

const DATA_CONST = { task1: ['CFG'], task2: ['D'], shadowing: ['L', 'hints', 'SPEAKERS'] }

/**
 * `savePicture(type, bytes)` writes a picture as a file of the site and returns its address: the lessons carry
 * 27 MB of pictures inside their text, far too much for the site's code.
 */
export function portPage(original, url, savePicture) {
  const html = original.replace(/data:image\/([a-z+]+);base64,([A-Za-z0-9+/=]{1500,})/g, (m, kind, b64) => savePicture(kind, Buffer.from(b64, 'base64')))
  const folder = url.split('/')[2]
  const file = url.split('/').pop().replace(/\.html$/, '')
  const type = folder === 'writing' ? url.split('/')[3] : folder
  const css = portCss(part(html, /<style[^>]*>([\s\S]*?)<\/style>/g).join('\n'))
  let js = part(html, /<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g).join('\n')
  let body = html.slice(html.indexOf('>', html.indexOf('<body')) + 1, html.lastIndexOf('</body>')).replace(/<script[\s\S]*?<\/script>/g, '')
  const data = {}
  for (const name of DATA_CONST[type] || []) {
    const m = new RegExp(`(?:const|let|var) ${name}\\s*=\\s*(?=[[{])`).exec(js)
    if (!m && name === 'SPEAKERS') continue // one page (Joker) has none
    if (!m) throw new Error(`no ${name}`)
    const [value, end] = jsonAt(js, m.index + m[0].length)
    data[name] = value
    js = `${js.slice(0, m.index)}const ${name} = DATA_.${name}${js.slice(end)}`
  }
  if (type === 'shadowing') {
    js = js.replace(/const KEY="([^"]+)"/, (m, k) => ((data.KEY = k), 'const KEY = DATA_.KEY'))
    js = js.replace(/v\.src="([^"]+)"/, (m, k) => ((data.src = k), 'v.src = DATA_.src'))
    if (!data.KEY || !data.src) throw new Error('no video or key')
  }
  // Buttons that call a function from the HTML itself (Writing Task 1): PortedPage connects them.
  const calls = new Set()
  body = body.replace(/\son(click|input)="(?:window\.)?(\w+)\(\)"/g, (m, ev, fn) => {
    calls.add(fn)
    return ` data-on${ev}="${fn}"`
  })
  if (/\son[a-z]+="/.test(body)) throw new Error('a button calls its script in a way that is not known')
  calls.delete('print')
  if (calls.size) js += `\n  env.connect({ ${[...calls].join(', ')} });`
  const engine = DATA_CONST[type] ? type : `${folder}-${file}`
  const title = (/<title>([^<]*)<\/title>/.exec(html) || [])[1] || file
  const img = type === 'task1' ? (/<div class="chart-container">\s*<img src="([^"]+)"/.exec(html) || [])[1] : null
  const label = type === 'task1' ? (/<strong>Task \d+<\/strong> &middot; ([^<]+)<\/p>/.exec(html) || [])[1] : null
  return {
    content: { v: 1, kind: 'port', type, engine, url, title: title.replace(/&amp;/g, '&').trim(), css, body: body.trim(), data, ...(label ? { taskType: label.trim() } : {}), ...(img ? { picture: img } : {}) },
    engine,
    module: HEAD(DATA_CONST[type] ? `the ${type} pages` : `public${url}`) + js.trim() + TAIL,
  }
}
