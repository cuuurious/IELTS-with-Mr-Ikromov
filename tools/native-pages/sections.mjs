// Draws the questions of the single-passage Reading pages (reading-single) as HTML (2026-12-29).
// Those pages keep their questions as data (SECTIONS). They are drawn with the same boxes as the by-type pages,
// so one screen (NativeReading) shows both. No answers go into the HTML.

const letters = (list) => list.map((o) => `<option value="${o}">${o}</option>`).join('')
const pickBox = (n, list, extra = '') => `<select class="q-select" name="q${n}"${extra}><option value="">--</option>${letters(list)}</select>`
const num = (n) => `<span class="q-num">${n}</span>`
const gapBox = (n) => `${num(n)} <input type="text" class="q-text" name="q${n}" autocomplete="off" spellcheck="false">`
const fill = (text, box) => String(text).replace(/\{\{(\d+)\}\}/g, (_, n) => box(n))

const optionList = (label, rows) => {
  const head = label ? `<div class="notes-title">${label}</div>` : ''
  return `<div class="notes-box nr-list">${head}${rows.map(([l, t]) => `<div class="notes-line"><b>${l}</b> ${t}</div>`).join('')}</div>`
}

const row = (it, list) => `<div class="q-row">${num(it.id)}<span>${it.stem || it.label}</span></div><div class="q-row">${pickBox(it.id, list)}</div>`

/** A sentence whose gap is a {{number}} [[]] or a line of underscores. */
function proseItem(it) {
  const text = String(it.label || it.stem || '')
  if (/\{\{\d+\}\}/.test(text)) return fill(text, gapBox)
  if (text.includes('[[]]')) return text.replace('[[]]', gapBox(it.id)).replace(/\s+([.,;:!?])/g, '$1') + (it.after || '')
  const m = new RegExp(`${it.id}\\s*_+|_{2,}`).exec(text)
  if (m) return text.slice(0, m.index) + gapBox(it.id) + text.slice(m.index + m[0].length)
  return `${text} ${gapBox(it.id)} ${it.after || ''}` // a question to answer, or a sentence that ends with its gap
}

function choice(it) {
  const opts = it.options.map((o) => {
    const m = /^([A-H])[.)] ([\s\S]*)$/.exec(o)
    if (!m) throw new Error(`option without a letter in question ${it.id}`)
    return `<label class="mcq-option"><input type="radio" name="q${it.id}" value="${m[1]}"><span class="mcq-letter">${m[1]}</span><span>${m[2]}</span></label>`
  })
  return `<div class="mcq-block"><div class="mcq-stem">${num(it.id)}<span>${it.label}</span></div><div class="mcq-options">${opts.join('')}</div></div>`
}

function chooseTwo(sec) {
  const max = sec.items.length
  const opts = sec.options.map(
    (o) => `<label class="mcq-option"><input type="checkbox" name="qp${sec.gid}" data-g="${sec.gid}" data-max="${max}" value="${o.l}"><span class="mcq-letter">${o.l}</span><span>${o.t}</span></label>`
  )
  return `<div class="mcq-block"><div class="mcq-stem">${sec.items.map((it) => num(it.id)).join('')}<span>${sec.prompt || ''}</span></div><div class="mcq-options">${opts.join('')}</div></div>`
}

function gapText(sec, title) {
  if (!sec.lines) return `<div class="notes-box">${title}${sec.items.map((it) => `<div class="notes-line">${proseItem(it)}</div>`).join('')}</div>`
  const cls = { h: 'notes-head', b: 'notes-line nr-b', s: 'notes-line nr-s' }
  return `<div class="notes-box">${title}${sec.lines.map(([k, t]) => `<div class="${cls[k] || 'notes-line'}">${fill(t, gapBox)}</div>`).join('')}</div>`
}

function table(sec, title) {
  const cell = (c, i) => (i === 0 && sec.rowHeaders ? `<th>${fill(c, gapBox)}</th>` : `<td>${fill(c, gapBox)}</td>`)
  const head = `<tr>${sec.headers.map((h) => `<th>${h}</th>`).join('')}</tr>`
  return `${title}<div class="nr-scroll"><table class="data-table">${head}${sec.rows.map((r) => `<tr>${r.map(cell).join('')}</tr>`).join('')}</table></div>`
}

function wordBank(sec, title) {
  const ids = sec.bank.map((b) => b.id)
  const text = fill(sec.prose, (n) => `${num(n)} ${pickBox(n, ids, ' style="max-width:90px;"')}`)
  return `<div class="notes-box">${title}<div class="notes-line">${text}</div></div><div class="word-bank">${sec.bank.map((b) => `<div><b>${b.id}</b>${b.word}</div>`).join('')}</div>`
}

function headings(passage) {
  if (!passage.headings) throw new Error('no headings')
  const chips = passage.headings.map((h) => `<div class="info-chip" draggable="true" data-heading="${h.id}"><span class="ic-num">${h.id}</span><span>${h.text}</span></div>`)
  return `<div class="notes-title">List of Headings</div><div class="info-chip-pool">${chips.join('')}</div>`
}

export function sectionHtml(sec, passage) {
  const title = sec.noteTitle ? `<div class="notes-title">${sec.noteTitle}</div>` : ''
  const rows = (list) => sec.items.map((it) => row(it, list)).join('')
  switch (sec.type) {
    case 'tfng':
      return rows(['TRUE', 'FALSE', 'NOT GIVEN'])
    case 'ynng':
      return rows(['YES', 'NO', 'NOT GIVEN'])
    case 'mcq':
      return sec.items.map(choice).join('')
    case 'mcq-multi':
      return chooseTwo(sec)
    case 'notes':
    case 'summary':
    case 'sentence':
      return gapText(sec, title)
    case 'table':
      return table(sec, title)
    case 'wordbank':
      return wordBank(sec, title)
    case 'matching-features':
      return optionList(sec.bankLabel, sec.people.map((x) => [x.l, x.name])) + rows(sec.people.map((x) => x.l))
    case 'matching-info':
      return rows(sec.options)
    case 'sentence-endings':
      return rows(sec.endings.map((x) => x.l)) + optionList('', sec.endings.map((x) => [x.l, x.text]))
    case 'matching-headings':
      return headings(passage)
    default:
      throw new Error(`unknown question type ${sec.type}`)
  }
}

const TYPE = { 'mcq-multi': 'pick', 'matching-headings': 'heading', notes: 'text', summary: 'text', sentence: 'text', table: 'text' }

/** All question groups of one passage: { questions: html, qs }. */
export function drawSections(sections, passage) {
  const qs = {}
  let questions = ''
  for (const sec of sections) {
    const ids = sec.items.map((it) => Number(it.id))
    const last = ids[ids.length - 1]
    const join = ids.length === 2 && sec.type === 'mcq-multi' ? ' and ' : '&ndash;'
    const range = ids.length > 1 ? `Questions ${ids[0]}${join}${last}` : `Question ${ids[0]}`
    questions += `<div class="q-group"><div class="q-group-header"><div class="q-group-title">${range}</div></div><div class="q-group-instructions">${sec.instruction}</div>${sectionHtml(sec, passage)}</div>`
    sec.items.forEach((it, i) => {
      const type = TYPE[sec.type] || 'choice'
      qs[it.id] = type === 'pick' ? { type, g: sec.gid, idx: i } : { type }
    })
  }
  return { questions, qs }
}
