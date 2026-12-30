import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { isAnswered, questionNumbers } from '../../lib/nativeAnswers'
import { READING_SOURCE_CSS } from './nativeReadingSource'
import QuestionHighlighter from '../exam/QuestionHighlighter'
import { WORKSHOP_CSS } from './nativeWorkshopCss'
import { openFullExtras, sentencesOf } from '../../lib/fullTestExtras'
import { BEFORE_STEPS, mountWorkshop } from './workshopEngine'

/*
 * The site's own Reading screen (2026-12-19) for the Reading-by-question-type pages. The passage and the
 * questions come from /native/*.json (no answers, and the "answer is here" marks are taken out of the passage).
 * Passage and questions sit side by side on a computer and as two tabs on a phone, with the old pages'
 * real-test look. Answers go to the parent (onChange); the server marks them. After marking, `review` puts a
 * tick or the correct answer next to each question.
 *
 * Answer shape: ans[n] for a box, list or radio; ans[n] = 'vi' for a heading; ans.m = ['C','E'] for "choose TWO",
 * and ans.p1, ans.p2 when a passage has several "choose TWO" groups (single passages, 2026-12-29).
 * Full tests (2026-12-29) have three passages in `parts`: all of them are on the page and one is shown at a time.
 * Single passages also have explanations (English and Uzbek); the server gives them out only after the hand-in.
 */
const EXTRA_CSS = `
.nr{height:100%;color-scheme:light;line-height:1.5;position:relative}
.nr h1,.nr h2,.nr h3,.nr h4{font-family:inherit;color:inherit;letter-spacing:normal}
.nr input,.nr select,.nr button,.nr textarea{font-family:inherit}
html .nr.nr select,html .nr.nr input.q-text{background-color:#fff !important;color:#1f2937 !important;border-color:#9ca3af !important}
.nr input[type=radio],.nr input[type=checkbox]{accent-color:#d97706;background-color:#fff !important}
html .nr.nr select:disabled,html .nr.nr input.q-text:disabled{background-color:#f3f4f6 !important;-webkit-text-fill-color:#1f2937;opacity:1}
.nr-top{display:flex;align-items:center;gap:12px;flex-wrap:wrap;padding:8px 16px;background:#fff;border-bottom:1px solid #e5e7eb;flex:none}
.nr-top-txt{flex:1;min-width:160px;font-size:.78rem;color:#6b7280;line-height:1.3}
.nr-top-txt b{display:block;font-size:.95rem;color:#1f2937}
.nr-timer{font-weight:800;font-size:1rem;color:#92400e;border:2px solid #d97706;border-radius:14px;padding:4px 12px;background:#fffbeb}
.nr-timer.low{color:#dc2626;border-color:#dc2626}
.nr-tabs{display:none;flex:none;border-bottom:1px solid #e5e7eb;background:#fff}
.nr-tabs button{flex:1;padding:10px;border:0;background:none;font-weight:700;color:#6b7280;border-bottom:3px solid transparent;cursor:pointer}
.nr-tabs button.on{color:#92400e;border-bottom-color:#d97706}
.nr-hl{flex:1;min-height:0;display:flex}.nr-hl>.relative{flex:1;min-width:0;min-height:0;display:flex}
.nr-panes{flex:1;min-width:0;min-height:0;display:flex}
.nr-panes>.passage-container,.nr-panes>.questions-container{flex:1;min-width:0;overflow-y:auto}
.nr-panes>.passage-container{border-right:6px solid #e5e7eb}
.nr .questions-container{padding:1.25rem 1.5rem;background:#fff}
.nr .notes-box{overflow-x:auto}.nr td input.q-text{width:76px;min-width:0}.nr th,.nr td{padding:.35rem .45rem}
.nr-fb{display:inline-block;margin:0 0 0 8px;font-size:.85rem;font-weight:700}
.nr-fb.ok{color:#15803d}.nr-fb.no{color:#b91c1c}
.nr .info-chip.sel{outline:2px solid #d97706}
.nr .para-dropzone.filled::before{content:none}
.nr .dz-chosen{font-weight:700;color:#1f2937}
.nr .dz-chosen b{color:#d97706;margin-right:6px}
.nr-bar{flex:none;display:flex;align-items:center;gap:6px;padding:8px 12px;border-top:1px solid #e5e7eb;background:#fff;overflow-x:auto}
.nr-bar .lab{font-weight:700;font-size:.85rem;margin-right:4px;white-space:nowrap}
.nr-bar .nb{min-width:28px;height:28px;border:1px solid #d1d5db;border-radius:8px;background:#fff;font-size:.8rem;font-weight:600;cursor:pointer;color:#1f2937}
.nr-bar .nb.done{background:#dcfce7;border-color:#86efac}
.nr-bar .nb.cur{outline:2px solid #d97706}
.nr .nr-old{outline:2px solid #b91c1c;outline-offset:3px;border-radius:8px}.nr-bar .nb.old{border-color:#b91c1c;color:#b91c1c}
.nr-bar .nb.ok{background:#dcfce7;color:#15803d;border-color:#15803d}
.nr-bar .nb.no{background:#fee2e2;color:#b91c1c;border-color:#b91c1c}
.nr-ws-btn{padding:6px 12px;border-radius:14px;border:1.5px solid #d97706;background:#fff;color:#b45309;font-weight:700;cursor:pointer;font-size:.85rem}
.nr-ws-btn.todo{background:#d97706;color:#fff}
.nw .ws-later{align-self:center;font-size:.8rem;color:#6b7280;margin-left:.4rem}
.nw .ws-top .ws-close{font-family:inherit}
.nw .ws-bank{top:0;max-height:34vh;overflow-y:auto}
@media(max-width:640px){.nw .ws-chip.used{display:none}}
.nr .nr-list{margin-bottom:1rem;line-height:1.7}.nr .nr-list .notes-title{text-align:left}
.nr .nr-b{padding-left:1.1rem;text-indent:-.8rem}.nr .nr-b::before{content:"•";margin-right:.4rem}
.nr .nr-s{padding-left:2.2rem}
.nr .nr-scroll{overflow-x:auto}
.nr-why{margin:.35rem 0 .9rem;font-size:.88rem;line-height:1.55;color:#374151}
.nr-why summary{cursor:pointer;font-weight:700;color:#92400e}
.nr-why p{margin-top:.35rem}
.nr-why button{margin-top:.4rem;padding:4px 10px;border:1.5px solid #d97706;border-radius:14px;background:#fff;color:#92400e;font-weight:700;cursor:pointer}
.nr .nr-hit{background:#fde68a}
.nr .passage-container p.nr-subhead{margin:.4rem 0 .35rem;text-align:left}
.nr-part{display:none}
.nr-panes[data-part="0"] .nr-part[data-part="0"],.nr-panes[data-part="1"] .nr-part[data-part="1"],.nr-panes[data-part="2"] .nr-part[data-part="2"]{display:block}
.nr-parts{display:flex;flex:none;gap:6px;padding:6px 12px;background:#fff7e0;border-bottom:1px solid #fde68a;overflow-x:auto}
.nr-parts button{border:1.5px solid #d97706;background:#fff;color:#92400e;border-radius:12px;padding:5px 12px;font-weight:700;font-size:.85rem;cursor:pointer;white-space:nowrap}
.nr-parts button small{font-weight:600;color:#6b7280;margin-left:4px}
.nr-parts button.on{background:#92400e;border-color:#92400e;color:#fff}.nr-parts button.on small{color:#fff}
.nr .notes-sub{margin-top:.5rem}.nr .flow-box{background:#fff;border:1.5px solid #d6b45a;border-radius:8px;padding:.45rem .8rem;text-align:center;line-height:1.7}
.nr .flow-arrow{text-align:center;color:#d97706;line-height:1.2}.nr .fnote,.nr .hint-small{font-size:.8rem;color:#6b7280}
.nr .q-row>span:not(.q-num){flex:1 1 260px;min-width:0}.nr .q-row .q-num{flex:none;width:auto;display:inline-flex}.nr .q-row span .q-num{height:1.5rem}.nr .word-bank .wb-title{grid-column:1/-1}.nr .word-bank .wb-item{display:block}.nr .wb-letter{font-weight:800;color:#92400e;margin-right:.4rem}
.nr .passage-subtitle{font-style:italic;color:#6b7280;margin-bottom:1rem;font-size:.92rem}
@media(max-width:899px){.nr-tabs{display:flex}.nr-panes>.passage-container{border-right:0}.nr-panes>.hide{display:none}}
`

/** The paragraphs that hold the sentences an explanation points to. */
function paragraphsWith(pane, sentences) {
  const plain = (t) => String(t).replace(/<[^>]+>/g, '').replace(/[’‘]/g, "'").replace(/\s+/g, ' ').trim()
  const wanted = sentences.map(plain).filter((t) => t.length > 5)
  // the first or the last words of the sentence are enough (some sentences were shortened in the middle)
  const holding = (els) =>
    [...els].filter((el) => {
      const text = plain(el.textContent)
      return wanted.some((w) => text.includes(w.slice(0, 40)) || text.includes(w.slice(-40)))
    })
  const exact = holding(pane.querySelectorAll('.sent')) // full tests mark every sentence
  return exact.length ? exact : holding(pane.querySelectorAll('p'))
}
function showInPassage(pane, sentences) {
  pane.querySelectorAll('.nr-hit').forEach((el) => el.classList.remove('nr-hit'))
  const hits = paragraphsWith(pane, sentences)
  hits.forEach((el) => el.classList.add('nr-hit'))
  hits[0]?.scrollIntoView({ block: 'center', behavior: 'smooth' })
}

function useCountdown(minutes, stop) {
  const [left, setLeft] = useState(minutes ? minutes * 60 : null)
  useEffect(() => {
    if (!minutes || stop) return undefined
    const t = setInterval(() => setLeft((s) => (s > 0 ? s - 1 : 0)), 1000)
    return () => clearInterval(t)
  }, [minutes, stop])
  return left
}

export default function NativeReading({ content, answers, onChange, review = null, locked = false, workshopDone = [], loadExtras = null, marks = null }) {
  const [tab, setTab] = useState('passage')
  const [cur, setCur] = useState(null)
  const parts = content.parts || null
  const [part, setPart] = useState(0)
  const scrolls = useRef({})
  const passRef = useRef(null)
  const qRef = useRef(null)
  const ansRef = useRef(answers || {})
  ansRef.current = answers || {}
  const selChip = useRef(null)
  const done = locked || !!review
  const nums = useMemo(() => questionNumbers(content), [content])
  const right = useMemo(() => new Set((review?.right || []).map(String)), [review])
  const [wsOpen, setWsOpen] = useState(false)
  const left = useCountdown(content.minutes, done || (!!parts && wsOpen)) // the old full tests stop the clock in the Workshop
  const partOf = useCallback((q) => (parts ? Math.max(0, parts.findIndex((p) => Number(q) >= p.from && Number(q) <= p.to)) : 0), [parts])
  const showPart = useCallback(
    (i) => {
      const P = passRef.current
      const Q = qRef.current
      setPart((was) => {
        if (was === i) return was
        if (P && Q) {
          scrolls.current[was] = [P.scrollTop, Q.scrollTop]
          setTimeout(() => {
            const [a, b] = scrolls.current[i] || [0, 0]
            P.scrollTop = a
            Q.scrollTop = b
          }, 0)
        }
        return i
      })
    },
    []
  )
  /** The list of headings (or the whole question side) that belongs to passage i. */
  const listOf = useCallback((i) => (parts ? qRef.current?.querySelector(`.nr-part[data-part="${i}"]`) : qRef.current), [parts])

  const setAns = useCallback(
    (patch) => {
      const next = { ...ansRef.current, ...patch }
      for (const k of Object.keys(patch)) if (patch[k] === undefined) delete next[k]
      ansRef.current = next
      onChange?.(next)
    },
    [onChange]
  )

  useEffect(() => {
    if (passRef.current) passRef.current.innerHTML = content.passage
    if (qRef.current) qRef.current.innerHTML = content.questions
  }, [content])

  const headingText = useCallback((id, q) => {
    const chip = listOf(partOf(q))?.querySelector(`.info-chip[data-heading="${id}"]`)
    if (!chip) return ''
    const num = chip.querySelector('.ic-num')?.textContent || ''
    return chip.textContent.trim().slice(num.trim().length).trim()
  }, [listOf, partOf])

  // Answers -> boxes, and the review marks.
  useEffect(() => {
    const P = passRef.current
    const Q = qRef.current
    if (!P || !Q) return
    const ans = answers || {}
    Q.querySelectorAll('select.q-select').forEach((s) => {
      s.value = ans[s.name.replace(/^q/, '')] || ''
      s.disabled = done
    })
    Q.querySelectorAll('input.q-text').forEach((i) => {
      if (document.activeElement !== i) i.value = ans[i.name.replace(/^q/, '')] || ''
      i.disabled = done
    })
    Q.querySelectorAll('input[type=radio]').forEach((i) => {
      i.checked = ans[i.name.replace(/^q/, '')] === i.value
      i.disabled = done
    })
    Q.querySelectorAll('input[type=checkbox][name=qm]').forEach((i) => {
      i.checked = (ans.m || []).includes(i.value)
      i.disabled = done
    })
    Q.querySelectorAll('input[type=checkbox][data-g]').forEach((i) => {
      i.checked = (ans[`p${i.dataset.g}`] || []).includes(i.value)
      i.disabled = done
    })
    const used = new Set()
    P.querySelectorAll('.para-dropzone').forEach((z) => {
      const id = ans[z.dataset.qnum]
      z.classList.toggle('dz-empty', !id)
      z.classList.toggle('filled', !!id)
      z.innerHTML = ''
      if (id) {
        used.add(`${partOf(z.dataset.qnum)}|${id}`)
        const span = document.createElement('span')
        span.className = 'dz-chosen'
        const b = document.createElement('b')
        b.textContent = id
        span.append(b, document.createTextNode(headingText(id, z.dataset.qnum)))
        z.append(span)
      }
    })
    Q.querySelectorAll('.info-chip').forEach((c) => {
      c.style.display = used.has(`${c.closest('.nr-part')?.dataset.part || 0}|${c.dataset.heading}`) ? 'none' : ''
      c.setAttribute('draggable', done ? 'false' : 'true')
    })
    // review
    P.querySelectorAll('.nr-fb').forEach((el) => el.remove())
    Q.querySelectorAll('.nr-fb').forEach((el) => el.remove())
    if (!review) return
    const shown = (q) => {
      const acc = review.key?.[q]
      return Array.isArray(acc) ? acc.join(' / ') : acc ? String(acc) : ''
    }
    const badge = (ok, text) => {
      const sp = document.createElement('span')
      sp.className = `nr-fb ${ok ? 'ok' : 'no'}`
      sp.textContent = ok ? '✔' : text ? `✘ Answer: ${text}` : '✘ Not answered'
      return sp
    }
    let multiDone = false
    const groupsDone = new Set()
    for (const q of nums) {
      const t = content.qs[q]
      const ok = right.has(String(q))
      if (t.type === 'heading') {
        P.querySelector(`.para-dropzone[data-qnum="${q}"]`)?.append(badge(ok, shown(q)))
      } else if (t.type === 'pick') {
        if (groupsDone.has(t.g)) continue
        groupsDone.add(t.g)
        const group = nums.filter((n) => content.qs[n].type === 'pick' && content.qs[n].g === t.g)
        const got = group.filter((n) => right.has(String(n))).length
        const sp = badge(got === group.length, '')
        sp.textContent = got === group.length ? `✔ ${got}/${group.length}` : `✘ ${got}/${group.length} · ${review.key?.[q]?.length ? `Answer: ${review.key[q].join(' & ')}` : 'Not answered'}`
        Q.querySelector(`input[data-g="${t.g}"]`)?.closest('.mcq-block')?.querySelector('.mcq-stem')?.append(sp)
      } else if (t.type === 'multi') {
        if (multiDone) continue
        multiDone = true
        const group = nums.filter((n) => content.qs[n].type === 'multi')
        const got = group.filter((n) => right.has(String(n))).length
        const sp = badge(got === group.length, '')
        sp.textContent = got === group.length ? `✔ ${got}/${group.length}` : `✘ ${got}/${group.length} · ${review.key?.[q]?.length ? `Answer: ${review.key[q].join(' & ')}` : 'Not answered'}`
        Q.querySelector('.pick-hint, .mcq-stem')?.after(sp)
      } else {
        const box = Q.querySelector(`[name="q${q}"]`)
        if (!box) continue
        const host = box.type === 'radio' ? box.closest('.mcq-block')?.querySelector('.mcq-stem') : box
        host?.insertAdjacentElement(box.type === 'radio' ? 'beforeend' : 'afterend', badge(ok, shown(q)))
      }
    }
  }, [answers, done, review, right, nums, content, headingText, partOf])

  // Mistake notebook: the questions to fix have a red frame until the answers are checked.
  useEffect(() => {
    const P = passRef.current
    const Q = qRef.current
    if (!P || !Q || !marks?.length || review) return undefined
    const made = []
    for (const q of marks) {
      const t = content.qs[q]
      if (!t) continue
      const box = t.type === 'pick' ? Q.querySelector(`input[data-g="${t.g}"]`) : t.type === 'multi' ? Q.querySelector('input[name=qm]') : Q.querySelector(`[name="q${q}"]`)
      const el = t.type === 'heading' ? P.querySelector(`.para-dropzone[data-qnum="${q}"]`) : box?.closest('.mcq-block') || box
      if (el) {
        el.classList.add('nr-old')
        made.push(el)
      }
    }
    return () => made.forEach((el) => el.classList.remove('nr-old'))
  }, [marks, review, content])

  // Listeners
  useEffect(() => {
    const P = passRef.current
    const Q = qRef.current
    if (!P || !Q) return undefined
    const qnum = (el) => (el.name || '').replace(/^q/, '')
    const onInput = (e) => {
      const el = e.target
      if (el.matches('input.q-text')) {
        setCur(Number(qnum(el)))
        setAns({ [qnum(el)]: el.value.slice(0, 200) })
      }
    }
    const onChangeEv = (e) => {
      const el = e.target
      if (el.matches('select.q-select') || (el.matches('input[type=radio]') && /^q\d+$/.test(el.name))) {
        setCur(Number(qnum(el)))
        setAns({ [qnum(el)]: el.value || undefined })
      } else if (el.matches('input[type=checkbox][name=qm]')) {
        const on = [...Q.querySelectorAll('input[type=checkbox][name=qm]')].filter((x) => x.checked)
        if (on.length > (content.multiMax || 2)) {
          el.checked = false
          return
        }
        setAns({ m: on.map((x) => x.value) })
      } else if (el.matches('input[type=checkbox][data-g]')) {
        const on = [...Q.querySelectorAll(`input[data-g="${el.dataset.g}"]`)].filter((x) => x.checked)
        if (on.length > (Number(el.dataset.max) || 2)) {
          el.checked = false
          return
        }
        setAns({ [`p${el.dataset.g}`]: on.map((x) => x.value) })
      }
    }
    const onFocus = (e) => {
      if (e.target.name && /^q\d+$/.test(e.target.name)) setCur(Number(qnum(e.target)))
    }
    const pickChip = (chip) => {
      Q.querySelectorAll('.info-chip').forEach((x) => x.classList.remove('sel'))
      selChip.current = chip
      chip.classList.add('sel')
      if (window.matchMedia('(max-width: 899px)').matches) setTab('passage')
    }
    const placeHeading = (zone, id) => {
      const patch = {}
      for (const [k, v] of Object.entries(ansRef.current)) if (v === id && content.qs[k]?.type === 'heading' && partOf(k) === partOf(zone.dataset.qnum)) patch[k] = undefined
      patch[zone.dataset.qnum] = id
      setCur(Number(zone.dataset.qnum))
      setAns(patch)
    }
    const onClickQ = (e) => {
      if (done) return
      const chip = e.target.closest('.info-chip')
      if (chip) pickChip(chip)
    }
    const onClickP = (e) => {
      if (done) return
      const zone = e.target.closest('.para-dropzone')
      if (!zone) return
      const c = selChip.current
      if (c && (!parts || c.closest('.nr-part') === listOf(partOf(zone.dataset.qnum)))) {
        placeHeading(zone, c.dataset.heading)
        c.classList.remove('sel')
        selChip.current = null
      } else if (ansRef.current[zone.dataset.qnum]) setAns({ [zone.dataset.qnum]: undefined })
    }
    const onDragStart = (e) => {
      const chip = e.target.closest?.('.info-chip')
      if (!chip) return
      if (done) return e.preventDefault()
      e.dataTransfer.setData('text/plain', `heading|${chip.dataset.heading}`)
    }
    const onDragOver = (e) => {
      const z = e.target.closest?.('.para-dropzone')
      if (z) {
        e.preventDefault()
        z.classList.add('drag-over')
      }
    }
    const onDragLeave = (e) => e.target.closest?.('.para-dropzone')?.classList.remove('drag-over')
    const onDrop = (e) => {
      const z = e.target.closest?.('.para-dropzone')
      if (!z) return
      e.preventDefault()
      z.classList.remove('drag-over')
      const [kind, id] = String(e.dataTransfer.getData('text/plain') || '').split('|')
      if (!done && kind === 'heading' && id) placeHeading(z, id)
    }
    Q.addEventListener('input', onInput)
    Q.addEventListener('change', onChangeEv)
    Q.addEventListener('focusin', onFocus)
    Q.addEventListener('click', onClickQ)
    Q.addEventListener('dragstart', onDragStart)
    P.addEventListener('click', onClickP)
    P.addEventListener('dragover', onDragOver)
    P.addEventListener('dragleave', onDragLeave)
    P.addEventListener('drop', onDrop)
    return () => {
      Q.removeEventListener('input', onInput)
      Q.removeEventListener('change', onChangeEv)
      Q.removeEventListener('focusin', onFocus)
      Q.removeEventListener('click', onClickQ)
      Q.removeEventListener('dragstart', onDragStart)
      P.removeEventListener('click', onClickP)
      P.removeEventListener('dragover', onDragOver)
      P.removeEventListener('dragleave', onDragLeave)
      P.removeEventListener('drop', onDrop)
    }
  }, [done, setAns, content, parts, partOf, listOf])

  // ---------- Workshop (words before the hand-in, paraphrase table and evidence hunt after it)
  const [wsDone, setWsDone] = useState(() => workshopDone.filter((d) => BEFORE_STEPS.includes(d)))
  const [partWs, setPartWs] = useState({}) // full tests: finished Workshop steps of each passage
  const wsRef = useRef(null)
  const engine = useRef(null)
  const [extras, setExtras] = useState(null)
  const [heldBack, setHeldBack] = useState(false) // some questions were left empty: the Workshop's answer parts stay closed
  useEffect(() => {
    const open = () => content.workshop && setWsOpen(true)
    window.addEventListener('ielts-open-workshop', open)
    return () => window.removeEventListener('ielts-open-workshop', open)
  }, [content.workshop])
  const [expl, setExpl] = useState(null)
  const loadRef = useRef(loadExtras)
  loadRef.current = loadExtras
  const canLoad = !!loadExtras
  useEffect(() => {
    if (!review || !canLoad || !(content.workshop || content.explained)) return undefined
    let alive = true
    loadRef.current().then(
      (raw) => {
        if (!alive || !raw) return
        setHeldBack(!!raw.part)
        const read = (h) => new DOMParser().parseFromString(h, 'text/html').body.textContent.replace(/\s+/g, ' ').trim()
        const x = openFullExtras(raw, raw.full ? sentencesOf(content.passage, read) : {})
        if (x.workshops && !raw.part) setExtras(x)
        if (x.ptab?.length || x.evid?.length) setExtras(x)
        if (x.expl) setExpl(x.expl)
      },
      () => {}
    )
    return () => {
      alive = false
    }
  }, [review, canLoad, content])
  // "Why?" under every question after the marking: the explanation in English and Uzbek.
  useEffect(() => {
    const P = passRef.current
    const Q = qRef.current
    if (!P || !Q || !review || !expl) return undefined
    const made = []
    for (const q of nums) {
      const x = expl[q]
      if (!x) continue
      const t = content.qs[q]
      const zone = t.type === 'heading' ? P.querySelector(`.para-dropzone[data-qnum="${q}"]`) : null
      const box = t.type === 'pick' ? Q.querySelector(`input[data-g="${t.g}"]`) : Q.querySelector(`[name="q${q}"]`)
      const host = zone || box?.closest('.mcq-block') || box?.closest('.data-table')?.parentElement || box?.closest('.q-row, .notes-line, .notes-head') || box?.closest('.notes-box')
      if (!host) continue
      const d = document.createElement('details')
      d.className = 'nr-why'
      d.innerHTML = `<summary>Why? Question ${q}</summary><p>${x.en}</p>${x.uz ? `<p><b>O‘zbekcha:</b> ${x.uz}</p>` : ''}`
      if (x.at?.length && paragraphsWith(P, x.at).length) {
        const b = document.createElement('button')
        b.type = 'button'
        b.textContent = 'Show in the passage'
        b.onclick = () => {
          setTab('passage')
          setTimeout(() => showInPassage(P, x.at), 40)
        }
        d.append(b)
      }
      let after = host
      while (after.nextElementSibling?.classList.contains('nr-why')) after = after.nextElementSibling
      after.after(d)
      made.push(d)
    }
    return () => made.forEach((d) => d.remove())
  }, [review, expl, nums, content])
  useEffect(() => {
    const words = content.workshops ? content.workshops[part] : content.workshop
    if (!wsOpen || !wsRef.current || !words) return undefined
    engine.current = mountWorkshop(wsRef.current, words, {
      done: content.workshops ? partWs[part] || [] : wsDone,
      heldBack,
      after: extras?.workshops ? extras.workshops[part] : extras,
      onMark: (id) => {
        if (content.workshops) {
          setPartWs((d) => ({ ...d, [part]: [...new Set([...(d[part] || []), id])] }))
          return
        }
        if (!BEFORE_STEPS.includes(id)) return
        setWsDone((d) => {
          const next = [...new Set([...d, id])]
          // The site's Workshop gate (useWorkshopGate) keeps the ticks and asks for all four before the hand-in.
          window.postMessage({ type: 'ielts-workshop-progress', total: BEFORE_STEPS.length, done: next }, '*')
          return next
        })
      },
    })
    return () => {
      engine.current?.destroy()
      engine.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wsOpen, content, part, heldBack])
  useEffect(() => {
    engine.current?.setAfter(extras?.workshops ? extras.workshops[part] : extras)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [extras])
  useEffect(() => {
    // Tell the gate how many parts there are, so it can count them.
    if (content.workshop) window.postMessage({ type: 'ielts-workshop-progress', total: BEFORE_STEPS.length, done: wsDone }, '*')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [content.workshop])

  const goTo = (q) => {
    setCur(q)
    if (parts) showPart(partOf(q))
    const t = content.qs[q]
    const inPassage = t?.type === 'heading'
    if (window.matchMedia('(max-width: 899px)').matches) setTab(inPassage ? 'passage' : 'questions')
    setTimeout(() => {
      const el = inPassage
        ? passRef.current?.querySelector(`.para-dropzone[data-qnum="${q}"]`)
        : t?.type === 'multi'
          ? qRef.current?.querySelector('input[name=qm]')
          : t?.type === 'pick'
            ? qRef.current?.querySelector(`input[data-g="${t.g}"]`)
          : qRef.current?.querySelector(`[name="q${q}"]`)
      el?.scrollIntoView({ block: 'center', behavior: 'smooth' })
      if (el && !done && el.matches?.('input.q-text,select')) el.focus({ preventScroll: true })
    }, 40)
  }
  const ans = answers || {}
  const answered = nums.filter((q) => isAnswered(content, ans, q)).length
  const mm = left != null ? `${String(Math.floor(left / 60)).padStart(2, '0')}:${String(left % 60).padStart(2, '0')}` : null

  return (
    <div className="nr">
      <style>{READING_SOURCE_CSS + EXTRA_CSS}</style>
      <div className="nr-top">
        <div className="nr-top-txt">
          <b>{content.title || 'Reading'}</b>
          {content.info}
        </div>
        {content.workshop && (
          <button type="button" className={`nr-ws-btn${wsDone.length < BEFORE_STEPS.length && !review ? ' todo' : ''}`} onClick={() => setWsOpen(true)}>
            📖 Workshop {review && extras ? '' : `${Math.min(wsDone.length, BEFORE_STEPS.length)}/${BEFORE_STEPS.length}`}
          </button>
        )}
        {content.workshops && (
          <button type="button" className="nr-ws-btn" onClick={() => setWsOpen(true)}>
            📖 Workshop
          </button>
        )}
        {mm && !review && <span className={`nr-timer${left < 60 ? ' low' : ''}`} title="Suggested time">{left ? mm : "Time's up"}</span>}
      </div>
      {parts && (
        <div className="nr-parts" role="tablist" aria-label="Passages">
          {parts.map((p, i) => {
            const mine = nums.filter((q) => q >= p.from && q <= p.to)
            return (
              <button type="button" role="tab" aria-selected={i === part} key={p.n} title={p.title} className={i === part ? 'on' : ''} onClick={() => showPart(i)}>
                Passage {p.n}
                <small>
                  {review ? mine.filter((q) => right.has(String(q))).length : mine.filter((q) => isAnswered(content, answers || {}, q)).length}/{mine.length}
                </small>
              </button>
            )
          })}
        </div>
      )}
      <div className="nr-tabs" role="tablist">
        <button type="button" className={tab === 'passage' ? 'on' : ''} onClick={() => setTab('passage')}>
          Passage
        </button>
        <button type="button" className={tab === 'questions' ? 'on' : ''} onClick={() => setTab('questions')}>
          Questions · {answered}/{nums.length}
        </button>
      </div>
      <QuestionHighlighter className="nr-hl">
        <div className="nr-panes" data-part={part}>
          <div ref={passRef} className={`passage-container${tab === 'passage' ? '' : ' hide'}`} />
          <div ref={qRef} className={`questions-container${tab === 'questions' ? '' : ' hide'}`} />
        </div>
      </QuestionHighlighter>
      {wsOpen && (
        <div className="nw">
          <style>{WORKSHOP_CSS}</style>
          <div className="ws-top">
            <div>
              <div className="ws-title">📖 Workshop</div>
              <div className="ws-sub">{parts ? `Passage ${parts[part].n}: ${parts[part].title}` : content.title}</div>
            </div>
            <button type="button" className="ws-close" onClick={() => setWsOpen(false)}>
              Close ×
            </button>
          </div>
          <div ref={wsRef} />
        </div>
      )}
      <nav className="nr-bar" aria-label="Questions">
        <span className="lab">
          {answered} of {nums.length}
        </span>
        {(parts ? nums.filter((q) => partOf(q) === part) : nums).map((q) => (
          <button
            type="button"
            key={q}
            onClick={() => goTo(q)}
            aria-label={`Question ${q}`}
            className={`nb${isAnswered(content, ans, q) ? ' done' : ''}${q === cur ? ' cur' : ''}${review ? (right.has(String(q)) ? ' ok' : ' no') : marks?.includes(q) ? ' old' : ''}`}
          >
            {q}
          </button>
        ))}
      </nav>
    </div>
  )
}
