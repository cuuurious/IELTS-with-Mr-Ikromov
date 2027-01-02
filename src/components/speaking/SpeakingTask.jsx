import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { keepScreenOn, micErrorText } from '../../lib/micHelp'
import { supabase } from '../../lib/supabaseClient'
import { LIMITS, SPEAKING_PARTS, buildSteps, fetchVoice, fmtTime, linesOf, loadSpeakingSet, modelFor, parseSpeakingUrl, setTitle, withMockPart1 } from '../../lib/speaking'
import CoinPurse from '../coins/CoinPurse'
import SpeakingFeedback, { MicIcon } from './SpeakingFeedback'
import { checkSpeakingPart, joinSpeakingResults, starsToday } from '../../lib/practiceAi'
import { GetReady, targets } from './speakingPrep'

/*
 * SPEAKING TEST SCREEN (2026-11-05). Works like the real test: the
 * examiner asks each question out loud (a natural recorded voice), the
 * student's answer is recorded straight away, and "I've finished" moves
 * on. Part 2 shows the cue card with one minute to prepare and notes,
 * then up to two minutes of speaking. At the end the student hands in;
 * the recordings are marked by AI (band per criterion, comments, their
 * answer at Band 8, "Say it better" sentences, exercises).
 *
 * Props: task (homework task, html_url "speaking:<set>#part"), studentId,
 * onClose, onChanged. `preview` (teachers): no hand-in, model answers at
 * the end.
 *
 * `course` (2026-12-18): one speaking topic of a Practice course lesson
 * ({ title, load, voice, submit, row }), kept in pcourse_results.
 * With `course.hand` (Foundation, 2026-12-29, src/lib/fcourseSpeaking.js) the course brings its own steps,
 * saves every answer straight away and hands in by itself. `leaveRef`: the frame around this screen owns the
 * Back button and asks us through it.
 *
 * Students only HEAR the questions, everywhere (course, homework, Practice Bank, mocks; 2026-12-29): they
 * copied the words into AI and read the answer out. The Part 2 card stays, as in the real test. A question
 * that could not be played is shown, so nobody is stuck. The teacher preview still shows the words.
 */

const pickMime = () => {
  if (typeof MediaRecorder === 'undefined') return ''
  for (const m of ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/aac']) {
    try {
      if (MediaRecorder.isTypeSupported(m)) return m
    } catch {
      /* ignore */
    }
  }
  return ''
}

// A tiny silent sound, played inside the Start tap so phones let the
// examiner's voice play afterwards.
function silentWav() {
  const n = 800
  const buf = new ArrayBuffer(44 + n * 2)
  const v = new DataView(buf)
  const w = (o, str) => [...str].forEach((ch, i) => v.setUint8(o + i, ch.charCodeAt(0)))
  w(0, 'RIFF')
  v.setUint32(4, 36 + n * 2, true)
  w(8, 'WAVE')
  w(12, 'fmt ')
  v.setUint32(16, 16, true)
  v.setUint16(20, 1, true)
  v.setUint16(22, 1, true)
  v.setUint32(24, 16000, true)
  v.setUint32(28, 32000, true)
  v.setUint16(32, 2, true)
  v.setUint16(34, 16, true)
  w(36, 'data')
  v.setUint32(40, n * 2, true)
  let bin = ''
  new Uint8Array(buf).forEach((x) => (bin += String.fromCharCode(x)))
  return `data:audio/wav;base64,${btoa(bin)}`
}

// A slim live microphone level (so students see they are being heard).
function Level({ analyser, on }) {
  const [bars, setBars] = useState(Array(14).fill(0.08))
  useEffect(() => {
    if (!analyser || !on) {
      setBars(Array(14).fill(0.08))
      return undefined
    }
    const data = new Uint8Array(analyser.frequencyBinCount)
    let raf
    const tick = () => {
      analyser.getByteFrequencyData(data)
      const step = Math.floor(data.length / 28)
      setBars(Array.from({ length: 14 }, (_, i) => Math.max(0.08, Math.min(1, data[(i + 1) * step] / 200))))
      raf = requestAnimationFrame(tick)
    }
    tick()
    return () => cancelAnimationFrame(raf)
  }, [analyser, on])
  return (
    <span className="flex h-7 items-center gap-[3px]" aria-hidden="true">
      {bars.map((b, i) => (
        <span key={i} className="w-[4px] rounded-full bg-coral transition-[height] duration-75" style={{ height: `${Math.round(6 + b * 22)}px` }} />
      ))}
    </span>
  )
}

// 1 Jan 2027: some microphones record pure silence (muted, wrong microphone chosen, or another app holds it).
// After 5 seconds of an answer with no sound at all, tell the student at once instead of after hand-in.
function NoSound({ analyser, on }) {
  const [quiet, setQuiet] = useState(false)
  useEffect(() => {
    setQuiet(false)
    if (!analyser || !on) return undefined
    const data = new Uint8Array(analyser.fftSize)
    const started = Date.now()
    let heard = false
    let raf
    const tick = () => {
      analyser.getByteTimeDomainData(data)
      for (let i = 0; i < data.length && !heard; i += 1) if (Math.abs(data[i] - 128) > 3) heard = true
      if (heard) return setQuiet(false)
      if (Date.now() - started > 5000) setQuiet(true)
      raf = requestAnimationFrame(tick)
      return undefined
    }
    tick()
    return () => cancelAnimationFrame(raf)
  }, [analyser, on])
  if (!quiet) return null
  return (
    <p role="alert" className="rounded-[12px] bg-coral/15 px-3 py-2 text-[13px] font-extrabold text-coral">
      Your microphone sends no sound. Check it is not muted (the mic key on the laptop or the headset), close Telegram, Zoom or other call apps, then leave the test and start again.
    </p>
  )
}
// The examiner "speaking" — soft moving bars, no robot face.
function Voice({ on }) {
  return (
    <span className="flex h-6 items-end gap-[3px]" aria-hidden="true">
      {[0, 1, 2, 3, 4].map((i) => (
        <span key={i} className={`w-[4px] rounded-full bg-white/90 ${on ? 'animate-pulse' : ''}`} style={{ height: on ? `${10 + ((i * 7) % 14)}px` : '6px', animationDelay: `${i * 120}ms` }} />
      ))}
    </span>
  )
}

/** Why the first try waits for the teacher, from what the screen noted (same limits as migration 204). */
function heldWhy(attempt) {
  const p = attempt?.results?.speaking?.process
  if (!p || attempt.attempt_no !== 1) return ''
  const why = [p.starts >= 2 && `the test was started ${p.starts} times`, (p.leaves >= 2 || p.away >= 30) && 'you left the page during the test'].filter(Boolean)
  return why.length ? `, because ${why.join(' and ')}` : ''
}

export default function SpeakingTask({ task, studentId, onClose, onChanged, preview = false, mock = null, course = null, bank = null, leaveRef: outerLeave = null }) {
  // bank (30 Dec 2026): a Speaking topic or full test from the Practice Bank ({ source }). The real-test flow,
  // then each part is marked by the AI for one star (practice-ai-check), with the model answers after.
  // mock (2026-11-05): a speaking mock ({ id, status, band, results }) from
  // speaking_mocks instead of a homework task; marked the same way.
  const table = course ? 'pcourse_results' : mock ? 'speaking_mocks' : 'homework_attempts'
  const markBody = (id) => (course ? { action: 'pcourse_speaking', resultId: id } : mock ? { action: 'speaking_task', mockId: id } : { action: 'speaking_task', attemptId: id })
  const ref = useMemo(() => (course ? { setId: null, part: 'full' } : parseSpeakingUrl(task.html_url)), [task.html_url, course])
  const [set, setSet] = useState(null)
  const [stage, setStage] = useState('loading') // loading | intro | run | review | saving | feedback | error
  const [error, setError] = useState('')
  const [voice, setVoice] = useState(null) // text -> url (null while loading)
  const [idx, setIdx] = useState(0)
  const [speaking, setSpeaking] = useState(false)
  const [takes, setTakes] = useState({}) // key -> { blob, url, secs }
  const [recKey, setRecKey] = useState(null)
  const [elapsed, setElapsed] = useState(0)
  const [prepLeft, setPrepLeft] = useState(LIMITS.prep)
  const [notes, setNotes] = useState({})
  const [showText, setShowText] = useState(true)
  const listenOnly = !preview
  const own = Boolean(course?.hand) // Foundation: own steps, own saving and marking
  const [unheard, setUnheard] = useState({}) // listenOnly: lines that had no sound, shown as text
  const [again, setAgain] = useState({}) // listenOnly: questions already asked a second time
  const [attempt, setAttempt] = useState(null) // latest handed-in attempt (results)
  const [analyser, setAnalyser] = useState(null)
  const wakeRef = useRef(null)
  // 2027-01-01 (Jasur, students used AI): Intensive and Practice Bank tests note leaving the page and starting again.
  const watched = Boolean(course && !own) || Boolean(bank)
  const startsKey = `mri-sp-starts:${course?.key || bank?.source || task.id}`
  const proc = useRef({ leaves: 0, away: 0, starts: 0, gone: 0 })
  const startRef = useRef(null)
  // 2027-01-02: Intensive work with a hint (migration 204) waits for the teacher. The student is told here, or they think the points are lost.
  const [held, setHeld] = useState(null)
  const aiStatus = attempt?.results?.ai?.status
  const heldStep = course && !own && attempt ? course.stepId : null
  useEffect(() => {
    if (!heldStep) return undefined
    let off = false
    supabase.rpc('pcourse_my_held', { p_step: heldStep }).then(({ data }) => !off && setHeld(data?.speaking || null), () => {})
    return () => {
      off = true
    }
  }, [heldStep, aiStatus, attempt?.id])

  const streamRef = useRef(null)
  const audioRef = useRef(null)
  const recRef = useRef(null)
  const chunksRef = useRef([])
  const startedAtRef = useRef(0)
  const timerRef = useRef(null)
  const ctxRef = useRef(null)
  const stepsRef = useRef([])
  const idxRef = useRef(0)
  const stoppedRef = useRef(false)

  const part = ref?.part || 'full'
  // Homework (2026-11-05): before each question a "Get ready" step with the
  // words, grammar and a quick practice from its Band 8 answer. Mocks and
  // the teacher preview keep the real-test flow.
  const coached = !mock && !preview && !course && !bank
  const steps = useMemo(() => {
    if (!set) return []
    if (course?.steps) return course.steps(set)
    const base = buildSteps(set.content, part)
    if (!coached) return base
    const has = (key) => {
      const m = modelFor(set.content, key)
      return Boolean(m?.phrases?.length || m?.grammar?.length)
    }
    const out = []
    base.forEach((st, i) => {
      const nx = base[i + 1]
      if (st.type === 'say' && nx?.type === 'answer' && !nx.long && has(nx.key)) out.push({ type: 'ready', key: nx.key, q: nx.q })
      if (st.type === 'say' && nx?.type === 'cue') {
        const long = base.find((x) => x.type === 'answer' && x.long)
        if (long && has(long.key)) out.push({ type: 'ready', key: long.key, q: long.q, long: true })
      }
      out.push(st)
    })
    return out
  }, [set, part, coached, course])
  stepsRef.current = steps
  const answerSteps = useMemo(() => steps.filter((s) => s.type === 'answer'), [steps])
  const step = steps[idx] || null

  // ---------- load the set and the latest handed-in try ----------
  useEffect(() => {
    let cancelled = false
    if (!ref) {
      setError('This speaking test link is broken.')
      setStage('error')
      return undefined
    }
    ;(async () => {
      try {
        let s = course ? await course.load() : await loadSpeakingSet(ref.setId)
        // A mock on a Part 2 & 3 topic gets its Part 1 from the Part 1 bank.
        if ((mock || bank?.mock) && ref.part === 'full') s = await withMockPart1(s, mock?.id || bank.mock).catch(() => s)
        if (cancelled) return
        setSet(s)
        if (course) {
          if (course.row) setAttempt(course.row)
          setStage(course.row ? 'feedback' : course.hand && s.done && !course.steps(s).length ? 'review' : 'intro')
          return
        }
        if (mock?.results?.speaking) {
          setAttempt({ id: mock.id, attempt_no: 1, submitted_at: mock.submitted_at, band: mock.band, results: mock.results })
          setStage('feedback')
          return
        }
        if (!preview && !mock && !bank && task.id && studentId) {
          const { data } = await supabase
            .from('homework_attempts')
            .select('id, attempt_no, submitted_at, band, results')
            .eq('task_id', task.id)
            .eq('user_id', studentId)
            .not('submitted_at', 'is', null)
            .order('submitted_at', { ascending: false })
            .limit(1)
          if (cancelled) return
          const last = data?.[0]
          if (last?.results?.speaking) {
            setAttempt(last)
            setStage('feedback')
            return
          }
        }
        setStage('intro')
      } catch (e) {
        if (!cancelled) {
          setError(e.message || 'Could not open the test.')
          setStage('error')
        }
      }
    })()
    return () => {
      cancelled = true
    }
  }, [ref, task.id, studentId, preview, mock, course, bank])

  // Prepare the examiner's voice while the student reads the intro.
  useEffect(() => {
    if (!set || stage !== 'intro' || voice) return
    let cancelled = false
    // Borrowed Part 1 topics (mocks) are voiced from their own sets.
    const borrowed = (set.content?.part1 || []).filter((t) => t.from)
    Promise.all([
      course ? course.voice(linesOf(steps), steps) : fetchVoice(set.id, linesOf(steps)),
      ...borrowed.map((t) => fetchVoice(t.from, [t.intro, ...(t.questions || []).map((q) => q.q)].map((x) => String(x || '').replace(/\s+/g, ' ').trim()).filter(Boolean))),
    ]).then((all) => !cancelled && setVoice(Object.assign({}, ...all)))
    const t = setTimeout(() => !cancelled && setVoice((v) => v || {}), 45000)
    return () => {
      cancelled = true
      clearTimeout(t)
    }
  }, [set, stage, steps, voice, course])

  // While marking, check every few seconds.
  useEffect(() => {
    if (own || bank || stage !== 'feedback' || attempt?.results?.ai?.status !== 'processing') return undefined
    const t = setInterval(async () => {
      const { data } = await supabase.from(table).select(mock || course ? 'id, submitted_at, band, results' : 'id, attempt_no, submitted_at, band, results').eq('id', attempt.id).maybeSingle()
      if (data && data.results?.ai?.status !== 'processing' && (!course || data.results?.ai)) {
        setAttempt(data)
        onChanged?.()
      }
    }, 5000)
    return () => clearInterval(t)
  }, [stage, attempt, onChanged, table, own])

  // ---------- clean up ----------
  const stopAll = useCallback(() => {
    stoppedRef.current = true
    clearInterval(timerRef.current)
    try {
      audioRef.current?.pause()
    } catch {
      /* ignore */
    }
    try {
      window.speechSynthesis?.cancel()
    } catch {
      /* ignore */
    }
    try {
      if (recRef.current && recRef.current.state !== 'inactive') recRef.current.stop()
    } catch {
      /* ignore */
    }
    streamRef.current?.getTracks().forEach((t) => t.stop())
    streamRef.current = null
    try {
      wakeRef.current?.release?.()
    } catch {
      /* ignore */
    }
    wakeRef.current = null
    try {
      ctxRef.current?.close()
    } catch {
      /* ignore */
    }
    ctxRef.current = null
    setAnalyser(null)
  }, [])
  useEffect(() => stopAll, [stopAll])

  // ---------- the engine ----------
  const goTo = useCallback((i) => {
    idxRef.current = i
    setIdx(i)
  }, [])

  const next = useCallback(() => {
    if (stoppedRef.current) return
    const i = idxRef.current + 1
    if (i >= stepsRef.current.length) {
      stopAll()
      setStage('review')
      return
    }
    goTo(i)
  }, [goTo, stopAll])

  const say = useCallback(
    (text) => {
      setSpeaking(true)
      const done = () => {
        setSpeaking(false)
        setTimeout(next, 350)
      }
      const silent = () => listenOnly && setUnheard((o) => ({ ...o, [text]: true }))
      const url = voice?.[text]
      const a = audioRef.current
      if (url && a) {
        a.onended = done
        a.onerror = () => fallback()
        a.src = url
        a.play().catch(() => fallback())
        return
      }
      fallback()
      function fallback() {
        try {
          const synth = window.speechSynthesis
          if (!synth) throw new Error('no voice')
          synth.cancel()
          const u = new SpeechSynthesisUtterance(text)
          u.lang = 'en-GB'
          const v = synth.getVoices().find((x) => /en-GB/i.test(x.lang) && /natural|google|female|libby|sonia/i.test(x.name)) || synth.getVoices().find((x) => /en-GB/i.test(x.lang))
          if (v) u.voice = v
          u.rate = 0.95
          if (listenOnly) {
            // No voice on this device: some browsers say so, some just stay quiet.
            let over = false
            const finish = (heard) => {
              if (over) return
              over = true
              clearTimeout(quiet)
              if (!heard) silent()
              done()
            }
            const quiet = setTimeout(() => {
              if (over) return
              over = true
              synth.cancel()
              silent()
              done()
            }, 5000)
            u.onstart = () => clearTimeout(quiet)
            u.onend = () => finish(true)
            u.onerror = () => finish(false)
          } else {
            u.onend = done
            u.onerror = done
          }
          synth.speak(u)
        } catch {
          silent()
          setTimeout(done, Math.min(9000, 1200 + text.length * 55))
        }
      }
    },
    [voice, next, listenOnly]
  )

  const finishAnswer = useCallback(() => {
    const rec = recRef.current
    clearInterval(timerRef.current)
    if (rec && rec.state !== 'inactive') rec.stop()
    else next()
  }, [next])

  const startAnswer = useCallback(
    (s, retry = false) => {
      const stream = streamRef.current
      if (!stream) {
        next()
        return
      }
      // Some browsers (Edge on Windows) refuse to start with a chosen
      // format: try the browser's own format, then a fresh microphone.
      const make = (st) => {
        const mime = pickMime()
        for (const opts of mime ? [{ mimeType: mime }, null] : [null]) {
          try {
            const r = opts ? new MediaRecorder(st, opts) : new MediaRecorder(st)
            r.start(1000)
            return r
          } catch {
            /* try the next way */
          }
        }
        return null
      }
      let rec = make(stream)
      if (!rec) {
        navigator.mediaDevices
          .getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } })
          .then((fresh) => {
            stream.getTracks().forEach((t) => t.stop())
            streamRef.current = fresh
            if (retry) throw new Error('rec')
            startRef.current?.(s, true)
          })
          .catch(() => {
            clearInterval(timerRef.current)
            streamRef.current?.getTracks().forEach((t) => t.stop())
            streamRef.current = null
            setError('Recording could not start on this device. Close other apps that use the microphone (calls, Zoom, Telegram) or open the task in Google Chrome, then try again.')
            setStage('error')
          })
        return
      }
      const mime = rec.mimeType
      chunksRef.current = []
      rec.ondataavailable = (e) => e.data.size && chunksRef.current.push(e.data)
      rec.onstop = () => {
        const secs = (Date.now() - startedAtRef.current) / 1000
        const blob = new Blob(chunksRef.current, { type: rec.mimeType || mime || 'audio/webm' })
        // Closed in the middle of an answer: that answer is not kept.
        if (course?.save && !stoppedRef.current && blob.size) course.save(s.key, blob, secs)
        setTakes((prev) => {
          if (prev[s.key]?.url) URL.revokeObjectURL(prev[s.key].url)
          return { ...prev, [s.key]: { blob, url: URL.createObjectURL(blob), secs } }
        })
        recRef.current = null
        setRecKey(null)
        next()
      }
      recRef.current = rec
      startedAtRef.current = Date.now()
      setElapsed(0)
      setRecKey(s.key)
      clearInterval(timerRef.current)
      timerRef.current = setInterval(() => {
        const e = (Date.now() - startedAtRef.current) / 1000
        setElapsed(e)
        if (e >= s.limit) finishAnswer()
      }, 250)
    },
    [next, finishAnswer, course]
  )
  startRef.current = startAnswer

  // The examiner may repeat a question once; the answer then starts from the beginning.
  const askAgain = () => {
    const rec = recRef.current
    if (!step || again[step.key] || steps[idx - 1]?.type !== 'say') return
    setAgain((o) => ({ ...o, [step.key]: true }))
    clearInterval(timerRef.current)
    if (rec) {
      rec.onstop = null
      if (rec.state !== 'inactive') rec.stop()
      recRef.current = null
    }
    setRecKey(null)
    goTo(idx - 1)
  }

  // Run each step when it comes up.
  useEffect(() => {
    if (stage !== 'run' || !step) return undefined
    // A start counts only once the student has met a question: a call or a lost connection before that is not a second start.
    if (watched && !proc.current.starts && (step.type === 'cue' || step.type === 'answer' || (step.type === 'say' && steps[idx + 1]?.type === 'answer'))) {
      let starts = 1
      try {
        starts = (Number(localStorage.getItem(startsKey)) || 0) + 1
        localStorage.setItem(startsKey, String(starts))
      } catch {
        /* private mode */
      }
      proc.current.starts = starts
    }
    if (step.type === 'section') {
      const t = setTimeout(next, 50)
      return () => clearTimeout(t)
    }
    if (step.type === 'say') {
      if (step.quiet) {
        const t = setTimeout(next, 50)
        return () => clearTimeout(t)
      }
      say(step.text)
      return undefined
    }
    if (step.type === 'answer') {
      startAnswer(step)
      return undefined
    }
    if (step.type === 'cue') {
      setPrepLeft(step.limit)
      const started = Date.now()
      clearInterval(timerRef.current)
      timerRef.current = setInterval(() => {
        const left = step.limit - (Date.now() - started) / 1000
        setPrepLeft(left)
        if (left <= 0) {
          clearInterval(timerRef.current)
          next()
        }
      }, 250)
      return () => clearInterval(timerRef.current)
    }
    return undefined
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage, idx])

  // Leaving the page (another tab, another app, another window) while the test runs.
  useEffect(() => {
    if (!watched || stage !== 'run') return undefined
    const p = proc.current
    const gone = () => {
      if (p.gone) return
      p.gone = Date.now()
      p.leaves += 1
    }
    const back = () => {
      if (!p.gone) return
      p.away += (Date.now() - p.gone) / 1000
      p.gone = 0
    }
    const vis = () => (document.visibilityState === 'hidden' ? gone() : back())
    document.addEventListener('visibilitychange', vis)
    window.addEventListener('blur', gone)
    window.addEventListener('focus', back)
    return () => {
      back()
      document.removeEventListener('visibilitychange', vis)
      window.removeEventListener('blur', gone)
      window.removeEventListener('focus', back)
    }
  }, [watched, stage])

  const begin = async () => {
    setError('')
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } })
      streamRef.current = stream
      try {
        const Ctx = window.AudioContext || window.webkitAudioContext
        const ctx = new Ctx()
        const src = ctx.createMediaStreamSource(stream)
        const an = ctx.createAnalyser()
        an.fftSize = 256
        src.connect(an)
        ctxRef.current = ctx
        setAnalyser(an)
      } catch {
        /* the level bars are optional */
      }
    } catch (err) {
      setError(micErrorText(err) || 'Allow the microphone, then press Start again. (In the browser bar: the lock or microphone icon → Allow.)')
      return
    }
    // Keep the screen on: a locked phone screen stops the microphone.
    keepScreenOn().then((lock) => {
      wakeRef.current = lock
    })
    // Unlock audio on phones inside this tap.
    try {
      const a = audioRef.current
      a.src = silentWav()
      await a.play().catch(() => {})
      a.pause()
    } catch {
      /* ignore */
    }
    stoppedRef.current = false
    if (watched) proc.current = { leaves: 0, away: 0, starts: 0, gone: 0 }
    setTakes({})
    setNotes({})
    goTo(0)
    setStage('run')
  }

  const leave = () => {
    const busy = stage === 'run' || ((stage === 'review' || stage === 'saving') && Object.keys(takes).length && !preview)
    if (busy && !window.confirm(own ? (stage === 'run' ? 'Stop the test? The answers you finished are saved. Next time you go on with the next question.' : 'Your answers are saved but not handed in yet. Leave now?') : stage === 'run' ? 'Stop the test? Your answers so far will be lost.' : 'Your answers are not handed in yet. Leave and lose them?')) return false
    stopAll()
    onClose?.()
    return true
  }

  // Phone / browser Back closes the test (with the same question).
  const leaveRef = useRef(leave)
  leaveRef.current = leave
  if (outerLeave) outerLeave.current = leave
  const framed = Boolean(outerLeave)
  useEffect(() => {
    if (framed) return undefined
    const marker = { ieltsSpeaking: Date.now() }
    try {
      window.history.pushState(marker, '')
    } catch {
      /* ignore */
    }
    let gone = false
    const onPop = () => {
      if (gone) return
      if (leaveRef.current() === false) {
        try {
          window.history.pushState(marker, '')
        } catch {
          /* ignore */
        }
      } else gone = true
    }
    window.addEventListener('popstate', onPop)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('popstate', onPop)
      document.body.style.overflow = prev
      if (!gone && window.history.state?.ieltsSpeaking === marker.ieltsSpeaking) {
        gone = true
        window.history.back()
      }
    }
  }, [framed])

  // ---------- hand in ----------
  const handIn = async () => {
    setStage('saving')
    setError('')
    if (own) {
      try {
        setAttempt(await course.hand())
        setStage('feedback')
        onChanged?.()
      } catch (e) {
        setError(e?.message || 'Could not hand it in.')
        setStage('review')
      }
      return
    }
    try {
      const answers = []
      for (const s of answerSteps) {
        const t = takes[s.key]
        if (!t?.blob?.size) continue
        const ext = /mp4|aac|m4a/.test(t.blob.type) ? 'm4a' : 'webm'
        const path = `${studentId}/speaking/${course ? `course-${course.key}` : mock ? `mock-${mock.id}` : task.id}-${Date.now()}-${s.key}.${ext}`
        const { error: upErr } = await supabase.storage.from('submissions').upload(path, t.blob, { contentType: t.blob.type || 'audio/webm' })
        if (upErr) throw upErr
        answers.push({ key: s.key, part: s.part, q: s.q, url: supabase.storage.from('submissions').getPublicUrl(path).data.publicUrl, secs: Math.round(t.secs) })
      }
      if (!answers.length) throw new Error('Nothing was recorded. Check the microphone and take the test again.')
      const { leaves, away, starts } = proc.current
      const process = watched ? { leaves, away: Math.round(away), starts } : undefined
      const results = { speaking: { setId: set.id, set_number: set.number, part, answers, notes, process } }
      if (bank) {
        // One AI check (one star) per part, one after another; the feedback joins them.
        const parts = [...new Set(answers.map((a) => Number(a.part) || 1))].sort()
        const stars = await starsToday()
        if (stars && stars.left < parts.length) throw new Error(`Marking this needs ${parts.length} star${parts.length === 1 ? '' : 's'} (one for each part) and you have ${stars.left} left today. Try again tomorrow, or practise one part.`)
        setAttempt({ id: null, attempt_no: 1, submitted_at: new Date().toISOString(), band: null, results: { ...results, ai: { status: 'processing' } } })
        setStage('feedback')
        const done = []
        let firstError = ''
        let held = false
        for (const p of parts) {
          const r = await checkSpeakingPart({ source: `${bank.source}#part${p}`, part: p, answers: answers.filter((a) => (Number(a.part) || 1) === p), process })
          if (r.result) done.push(r.result)
          if (r.held) held = true
          else if (!firstError) firstError = r.error
          if (r.noStars) break
        }
        const ai = joinSpeakingResults(done)
        const note = done.length < parts.length ? (firstError || 'Some parts could not be marked.') : held ? 'Your teacher listens to this test before its points count in the ranking.' : ''
        setAttempt((a) => ({ ...a, band: ai?.overall_band ?? null, results: { ...a.results, ai: ai ? { ...ai, note } : { status: 'error', error: firstError || 'Marking failed.' } } }))
        onChanged?.()
        return
      }
      const { data, error: rpcError } = course
        ? await course.submit(results)
        : mock
        ? await supabase.rpc('submit_speaking_mock', { p_id: mock.id, p_set: set.id, p_details: results })
        : await supabase.rpc('submit_homework_score', { p_task_id: task.id, p_score: null, p_max: null, p_details: results })
      if (rpcError) throw rpcError
      const row = (Array.isArray(data) ? data[0] : data) || {}
      if (!row.id) throw new Error('Could not save the attempt. Try again.')
      const saved = { id: row.id, attempt_no: row.attempt_no || 1, submitted_at: row.submitted_at || new Date().toISOString(), band: null, results: { ...results, ai: { status: 'processing' } } }
      setAttempt(saved)
      // The model answers of a course topic open only now.
      if (course) course.load().then(setSet, () => {})
      setStage('feedback')
      onChanged?.()
      // Mark it (about a minute). The screen also checks every 5 s.
      const { data: res, error: fnErr } = await supabase.functions.invoke('ai-grading', { body: markBody(row.id) })
      if (fnErr || res?.error) {
        let msg = res?.error || fnErr?.message || 'Marking failed.'
        try {
          const body = await fnErr?.context?.json?.()
          if (body?.error) msg = body.error
        } catch {
          /* ignore */
        }
        setAttempt((a) => ({ ...a, results: { ...a.results, ai: { status: 'error', error: msg } } }))
      } else if (res?.ai) {
        setAttempt((a) => ({ ...a, band: res.ai.overall_band, results: { ...a.results, ai: res.ai } }))
      }
      onChanged?.()
    } catch (e) {
      setError(e?.message || 'Could not hand it in.')
      setStage('review')
    }
  }

  // Foundation: open the test again, from the start (`fresh`) or with the questions that are still missing.
  const reopen = async (fresh) => {
    if (fresh) course.restart()
    setTakes({})
    setAgain({})
    setUnheard({})
    setError('')
    setVoice(null)
    setSet(await course.load())
    setStage('intro')
  }

  const markAgain = async () => {
    if (!attempt?.id) return
    setAttempt((a) => ({ ...a, results: { ...a.results, ai: { status: 'processing' } } }))
    const { data: res, error: fnErr } = await supabase.functions.invoke('ai-grading', { body: markBody(attempt.id) })
    if (res?.ai) setAttempt((a) => ({ ...a, band: res.ai.overall_band, results: { ...a.results, ai: res.ai } }))
    else setAttempt((a) => ({ ...a, results: { ...a.results, ai: { status: 'error', error: res?.error || fnErr?.message || 'Marking failed.' } } }))
    onChanged?.()
  }

  // ---------- screen ----------
  const answeredCount = answerSteps.filter((s) => takes[s.key]).length
  const current = step?.type === 'answer' ? answerSteps.findIndex((s) => s.key === step.key) + 1 : answeredCount
  const partNow = (() => {
    for (let i = idx; i >= 0; i -= 1) if (steps[i]?.type === 'section') return steps[i].part
    return part === 'part2' ? 2 : part === 'part3' ? 3 : 1
  })()
  const lastQuestion = (() => {
    for (let i = idx; i >= 0; i -= 1) if (steps[i]?.type === 'say' && steps[i + 1]?.type === 'answer') return steps[i].text
    return ''
  })()
  const c = set?.content || {}
  const title = course ? course.title : bank?.mock ? 'Full speaking mock' : set ? setTitle(set, part) : 'Speaking test'
  // A Part 2 & 3 topic opened as a whole (no Part 1) is not a full test.
  const partInfo = own ? SPEAKING_PARTS.full : part === 'full' && set && !(set.content?.part1 || []).some((t) => (t.questions || []).length) ? { label: 'Parts 2 & 3', minutes: '8–9 min' } : SPEAKING_PARTS[part]

  return (
    <div className="fixed inset-0 z-[70] flex flex-col bg-ink">
      <audio ref={audioRef} preload="auto" className="hidden" />
      <div className="registan-band flex shrink-0 items-center gap-2 px-2 py-2 text-white sm:gap-3 sm:px-4">
        <button type="button" onClick={leave} aria-label="Back" className="focus-ring flex h-11 shrink-0 items-center gap-1.5 rounded-[14px] bg-[#fff] px-3.5 text-[15px] font-extrabold text-[#17213a] shadow-md transition hover:bg-[#fff0c4] sm:px-4">
          <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M15 18l-6-6 6-6" />
          </svg>
          <span>Back</span>
        </button>
        <div className="min-w-0 flex-1">
          <p className="hidden truncate text-[11px] font-extrabold uppercase tracking-[0.12em] text-white/70 sm:block">{preview ? 'Teacher preview · Speaking' : mock ? 'Speaking mock' : 'Speaking'} · {partInfo?.label}</p>
          <p className="truncate text-[14px] font-extrabold text-white sm:text-[15px]">{title}</p>
        </div>
        {!mock && <CoinPurse onBand />}
        {stage === 'run' && (
          <span className="grid h-10 min-w-[64px] shrink-0 place-items-center rounded-[12px] bg-[#fff] px-2.5 font-brand text-[14px] font-semibold text-speaking">
            {current || 0}/{answerSteps.length}
          </span>
        )}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto flex w-full max-w-2xl flex-col gap-4 px-4 py-5 sm:py-8">
          {stage === 'loading' && <p className="text-sm font-semibold text-mist">Opening…</p>}
          {stage === 'error' && <p className="rounded-[14px] bg-urgent-tint px-4 py-3 text-sm font-bold text-coral">{error}</p>}

          {stage === 'intro' && set && (
            <section className="flex flex-col gap-4 rounded-[20px] border border-line bg-panel p-5 sm:p-6">
              <div>
                <p className="text-[12px] font-extrabold uppercase tracking-[0.14em] text-speaking">IELTS Speaking · {partInfo?.label} · {partInfo?.minutes}</p>
                <h2 className="mt-1 font-brand text-[22px] font-semibold leading-tight text-paper">{part === 'part2' ? c.part2?.cue : part === 'part3' ? `Discussion: ${c.part3?.theme || ''}` : part === 'part1' ? (c.part1 || []).map((t) => t.topic).join(' · ') : listenOnly ? 'Speaking test' : set.topics || set.title}</h2>
              </div>
              <ul className="flex flex-col gap-2 text-[14px] font-semibold text-paper-dim">
                {[
                  listenOnly ? 'The examiner asks each question out loud. The questions are not written, so listen carefully. Your answer is recorded straight away.' : 'The examiner asks each question out loud. Your answer is recorded straight away.',
                  ...(listenOnly ? [<>If you did not understand, press <b className="text-paper">Ask me again</b>. You can do it once for each question.</>] : []),
                  <>Answer like in the real test, then press <b className="text-paper">I’ve finished</b>. {part === 'part3' ? 'Give your opinion, a reason and an example.' : part === 'part2' ? 'Use your notes.' : partInfo?.label === 'Parts 2 & 3' ? 'Part 3: give your opinion, a reason and an example.' : 'Part 1: 2–4 sentences with a reason.'}</>,
                  ...(part === 'full' || part === 'part2' ? ['Part 2: one minute to make notes, then speak for up to two minutes.'] : []),
                  ...(own || watched ? ['You can’t record an answer twice, so think, then speak. Try to finish the test in one go.'] : []),
                  ...(watched ? ['Stay on this page until the end. If you leave it or start the test again, your points may wait until your teacher has checked your work.'] : []),
                  'Find a quiet place and use headphones if you can.',
                ].map((t, i) => (
                  <li key={i} className="flex gap-2.5">
                    <span className="grid h-6 w-6 shrink-0 place-items-center rounded-lg bg-speaking-tint text-[12px] font-extrabold text-speaking">{i + 1}</span>
                    <span>{t}</span>
                  </li>
                ))}
              </ul>
              {error && <p className="rounded-[14px] bg-urgent-tint px-4 py-3 text-sm font-bold text-coral">{error}</p>}
              <div className="flex flex-wrap items-center gap-3">
                <button type="button" onClick={begin} disabled={!voice} className="focus-ring inline-flex h-12 items-center gap-2 rounded-[14px] bg-saffron px-6 text-[15px] font-extrabold text-[#17213a] hover:brightness-105 disabled:opacity-60">
                  <MicIcon className="h-5 w-5" />
                  {voice ? 'Start the test' : 'Getting the examiner ready…'}
                </button>
                <span className="text-[12px] font-semibold text-mist">{own && set.done && voice ? `${set.done} of ${course.total} answered already · the test goes on from there` : voice ? `${answerSteps.length} questions · the microphone will ask for permission` : 'The first time a test is opened this takes up to a minute.'}</span>
              </div>
            </section>
          )}

          {stage === 'run' && step?.type === 'ready' && (
            <>
              <section className="registan-band flex flex-col gap-1.5 rounded-[24px] p-5 text-white sm:p-6">
                <p className="text-[12px] font-extrabold uppercase tracking-[0.14em] text-white/75">Get ready · Part {partNow}{step.long ? ' · long turn' : ''}</p>
                <p className="font-brand text-[19px] font-semibold leading-snug sm:text-[22px]">{step.long ? 'Useful language for your talk' : 'Useful language for the next question'}</p>
                <p className="text-[13px] font-semibold text-white/85">Learn these first — {step.long ? 'you see the topic card' : 'the examiner asks'} when you press the button.</p>
              </section>
              <GetReady key={step.key} q={{ key: step.key, q: step.q, model: modelFor(c, step.key) }} onReady={next} readyLabel={step.long ? 'I’m ready — show me the card' : 'I’m ready — ask me'} />
            </>
          )}

          {stage === 'run' && step && step.type !== 'ready' && (
            <>
              <section className="registan-band flex flex-col gap-3 rounded-[24px] p-5 text-white sm:p-6">
                <div className="flex items-center gap-3">
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white/20 font-brand text-[16px] font-semibold">E</span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[12px] font-extrabold uppercase tracking-[0.14em] text-white/75">Examiner · Part {partNow}</p>
                    <p className="text-[13px] font-semibold text-white/85">{speaking ? 'Speaking…' : step.type === 'answer' ? 'Listening to you' : step.type === 'cue' ? 'Preparation time' : ''}</p>
                  </div>
                  <Voice on={speaking} />
                </div>
                {listenOnly
                  ? (step.type === 'say' || step.type === 'answer') && (
                      <p className="font-brand text-[19px] font-semibold leading-snug sm:text-[22px]">
                        {step.type === 'say' ? (unheard[step.text] ? step.text : 'Listen to the examiner.') : step.long ? 'Talk about the topic on the card.' : unheard[lastQuestion] ? lastQuestion : 'Answer the question you heard.'}
                      </p>
                    )
                  : showText && (step.type === 'say' || step.type === 'answer') && (
                      <p className="font-brand text-[19px] font-semibold leading-snug sm:text-[22px]">{step.type === 'say' ? step.text : step.long ? 'Talk about the topic on the card.' : lastQuestion || step.q}</p>
                    )}
                {listenOnly && step.type === 'answer' && !step.long && !again[step.key] && !unheard[lastQuestion] && (
                  <button type="button" onClick={askAgain} className="focus-ring h-10 self-start rounded-[12px] bg-white/15 px-3 text-[13px] font-extrabold text-white hover:bg-white/25">
                    Ask me again
                  </button>
                )}
                {!listenOnly && (
                  <button type="button" onClick={() => setShowText((v) => !v)} className={`focus-ring self-start rounded-[10px] bg-white/15 px-2.5 py-1 text-[12px] font-extrabold text-white hover:bg-white/25 ${step.type === 'cue' ? 'hidden' : ''}`}>
                    {showText ? 'Hide the words' : 'Show the words'}
                  </button>
                )}
              </section>

              {/* Part 2 cue card: bg-[#ffffff], not bg-white, so it stays a white card in dark mode (2026-11-11) — the dark theme turns .bg-white dark and hid the dark text. */}
              {(step.type === 'cue' || (step.type === 'answer' && step.long) || (step.type === 'say' && partNow === 2 && steps[idx - 1]?.type === 'cue')) && c.part2?.cue && (
                <section className={`flex flex-col gap-3 rounded-[20px] border-2 border-paper/80 bg-[#ffffff] p-5 text-[#17213a] ${listenOnly ? 'select-none' : ''}`}>
                  <p className="text-[18px] font-extrabold leading-snug">{c.part2.cue}</p>
                  <div>
                    <p className="text-[14px] font-bold">You should say:</p>
                    <ul className="mt-1 flex list-disc flex-col gap-0.5 pl-5 text-[15px]">
                      {(c.part2.bullets || []).map((b, i) => <li key={i}>{b}</li>)}
                    </ul>
                    {c.part2.explain && <p className="mt-1 text-[15px]">{c.part2.explain}</p>}
                  </div>
                </section>
              )}

              {step.type === 'cue' && (
                <section className="flex flex-col gap-3 rounded-[20px] border border-line bg-panel p-4">
                  <div className="flex items-center gap-3">
                    <span className="font-brand text-[28px] font-semibold text-speaking">{fmtTime(prepLeft)}</span>
                    <p className="min-w-0 flex-1 text-[13px] font-semibold text-mist">Make notes — key words only.</p>
                    <button type="button" onClick={() => { clearInterval(timerRef.current); next() }} className="focus-ring h-10 rounded-[12px] bg-panel-2 px-3 text-[13px] font-extrabold text-paper hover:brightness-95">
                      I’m ready
                    </button>
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {(c.part2.notes?.length ? c.part2.notes : [...(c.part2.bullets || []), 'Why / how I feel']).slice(0, 4).map((n, i) => (
                      <label key={i} className="flex flex-col gap-1">
                        <span className="text-[11px] font-extrabold uppercase tracking-wide text-mist">{n}</span>
                        <textarea value={notes[i] || ''} onChange={(e) => setNotes((o) => ({ ...o, [i]: e.target.value }))} rows={2} className="focus-ring rounded-[12px] border border-line bg-panel-2/50 px-3 py-2 text-[14px] text-paper" />
                      </label>
                    ))}
                  </div>
                </section>
              )}

              {step.type === 'answer' && (
                <section className="flex flex-col gap-3 rounded-[20px] border-2 border-coral/60 bg-panel p-4">
                  <div className="flex items-center gap-3">
                    <span className="h-3 w-3 shrink-0 animate-pulse rounded-full bg-coral" aria-hidden="true" />
                    <span className="font-brand text-[22px] font-semibold text-paper">{fmtTime(elapsed)}</span>
                    <span className="text-[12px] font-bold text-mist">/ {fmtTime(step.limit)}</span>
                    <span className="ml-auto"><Level analyser={analyser} on={recKey === step.key} /></span>
                  </div>
                  <NoSound analyser={analyser} on={recKey === step.key} />
                  <div className="h-1.5 overflow-hidden rounded bg-panel-2">
                    <div className={`h-full rounded ${step.long && elapsed < 60 ? 'bg-saffron' : 'bg-speaking'}`} style={{ width: `${Math.min(100, (elapsed / step.limit) * 100)}%` }} />
                  </div>
                  {coached && targets({ model: modelFor(c, step.key) }).length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[12px] font-extrabold text-paper-dim">Try to use:</span>
                      {targets({ model: modelFor(c, step.key) }).slice(0, 8).map((t) => (
                        <span key={t.label} className="rounded-[10px] bg-speaking-tint px-2 py-0.5 text-[12px] font-bold text-speaking">{t.label}</span>
                      ))}
                    </div>
                  )}
                  {step.long && Object.values(notes).some((n) => n?.trim()) && (
                    <div className="grid gap-1.5 rounded-[12px] bg-panel-2/60 p-2.5 text-[13px] text-paper sm:grid-cols-2">
                      {Object.entries(notes).filter(([, v]) => v?.trim()).map(([k, v]) => <p key={k} className="whitespace-pre-wrap">• {v}</p>)}
                    </div>
                  )}
                  <p className="text-[12px] font-semibold text-mist">
                    {step.long ? (elapsed < 60 ? 'Keep going — aim for at least 1½ minutes.' : elapsed < 90 ? 'Good. Keep developing the last point.' : 'Great length. Finish your idea.') : step.part === 1 ? 'Answer, give a reason, add a small example.' : step.part === 3 ? 'Give your opinion, a reason and an example or a contrast.' : 'One or two sentences.'}
                  </p>
                  <button type="button" onClick={finishAnswer} disabled={elapsed < (own ? 3.2 : 1.5)} className="focus-ring h-12 rounded-[14px] bg-saffron text-[15px] font-extrabold text-[#17213a] hover:brightness-105 disabled:opacity-50">
                    I’ve finished
                  </button>
                </section>
              )}
            </>
          )}

          {(stage === 'review' || stage === 'saving') && (
            <section className="flex flex-col gap-4 rounded-[20px] border border-line bg-panel p-5 sm:p-6">
              <div>
                <p className="font-brand text-[20px] font-semibold text-paper">{preview ? 'End of the test' : 'Well done — that’s the end of the test'}</p>
                <p className="text-[13px] font-semibold text-mist">{own ? course.total - course.missing() : answeredCount} of {own ? course.total : answerSteps.length} answers recorded. {own ? 'Hand in for your band. You pass at band 6.0.' : bank ? `Hand in and the AI marks each part for one star (${new Set(answerSteps.map((s) => s.part)).size} star${new Set(answerSteps.map((s) => s.part)).size === 1 ? '' : 's'}).` : preview ? 'Model answers are below each question.' : 'Listen back if you like, then hand in for your band and feedback.'}</p>
              </div>
              <ol className="flex flex-col gap-2.5">
                {answerSteps.map((s, i) => (
                  <li key={s.key} className="flex flex-col gap-2 rounded-[16px] bg-panel-2/60 p-3">
                    <p className="text-[13px] font-extrabold text-paper"><span className="text-speaking">{i + 1}.</span> {listenOnly ? (s.long ? 'Part 2 · your talk' : `Part ${s.part} · your answer`) : s.q}</p>
                    {takes[s.key]?.url ? <audio src={takes[s.key].url} controls className="h-9 w-full" /> : <p className="text-[12px] font-bold text-coral">Not recorded</p>}
                    {preview && modelFor(c, s.key)?.answer && <p className="text-[13px] leading-relaxed text-paper-dim"><b className="text-speaking">Model: </b>{modelFor(c, s.key).answer}</p>}
                  </li>
                ))}
              </ol>
              {error && <p className="rounded-[14px] bg-urgent-tint px-4 py-3 text-sm font-bold text-coral">{error}</p>}
              <div className="flex flex-wrap gap-2">
                {!preview && (
                  <button type="button" onClick={handIn} disabled={stage === 'saving' || (!own && !answeredCount)} className="focus-ring h-12 flex-1 rounded-[14px] bg-saffron px-6 text-[15px] font-extrabold text-[#17213a] hover:brightness-105 disabled:opacity-50">
                    {stage === 'saving' ? (own ? 'Marking your answers… up to two minutes' : 'Handing in…') : 'Hand in for marking'}
                  </button>
                )}
                {watched ? null : !own ? (
                  <button type="button" onClick={() => { setTakes({}); setAgain({}); setStage('intro') }} disabled={stage === 'saving'} className="focus-ring h-12 rounded-[14px] bg-panel-2 px-5 text-[14px] font-extrabold text-paper hover:brightness-95 disabled:opacity-50">
                    Start again
                  </button>
                ) : course.missing() > 0 ? (
                  <button type="button" onClick={() => reopen(false)} disabled={stage === 'saving'} className="focus-ring h-12 rounded-[14px] bg-panel-2 px-5 text-[14px] font-extrabold text-paper hover:brightness-95 disabled:opacity-50">
                    Answer the missing questions
                  </button>
                ) : null}
              </div>
            </section>
          )}

          {stage === 'feedback' && attempt && (
            <>
              {attempt.results?.ai?.status === 'error' && !bank && (
                <button type="button" onClick={markAgain} className="focus-ring h-11 self-start rounded-[14px] bg-speaking px-5 text-sm font-extrabold text-white">Mark it again</button>
              )}
              {held && (
                <p className="rounded-[14px] bg-saffron/25 px-4 py-3 text-sm font-bold text-paper">
                  {held === 'confirmed' ? 'Your teacher checked this work: it does not get points.' : `Your band is saved, but your points are waiting: your teacher checks this work first${heldWhy(attempt)}. You don’t need to reload the page or take the test again.`}
                </p>
              )}
              <SpeakingFeedback set={set} results={attempt.results} onAgain={mock || bank ? null : own ? () => reopen(true) : () => { setTakes({}); setAgain({}); setStage('intro') }} />
              <p className="text-center text-[12px] font-semibold text-mist">
                {bank ? (attempt.results?.ai?.status === 'processing' ? 'Marking each part… about a minute a part. Keep this page open.' : attempt.results?.ai?.note || attempt.results?.ai?.error || 'Practice Bank: one star for each part. Your points are added to the ranking.') : own ? (attempt.passed ? 'Passed. The ideas and useful language of this part are open on the lesson page.' : 'Not passed yet. You need band 6.0, so take the test again when you are ready.') : attempt.attempt_no === 1 ? 'Handed in. Your first try counts.' : 'Handed in as a retake. Your first try still counts.'}
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
