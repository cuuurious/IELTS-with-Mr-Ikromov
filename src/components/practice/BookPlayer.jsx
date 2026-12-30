import { useEffect, useRef, useState } from 'react'
import { fetchPage } from '../../lib/fetchPage'
import { supabase } from '../../lib/supabaseClient'
import { qtypeLabel } from '../../lib/questionTypes'
import { shownTitle } from '../../lib/practiceBank'
import { cleanQs, withHelper } from '../homework/HtmlTask'
import PageFrame from '../homework/PageFrame'
import PortedPage from './PortedPage'
import usePort from './usePort'
import NativePage from './NativePage'
import { NATIVE_RE, checkOnServer, clearNativeDraft, fetchExtras, workshopWordsSource, isAnswered, loadNativeDraft, nativeContent, questionNumbers, saveNativeDraft, serverCanMark, toServerAnswers } from '../../lib/nativePages'
import { needsWorkshop, openWorkshop, saveWorkshopWords, useWorkshopGate, workshopDoneList } from '../../lib/workshopGate'

/*
 * One practice page opened outside homework: Reading, Listening, Grammar, Vocabulary, lessons (2026-12-29, moved
 * here from BooksPage). It opens the site's own screen, has the answers checked on the server and saves the score
 * to book_practice. Draw it with createPortal(..., document.body): it fills the whole screen.
 *
 *   item      a row of materials: { id, url, title, question_type }
 *   onClose   ()
 *   onSaved   ({ material_id, score, max_score, created_at }) after a score was saved
 */
export default function BookPlayer({ item, studentId, onClose, onSaved }) {
  const [html, setHtml] = useState(null)
  const [error, setError] = useState('')
  const [score, setScore] = useState(null)
  const [saved, setSaved] = useState(null) // the score key last saved
  const scoreRef = useRef(null)
  const savedRef = useRef(null)

  // The site's own screen (2026-12-19): 'checking' | 'on' | 'off' (off = the old HTML page).
  const [nativeState, setNativeState] = useState(NATIVE_RE.test(item.url || '') ? 'checking' : 'off')
  const [native, setNative] = useState(null)
  const [nativeAns, setNativeAns] = useState({})
  const [review, setReview] = useState(null)
  const [checking, setChecking] = useState(false)
  const gate = useWorkshopGate(item.url, studentId, needsWorkshop(item.url, html) || !!native?.workshop)
  const gateRef = useRef(gate)
  gateRef.current = gate
  useEffect(() => {
    if (nativeState !== 'checking') return undefined
    let cancelled = false
    Promise.all([nativeContent(item.url), serverCanMark(item.url)]).then(([content, can]) => {
      if (cancelled) return
      if (content && can) {
        setNative(content)
        setNativeAns(loadNativeDraft(studentId, item.url))
        setNativeState('on')
      } else setNativeState('off')
    })
    return () => {
      cancelled = true
    }
  }, [nativeState, item.url, studentId])

  const { state: portState, port } = usePort(item.url)
  const portBack = useRef(null)
  useEffect(() => {
    if (nativeState !== 'off' || portState !== 'off') return undefined
    let cancelled = false
    fetchPage(item.url)
      .then((text) => !cancelled && setHtml(withHelper(text)))
      .catch((err) => !cancelled && setError(err.message))
    return () => {
      cancelled = true
    }
  }, [item.url, nativeState, portState])

  const checkNative = async () => {
    if (review) {
      setReview(null)
      setNativeAns({})
      setScore(null)
      return
    }
    setChecking(true)
    setError('')
    try {
      const answers = toServerAnswers(native, nativeAns)
      // migration_182: the server marks AND saves the score (stamped verified, so it earns ranking points).
      // Before it is run, the old way: mark on the server, save from the browser.
      let r = null
      if (item.id && gateRef.current.complete) {
        const res = await supabase.rpc('practice_check_save', { p_material: item.id, p_answers: answers })
        if (!res.error) r = res.data
        else if (!/practice_check_save|schema cache|does not exist/i.test(res.error.message || '')) throw new Error(res.error.message)
      }
      if (!r) r = await checkOnServer(item.url, answers)
      setReview(r)
      clearNativeDraft(studentId, item.url)
      const right = new Set((r.right || []).map(String))
      const s = { score: r.score, max: r.max, qs: questionNumbers(native).map((q) => ({ n: q, ok: right.has(String(q)) })) }
      scoreRef.current = s
      setScore(s)
      if (r.saved) {
        const key = `${s.score}/${s.max}`
        savedRef.current = key
        setSaved(key)
        onSaved?.(r.saved)
      } else if (!r.saved) save(s)
    } catch (err) {
      setError(err.message)
    }
    setChecking(false)
  }

  const save = async (s) => {
    if (!s || !gateRef.current.complete) return
    const key = `${s.score}/${s.max}`
    if (savedRef.current === key) return
    savedRef.current = key
    const row = { material_id: item.id, score: s.score, max_score: s.max }
    let { data, error: err } = await supabase
      .from('book_practice')
      .insert(s.qs?.length ? { ...row, details: { qs: s.qs } } : row)
      .select('material_id, score, max_score, created_at')
      .single()
    // Before migration_97 there is no details column: save the score alone.
    if (err && s.qs?.length && /details/.test(err.message || '')) {
      ;({ data, error: err } = await supabase.from('book_practice').insert(row).select('material_id, score, max_score, created_at').single())
    }
    if (err) {
      savedRef.current = null
      setError('Your score could not be saved. Try again.')
      return
    }
    setSaved(key)
    onSaved?.(data)
  }

  const hear = useRef(null)
  useEffect(() => {
    const onMessage = (e) => {
      const d = e.data
      if (d && d.type === 'ielts-workshop-score' && Number(d.max) > 0 && Number(d.max) <= 200) {
        const s = { score: Number(d.score), max: Number(d.max), qs: cleanQs(d.qs) }
        scoreRef.current = s
        setScore(s)
        save(s)
      }
    }
    hear.current = (d) => onMessage({ data: d })
    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item.id])

  useEffect(() => {
    const src = html || workshopWordsSource(native)
    if (gate.on && gate.complete && src) saveWorkshopWords(supabase, { url: item.url, html: src, title: item.title, studentId })
    if (gate.complete && scoreRef.current) save(scoreRef.current)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gate.complete])

  const waiting = gate.on && !gate.complete
  if (native) {
    const total = questionNumbers(native).length
    const answered = questionNumbers(native).filter((q) => isAnswered(native, nativeAns, q)).length
    return (
      <PageFrame
        title={shownTitle(item)}
        kicker={item.question_type ? `Practice · ${qtypeLabel(item.question_type)}` : /vocabulary/i.test(item.url || "") ? "Practice · Vocabulary" : /grammar/i.test(item.url || "") ? "Practice · Grammar" : "Practice"}
        error={error}
        onClose={onClose}
        score={score}
        status={review ? (saved ? 'Score saved. It counts toward your weak-spot report.' : waiting ? `${gate.label} — finish the Workshop's word parts and your score is saved.` : 'Your answers are marked.') : `${answered} of ${total} answered — press Check when you finish.`}
        body={
          <NativePage
            content={native}
            answers={nativeAns}
            onChange={(next) => {
              setNativeAns(next)
              saveNativeDraft(studentId, item.url, next)
            }}
            review={review}
            locked={checking}
            workshopDone={workshopDoneList(item.url, studentId)}
            loadExtras={() => fetchExtras(item.url, toServerAnswers(native, nativeAns))}
          />
        }
        action={
          <button
            type="button"
            onClick={checkNative}
            disabled={checking}
            className="focus-ring h-10 shrink-0 rounded-[12px] bg-saffron px-3.5 text-sm font-extrabold text-[#17213a] hover:brightness-105 disabled:opacity-50 sm:px-5"
          >
            {checking ? 'Checking…' : review ? 'Try again' : 'Check answers'}
          </button>
        }
      />
    )
  }
  return (
    <PageFrame
      title={shownTitle(item)}
      kicker={item.question_type ? `Practice · ${qtypeLabel(item.question_type)}` : /vocabulary/i.test(item.url || "") ? "Practice · Vocabulary" : /grammar/i.test(item.url || "") ? "Practice · Grammar" : "Practice"}
      html={html}
      bodyBack={portBack}
      body={port ? <PortedPage content={port} studentId={studentId} onMessage={(d) => hear.current?.(d)} back={portBack} /> : null}
      error={error}
      onClose={onClose}
      score={score}
      status={
        score && saved === `${score.score}/${score.max}`
          ? 'Score saved. It counts toward your weak-spot report.'
          : waiting
            ? `${gate.label} — finish every Workshop part and your score is saved.${score ? ' Your score is waiting.' : ''}`
            : 'Press Submit at the end — your score is saved by itself.'
      }
      action={
        <>
          {gate.on && (
            <button
              type="button"
              onClick={openWorkshop}
              title="Finish every Workshop part — then the page counts as done"
              className={`focus-ring h-10 shrink-0 rounded-[12px] px-3 text-sm font-extrabold ${waiting ? 'bg-saffron text-[#17213a]' : 'bg-white/15 text-white'} hover:brightness-105`}
            >
              {waiting ? (<><span className="sm:hidden">Workshop</span><span className="hidden sm:inline">{gate.label}</span></>) : '✓ Workshop'}
            </button>
          )}
          {score && saved === `${score.score}/${score.max}` ? (
            <span className="hidden h-10 shrink-0 items-center rounded-[12px] bg-white/15 px-3 text-xs font-extrabold text-white sm:flex">✓ Saved</span>
          ) : null}
        </>
      }
    />
  )
}
