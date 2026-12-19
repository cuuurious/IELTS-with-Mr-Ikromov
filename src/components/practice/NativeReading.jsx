import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { isAnswered, questionNumbers } from '../../lib/nativeAnswers'
import { READING_SOURCE_CSS } from './nativeReadingSource'
import { WORKSHOP_CSS } from './nativeWorkshopCss'
import { BEFORE_STEPS, mountWorkshop } from './workshopEngine'

/*
 * The site's own Reading screen (2026-12-19) for the Reading-by-question-type pages. The passage and the
 * questions come from /native/*.json (no answers, and the "answer is here" marks are taken out of the passage).
 * Passage and questions sit side by side on a computer and as two tabs on a phone, with the old pages'
 * real-test look. Answers go to the parent (onChange); the server marks them. After marking, `review` puts a
 * tick or the correct answer next to each question.
 *
 * Answer shape: ans[n] for a box, list or radio; ans[n] = 'vi' for a heading; ans.m = ['C','E'] for "choose TWO".
 */
const EXTRA_CSS = `
.nr{height:100%;color-scheme:light;line-height:1.5;position:relative}
.nr h1,.nr h2,.nr h3,.nr h4{font-family:inherit;color:inherit;letter-spacing:normal}
.nr input,.nr select,.nr button,.nr textarea{font-family:inherit}
.nr select,.nr input.q-text{background-color:#fff !important;color:#1f2937 !important;border-color:#9ca3af !important}
.nr input[type=radio],.nr input[type=checkbox]{accent-color:#d97706;background-color:#fff !important}
.nr select:disabled,.nr input.q-text:disabled{background-color:#f3f4f6 !important;-webkit-text-fill-color:#1f2937;opacity:1}
.nr-top{display:flex;align-items:center;gap:12px;flex-wrap:wrap;padding:8px 16px;background:#fff;border-bottom:1px solid #e5e7eb;flex:none}
.nr-top-txt{flex:1;min-width:160px;font-size:.78rem;color:#6b7280;line-height:1.3}
.nr-top-txt b{display:block;font-size:.95rem;color:#1f2937}
.nr-timer{font-weight:800;font-size:1rem;color:#92400e;border:2px solid #d97706;border-radius:14px;padding:4px 12px;background:#fffbeb}
.nr-timer.low{color:#dc2626;border-color:#dc2626}
.nr-tabs{display:none;flex:none;border-bottom:1px solid #e5e7eb;background:#fff}
.nr-tabs button{flex:1;padding:10px;border:0;background:none;font-weight:700;color:#6b7280;border-bottom:3px solid transparent;cursor:pointer}
.nr-tabs button.on{color:#92400e;border-bottom-color:#d97706}
.nr-panes{flex:1;min-height:0;display:flex}
.nr-panes>.passage-container,.nr-panes>.questions-container{flex:1;min-width:0;overflow-y:auto}
.nr-panes>.passage-container{border-right:6px solid #e5e7eb}
.nr .questions-container{padding:1.25rem 1.5rem;background:#fff}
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
.nr-bar .nb.ok{background:#dcfce7;color:#15803d;border-color:#15803d}
.nr-bar .nb.no{background:#fee2e2;color:#b91c1c;border-color:#b91c1c}
.nr-ws-btn{padding:6px 12px;border-radius:14px;border:1.5px solid #d97706;background:#fff;color:#b45309;font-weight:700;cursor:pointer;font-size:.85rem}
.nr-ws-btn.todo{background:#d97706;color:#fff}
.nw .ws-later{align-self:center;font-size:.8rem;color:#6b7280;margin-left:.4rem}
.nw .ws-top .ws-close{font-family:inherit}
.nw .ws-bank{top:0;max-height:34vh;overflow-y:auto}
@media(max-width:640px){.nw .ws-chip.used{display:none}}
@media(max-width:899px){.nr-tabs{display:flex}.nr-panes>.passage-container{border-right:0}.nr-panes>.hide{display:none}}
`

function useCountdown(minutes, stop) {
  const [left, setLeft] = useState(minutes ? minutes * 60 : null)
  useEffect(() => {
    if (!minutes || stop) return undefined
    const t = setInterval(() => setLeft((s) => (s > 0 ? s - 1 : 0)), 1000)
    return () => clearInterval(t)
  }, [minutes, stop])
  return left
}

export default function NativeReading({ content, answers, onChange, review = null, locked = false, workshopDone = [], loadExtras = null }) {
  const [tab, setTab] = useState('passage')
  const [cur, setCur] = useState(null)
  const passRef = useRef(null)
  const qRef = useRef(null)
  const ansRef = useRef(answers || {})
  ansRef.current = answers || {}
  const selChip = useRef(null)
  const done = locked || !!review
  const nums = useMemo(() => questionNumbers(content), [content])
  const right = useMemo(() => new Set((review?.right || []).map(String)), [review])
  const left = useCountdown(content.minutes, done)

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

  const headingText = useCallback((id) => {
    const chip = qRef.current?.querySelector(`.info-chip[data-heading="${id}"]`)
    if (!chip) return ''
    const num = chip.querySelector('.ic-num')?.textContent || ''
    return chip.textContent.trim().slice(num.trim().length).trim()
  }, [])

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
    const used = new Set()
    P.querySelectorAll('.para-dropzone').forEach((z) => {
      const id = ans[z.dataset.qnum]
      z.classList.toggle('dz-empty', !id)
      z.classList.toggle('filled', !!id)
      z.innerHTML = ''
      if (id) {
        used.add(id)
        const span = document.createElement('span')
        span.className = 'dz-chosen'
        const b = document.createElement('b')
        b.textContent = id
        span.append(b, document.createTextNode(headingText(id)))
        z.append(span)
      }
    })
    Q.querySelectorAll('.info-chip').forEach((c) => {
      c.style.display = used.has(c.dataset.heading) ? 'none' : ''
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
      sp.textContent = ok ? '✔' : text ? `✘ Answer: ${text}` : '✘'
      return sp
    }
    let multiDone = false
    for (const q of nums) {
      const t = content.qs[q]
      const ok = right.has(String(q))
      if (t.type === 'heading') {
        P.querySelector(`.para-dropzone[data-qnum="${q}"]`)?.append(badge(ok, shown(q)))
      } else if (t.type === 'multi') {
        if (multiDone) continue
        multiDone = true
        const group = nums.filter((n) => content.qs[n].type === 'multi')
        const got = group.filter((n) => right.has(String(n))).length
        const sp = badge(got === group.length, '')
        sp.textContent = got === group.length ? `✔ ${got}/${group.length}` : `✘ ${got}/${group.length} · Answer: ${(review.key?.[q] || []).join(' & ')}`
        Q.querySelector('.pick-hint, .mcq-stem')?.after(sp)
      } else {
        const box = Q.querySelector(`[name="q${q}"]`)
        if (!box) continue
        const host = box.type === 'radio' ? box.closest('.mcq-block')?.querySelector('.mcq-stem') : box
        host?.insertAdjacentElement(box.type === 'radio' ? 'beforeend' : 'afterend', badge(ok, shown(q)))
      }
    }
  }, [answers, done, review, right, nums, content, headingText])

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
      for (const [k, v] of Object.entries(ansRef.current)) if (v === id && content.qs[k]?.type === 'heading') patch[k] = undefined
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
      if (c) {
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
  }, [done, setAns, content])

  // ---------- Workshop (words before the hand-in, paraphrase table and evidence hunt after it)
  const [wsOpen, setWsOpen] = useState(false)
  const [wsDone, setWsDone] = useState(() => workshopDone.filter((d) => BEFORE_STEPS.includes(d)))
  const wsRef = useRef(null)
  const engine = useRef(null)
  const [extras, setExtras] = useState(null)
  useEffect(() => {
    const open = () => content.workshop && setWsOpen(true)
    window.addEventListener('ielts-open-workshop', open)
    return () => window.removeEventListener('ielts-open-workshop', open)
  }, [content.workshop])
  useEffect(() => {
    if (!review || !loadExtras || !content.workshop) return undefined
    let alive = true
    loadExtras().then(
      (x) => alive && x && (x.ptab?.length || x.evid?.length) && setExtras(x),
      () => {}
    )
    return () => {
      alive = false
    }
  }, [review, loadExtras, content.workshop])
  useEffect(() => {
    if (!wsOpen || !wsRef.current || !content.workshop) return undefined
    engine.current = mountWorkshop(wsRef.current, content.workshop, {
      done: wsDone,
      after: extras,
      onMark: (id) => {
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
  }, [wsOpen, content.workshop])
  useEffect(() => {
    engine.current?.setAfter(extras)
  }, [extras])
  useEffect(() => {
    // Tell the gate how many parts there are, so it can count them.
    if (content.workshop) window.postMessage({ type: 'ielts-workshop-progress', total: BEFORE_STEPS.length, done: wsDone }, '*')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [content.workshop])

  const goTo = (q) => {
    setCur(q)
    const t = content.qs[q]
    const inPassage = t?.type === 'heading'
    if (window.matchMedia('(max-width: 899px)').matches) setTab(inPassage ? 'passage' : 'questions')
    setTimeout(() => {
      const el = inPassage
        ? passRef.current?.querySelector(`.para-dropzone[data-qnum="${q}"]`)
        : t?.type === 'multi'
          ? qRef.current?.querySelector('input[name=qm]')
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
        {mm && !review && <span className={`nr-timer${left < 60 ? ' low' : ''}`} title="Suggested time">{left ? mm : "Time's up"}</span>}
      </div>
      <div className="nr-tabs" role="tablist">
        <button type="button" className={tab === 'passage' ? 'on' : ''} onClick={() => setTab('passage')}>
          Passage
        </button>
        <button type="button" className={tab === 'questions' ? 'on' : ''} onClick={() => setTab('questions')}>
          Questions · {answered}/{nums.length}
        </button>
      </div>
      <div className="nr-panes">
        <div ref={passRef} className={`passage-container${tab === 'passage' ? '' : ' hide'}`} />
        <div ref={qRef} className={`questions-container${tab === 'questions' ? '' : ' hide'}`} />
      </div>
      {wsOpen && (
        <div className="nw">
          <style>{WORKSHOP_CSS}</style>
          <div className="ws-top">
            <div>
              <div className="ws-title">📖 Workshop</div>
              <div className="ws-sub">{content.title}</div>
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
        {nums.map((q) => (
          <button
            type="button"
            key={q}
            onClick={() => goTo(q)}
            aria-label={`Question ${q}`}
            className={`nb${isAnswered(content, ans, q) ? ' done' : ''}${q === cur ? ' cur' : ''}${review ? (right.has(String(q)) ? ' ok' : ' no') : ''}`}
          >
            {q}
          </button>
        ))}
      </nav>
    </div>
  )
}
