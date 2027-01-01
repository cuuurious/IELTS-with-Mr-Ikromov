import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { isAnswered, questionNumbers } from '../../lib/nativeAnswers'
import { LISTENING_CSS } from './nativeListeningCss'

/*
 * The site's own Listening screen (2026-12-19). It shows a Listening part (or a whole 4-part test) from
 * /native/*.json inside the site, with the real-test look of the old page: the same question layout, answer
 * boxes, drag-and-drop letters and "choose TWO" boxes, and the question bar at the bottom.
 * The screen never has the answers. It hands the student's answers to its parent (onChange), and the parent
 * asks the server to mark them. After marking, `review` = { right: [...], wrong: [...], key: { q: [answers] } }
 * puts a tick or the correct answer next to each question.
 *
 * Audio: like the real test it plays once, with no pause or rewind, until the answers are marked. In the review
 * the student gets normal controls to listen again.
 */
export default function NativeListening({ content, answers, onChange, review = null, locked = false, marks = null }) {
  const [part, setPart] = useState(0)
  const [cur, setCur] = useState(content.parts[0]?.from || 1)
  const [flags, setFlags] = useState({})
  const [started, setStarted] = useState(false)
  const [audioState, setAudioState] = useState('')
  const hostRef = useRef(null)
  const audioRef = useRef(null)
  const ansRef = useRef(answers || {})
  ansRef.current = answers || {}
  const selChip = useRef(null)
  const P = content.parts[part] || content.parts[0]
  const nums = useMemo(() => questionNumbers(content), [content])
  const right = useMemo(() => new Set((review?.right || []).map(String)), [review])
  const wrong = useMemo(() => new Set((review?.wrong || []).map(String)), [review])
  const done = locked || !!review

  const setAns = useCallback(
    (patch) => {
      const next = { ...ansRef.current, ...patch }
      for (const k of Object.keys(patch)) if (patch[k] === undefined) delete next[k]
      ansRef.current = next
      onChange?.(next)
    },
    [onChange]
  )

  // Put the part's questions on the screen once per part; the answers are written into the boxes below.
  useEffect(() => {
    const host = hostRef.current
    if (!host) return
    host.innerHTML = P.html
    host.querySelectorAll('img').forEach((img) => img.setAttribute('loading', 'lazy'))
  }, [P])

  // Answers -> boxes (also after a draft comes back), and the review marks.
  useEffect(() => {
    const host = hostRef.current
    if (!host) return
    const ans = answers || {}
    host.querySelectorAll('input.gap').forEach((i) => {
      if (document.activeElement !== i) i.value = ans[i.dataset.q] || ''
      i.disabled = done
    })
    host.querySelectorAll('input[type=radio]').forEach((i) => {
      i.checked = ans[i.dataset.q] === i.value
      i.disabled = done
    })
    host.querySelectorAll('input.pick').forEach((i) => {
      i.checked = (ans[`p${i.dataset.g}`] || []).includes(i.value)
      i.disabled = done
    })
    host.querySelectorAll('.zone').forEach((z) => {
      const id = ans[z.dataset.q]
      z.textContent = id || z.dataset.q
      z.classList.toggle('filled', !!id)
    })
    host.querySelectorAll('.chip').forEach((c) => {
      const used = Object.entries(ans).some(([q, v]) => v === c.dataset.id && host.querySelector(`.zone[data-q="${q}"][data-grp="${c.dataset.grp}"]`))
      c.style.display = used ? 'none' : ''
      c.setAttribute('draggable', done ? 'false' : 'true')
    })
    host.querySelectorAll('.q').forEach((el) => el.classList.toggle('cur', String(el.dataset.q) === String(cur)))
    // review marks
    host.querySelectorAll('.nl-fb').forEach((el) => el.remove())
    if (review) {
      for (let q = P.from; q <= P.to; q += 1) {
        const t = content.qs[q]
        if (!t || t.type === 'none') continue
        if (t.type === 'pick' && t.idx > 0) continue
        const host2 = host.querySelector(`.q[data-q="${q}"]`) || host.querySelector(`.q[data-q2="${q}"]`)
        if (!host2) continue
        let ok
        let correct
        if (t.type === 'pick') {
          const group = nums.filter((n) => content.qs[n]?.type === 'pick' && content.qs[n].g === t.g)
          const got = group.filter((n) => right.has(String(n))).length
          ok = got === group.length
          correct = (review.key?.[q] || []).join(' & ')
          const sp = document.createElement('span')
          sp.className = `nl-fb ${ok ? 'ok' : 'no'}`
          sp.textContent = ok ? `✔ ${got}/${group.length}` : correct ? `✘ ${got}/${group.length} · Answer: ${correct}` : `✘ ${got}/${group.length} · Not answered`
          host2.appendChild(sp)
          continue
        }
        ok = right.has(String(q))
        const acc = review.key?.[q] || []
        correct = Array.isArray(acc) ? (acc.length ? acc[0] + (acc.length > 1 ? ` (also: ${acc.slice(1).join(' / ')})` : '') : '') : String(acc)
        const sp = document.createElement('span')
        sp.className = `nl-fb ${ok ? 'ok' : 'no'}`
        sp.textContent = ok ? '✔' : correct ? `✘ Answer: ${correct}` : '✘ Not answered'
        const tgt = host2.querySelector('input.gap,.zone')
        if (tgt) tgt.insertAdjacentElement('afterend', sp)
        else host2.appendChild(sp)
      }
    }
  }, [answers, P, done, review, right, cur, content, nums])

  // Mistake notebook: the questions to fix have a red frame until the answers are checked.
  useEffect(() => {
    const host = hostRef.current
    if (!host || !marks?.length || review) return undefined
    const made = []
    for (const q of marks) {
      const el = host.querySelector(`.q[data-q="${q}"]`) || host.querySelector(`[data-q2="${q}"]`) || host.querySelector(`[data-q="${q}"]`)
      if (el) {
        el.classList.add('nl-old')
        made.push(el)
      }
    }
    return () => made.forEach((el) => el.classList.remove('nl-old'))
  }, [marks, review, P])

  // One set of listeners for the whole part (the boxes are plain HTML from the content file).
  useEffect(() => {
    const host = hostRef.current
    if (!host) return undefined
    const zoneGroupOf = (q) => host.querySelector(`.zone[data-q="${q}"]`)?.dataset.grp
    const place = (zone, id) => {
      const grp = zone.dataset.grp
      const patch = {}
      for (const [k, v] of Object.entries(ansRef.current)) if (v === id && zoneGroupOf(k) === grp) patch[k] = undefined
      patch[zone.dataset.q] = id
      setAns(patch)
    }
    const onInput = (e) => {
      const i = e.target
      if (i.matches('input.gap')) {
        setCur(Number(i.dataset.q))
        setAns({ [i.dataset.q]: i.value.slice(0, 200) })
      }
    }
    const onChangeEv = (e) => {
      const i = e.target
      if (i.matches('input[type=radio]')) {
        setCur(Number(i.dataset.q))
        setAns({ [i.dataset.q]: i.value })
      } else if (i.matches('input.pick')) {
        const g = i.dataset.g
        const all = [...host.querySelectorAll(`input.pick[data-g="${g}"]`)]
        const on = all.filter((x) => x.checked)
        if (on.length > (Number(i.dataset.max) || 2)) {
          i.checked = false
          return
        }
        setCur(Number(g))
        setAns({ [`p${g}`]: on.map((x) => x.value) })
      }
    }
    const onFocus = (e) => {
      if (e.target.matches?.('input.gap')) setCur(Number(e.target.dataset.q))
    }
    const onClick = (e) => {
      if (done) return
      const chip = e.target.closest('.chip')
      if (chip && host.contains(chip)) {
        host.querySelectorAll('.chip').forEach((x) => x.classList.remove('sel'))
        selChip.current = chip
        chip.classList.add('sel')
        return
      }
      const zone = e.target.closest('.zone')
      if (zone && host.contains(zone)) {
        setCur(Number(zone.dataset.q))
        const c = selChip.current
        if (c && c.dataset.grp === zone.dataset.grp) {
          place(zone, c.dataset.id)
          c.classList.remove('sel')
          selChip.current = null
        } else if (ansRef.current[zone.dataset.q]) setAns({ [zone.dataset.q]: undefined })
      }
    }
    const onDragStart = (e) => {
      const chip = e.target.closest?.('.chip')
      if (!chip) return
      if (done) {
        e.preventDefault()
        return
      }
      e.dataTransfer.setData('text/plain', `${chip.dataset.grp}|${chip.dataset.id}`)
    }
    const onDragOver = (e) => {
      const zone = e.target.closest?.('.zone')
      if (zone) {
        e.preventDefault()
        zone.classList.add('over')
      }
    }
    const onDragLeave = (e) => e.target.closest?.('.zone')?.classList.remove('over')
    const onDrop = (e) => {
      const zone = e.target.closest?.('.zone')
      if (!zone) return
      e.preventDefault()
      zone.classList.remove('over')
      if (done) return
      const [g, id] = String(e.dataTransfer.getData('text/plain') || '').split('|')
      if (g === zone.dataset.grp && id) place(zone, id)
    }
    host.addEventListener('input', onInput)
    host.addEventListener('change', onChangeEv)
    host.addEventListener('focusin', onFocus)
    host.addEventListener('click', onClick)
    host.addEventListener('dragstart', onDragStart)
    host.addEventListener('dragover', onDragOver)
    host.addEventListener('dragleave', onDragLeave)
    host.addEventListener('drop', onDrop)
    return () => {
      host.removeEventListener('input', onInput)
      host.removeEventListener('change', onChangeEv)
      host.removeEventListener('focusin', onFocus)
      host.removeEventListener('click', onClick)
      host.removeEventListener('dragstart', onDragStart)
      host.removeEventListener('dragover', onDragOver)
      host.removeEventListener('dragleave', onDragLeave)
      host.removeEventListener('drop', onDrop)
    }
  }, [done, setAns])

  // Audio: once, no pause, like the test. After marking: normal controls.
  useEffect(() => {
    const a = audioRef.current
    if (!a) return undefined
    const onEnd = () => setAudioState('Audio finished')
    const onErr = () => setAudioState('The audio could not load. Check your connection.')
    a.addEventListener('ended', onEnd)
    a.addEventListener('error', onErr)
    return () => {
      a.removeEventListener('ended', onEnd)
      a.removeEventListener('error', onErr)
    }
  }, [])
  useEffect(() => {
    if (review && audioRef.current) audioRef.current.pause()
    if (review) forget()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [review])

  // 1 Jan 2027 (Jasur): a student who leaves in the middle and comes back goes on from the same second
  // (3 seconds earlier), not from the start. Kept on this device for 6 hours.
  const placeKey = content.audio ? `mri-listen-at:${content.audio}` : ''
  const saved = useMemo(() => {
    try {
      const v = JSON.parse(localStorage.getItem(placeKey) || 'null')
      return v && Date.now() - v.when < 6 * 3600 * 1000 && v.at > 5 ? v.at : 0
    } catch {
      return 0
    }
  }, [placeKey])
  const forget = () => {
    try {
      if (placeKey) localStorage.removeItem(placeKey)
    } catch {
      /* private mode */
    }
  }
  useEffect(() => {
    const a = audioRef.current
    if (!a || !placeKey || review) return undefined
    let last = 0
    const keep = () => {
      if (a.paused || Date.now() - last < 2000) return
      last = Date.now()
      try {
        localStorage.setItem(placeKey, JSON.stringify({ at: a.currentTime, when: Date.now() }))
      } catch {
        /* private mode */
      }
    }
    a.addEventListener('timeupdate', keep)
    a.addEventListener('ended', forget)
    return () => {
      a.removeEventListener('timeupdate', keep)
      a.removeEventListener('ended', forget)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [placeKey, review])
  const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`

  const play = () => {
    setStarted(true)
    const a = audioRef.current
    if (a && saved) {
      const go = () => {
        try {
          a.currentTime = Math.max(0, saved - 3)
        } catch {
          /* not seekable yet */
        }
      }
      if (a.readyState >= 1) go()
      else a.addEventListener('loadedmetadata', go, { once: true })
    }
    a
      ?.play()
      .then(() => setAudioState('Audio is playing'))
      .catch(() => setAudioState('The audio could not start. Press Play again.'))
  }

  const goTo = (q) => {
    const idx = content.parts.findIndex((p) => q >= p.from && q <= p.to)
    if (idx >= 0 && idx !== part) setPart(idx)
    setCur(q)
    setTimeout(() => {
      const el = hostRef.current?.querySelector(`[data-q="${q}"],[data-q2="${q}"]`)
      const t = el?.closest('.q') || el
      t?.scrollIntoView({ block: 'center', behavior: 'smooth' })
      const inp = t?.querySelector?.('input.gap')
      if (inp && !done) inp.focus({ preventScroll: true })
    }, 30)
  }
  const ans = answers || {}
  const partNums = (p) => nums.filter((q) => q >= p.from && q <= p.to)
  const mark = (q) => {
    if (!review) return ''
    const t = content.qs[q]
    if (!t || t.type === 'none') return ''
    return right.has(String(q)) ? ' ok' : wrong.has(String(q)) ? ' no' : ' no'
  }

  return (
    <div className="nl">
      <style>{LISTENING_CSS}</style>
      <div className="nl-audio">
        <span className="nl-audio-ic" aria-hidden="true">🎧</span>
        <div className="nl-audio-txt">
          <b>{content.title || 'Listening'}</b>
          <span>{review ? 'Review: listen again and look at your answers.' : audioState || (started ? 'Audio is playing' : saved ? `Welcome back. Press Play to go on from ${mmss(Math.max(0, saved - 3))}.` : 'Press Play when you are ready. The audio plays once.')}</span>
        </div>
        {content.audio && !review && !started && (
          <button type="button" className="nl-play" onClick={play}>
            ▶ Play
          </button>
        )}
        {/* eslint-disable-next-line jsx-a11y/media-has-caption */}
        <audio ref={audioRef} preload="auto" src={content.audio || undefined} controls={!!review} className={review ? 'nl-audio-el' : 'nl-hidden'} />
      </div>
      <main className="nl-main">
        <div className="banner">
          <b>Part {P.n}</b>Listen and answer questions {P.range}.
        </div>
        <div ref={hostRef} className="nl-q" />
      </main>
      <nav className="nl-bar" aria-label="Questions">
        {content.parts.map((p, i) => {
          const qs = partNums(p)
          const n = qs.filter((q) => isAnswered(content, ans, q)).length
          return (
            <div
              key={p.n}
              role="button"
              tabIndex={0}
              className={`pt${i === part ? ' act' : ''}`}
              onClick={() => i !== part && goTo(p.from)}
              onKeyDown={(e) => e.key === 'Enter' && i !== part && goTo(p.from)}
            >
              <span>Part {p.n}</span>
              <span className="cnt">
                {n} of {qs.length}
              </span>
              <span className="nums">
                {qs.map((q) => (
                  <button
                    type="button"
                    key={q}
                    className={`nb${isAnswered(content, ans, q) ? ' done' : ''}${q === cur ? ' cur' : ''}${flags[q] ? ' flag' : ''}${!review && marks?.includes(q) ? ' old' : ''}${mark(q)}`}
                    onClick={(e) => {
                      e.stopPropagation()
                      goTo(q)
                    }}
                    onContextMenu={(e) => {
                      e.preventDefault()
                      setFlags((f) => ({ ...f, [q]: !f[q] }))
                    }}
                    aria-label={`Question ${q}`}
                  >
                    {q}
                  </button>
                ))}
              </span>
            </div>
          )
        })}
      </nav>
    </div>
  )
}
