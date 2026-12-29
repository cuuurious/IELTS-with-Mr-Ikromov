import { useEffect, useRef, useState } from 'react'
import { supabase } from '../../lib/supabaseClient'
import { loadLessonPage, ownState, rpc, statePrefix } from '../../lib/pcourse'
import { fillLesson } from '../../lib/pcourseLesson'
import PageFrame from '../homework/PageFrame'
import LessonScreen from './LessonScreen'

/*
 * The Reading or Listening of an Intensive IELTS lesson as NORMAL homework (2026-12-19, migration_149).
 * The task's address is "pcourse:5:reading". Only that one part of the lesson page is shown. The answers are
 * checked on the server and come back after handing in. It gives no course points and opens no course lesson.
 * `preview` (teacher, from the practice bank): the same page, nothing is saved.
 */
export const isLessonPart = (url) => /^pcourse:\d{1,2}:(reading|listening)$/.test(String(url || ''))

async function openPart(task, preview) {
  let info
  let state = {}
  if (preview) {
    const [, no, part] = task.html_url.split(':')
    const { data } = await supabase.from('pcourse_steps').select('id, position, audio_count, has_file').eq('position', Number(no)).limit(1).maybeSingle()
    if (!data?.has_file) throw new Error('The file of this lesson is not uploaded yet.')
    info = { step_no: data.position, step_id: data.id, part, audio_count: data.audio_count, unlock: null }
  } else {
    const [open, draft] = await Promise.all([
      rpc('pcourse_hw_open', { p_task: task.id }),
      supabase.from('homework_drafts').select('data').eq('task_id', task.id).maybeSingle(),
    ])
    // Opening it blank would save the blank page over the student's answers.
    if (draft.error) throw new Error('Your saved answers could not be loaded. Please try again.')
    info = open
    try {
      state = JSON.parse(draft.data?.data || '{}').state || {}
    } catch {
      state = {}
    }
    if (!info.unlock) {
      state = { ...state }
      ;['fin_R', 'fin_L'].forEach((k) => delete state[statePrefix(info.step_no) + k])
    }
  }
  const html = await loadLessonPage(info)
  return { info, page: { html: fillLesson(html, info.unlock ? { [info.part]: info.unlock } : null), state: ownState(info.step_no, state) } }
}

export default function LessonPartTask({ task, preview = false, onClose, onChanged }) {
  const [page, setPage] = useState(null)
  const [error, setError] = useState('')
  const [tryNo, setTryNo] = useState(0)
  const [score, setScore] = useState(null)
  const [closed, setClosed] = useState(false) // handed in, but the answers stay hidden
  const [status, setStatus] = useState(preview ? 'Preview: nothing is saved.' : 'Your answers are saved as you go.')
  const changed = useRef(onChanged)
  changed.current = onChanged

  useEffect(() => {
    let cancelled = false
    setError('')
    openPart(task, preview).then((r) => !cancelled && setPage(r), (e) => !cancelled && setError(e.message || 'This lesson could not be opened.'))
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [task.id, task.html_url, tryNo])

  // Saving: at most once in 2.5 seconds, and once more when the page closes.
  const draft = useRef({ next: null, timer: 0 })
  const save = () => {
    const d = draft.current
    clearTimeout(d.timer)
    d.timer = 0
    if (!d.next) return
    const row = { task_id: task.id, data: JSON.stringify({ state: d.next }), updated_at: new Date().toISOString() }
    d.next = null
    const failed = () => setStatus('Your last answers are not saved yet. Check your connection.')
    supabase
      .from('homework_drafts')
      .upsert(row, { onConflict: 'student_id,task_id' })
      .then((r) => (r.error ? failed() : setStatus('Saved.')), failed)
  }
  const saveRef = useRef(save)
  saveRef.current = save
  useEffect(() => () => saveRef.current(), [])
  const onState = ({ state }) => {
    if (preview) return
    draft.current.next = state
    if (!draft.current.timer) draft.current.timer = setTimeout(() => saveRef.current(), 2500)
  }
  const onSubmit = async (part, payload) => {
    if (preview) {
      const { data, error: e } = await supabase.from('pcourse_answers').select('content').eq('step_id', page.info.step_id).maybeSingle()
      if (e || !data) throw new Error('The answers of this lesson could not be loaded.')
      return data.content[part === 'reading' ? 'R' : 'L']
    }
    const r = await rpc('pcourse_hw_submit', { p_task: task.id, p_answers: payload?.answers || {} })
    if (r.score != null) {
      setScore({ score: r.score, max: r.max })
      changed.current?.()
    }
    if (r.unlock) return r.unlock
    setClosed(true)
    return new Promise(() => {}) // the answers stay hidden: the page waits behind the message
  }
  const back = useRef(null)

  const button = 'focus-ring mt-4 h-11 rounded-[14px] bg-saffron px-5 text-sm font-extrabold text-[#17213a]'
  const cover = closed ? (
    <div className="mx-auto max-w-md p-6 text-center">
      <p className="font-brand text-[22px] font-semibold text-paper">Handed in: {score?.score} of {score?.max}</p>
      <p className="mt-2 text-sm font-semibold text-paper-dim">This is also a lesson of your Intensive IELTS course. The answers and explanations open after you hand in this part in the course.</p>
      <button type="button" onClick={onClose} className={button}>Back to my homework</button>
    </div>
  ) : error && !page ? (
    <div className="mx-auto max-w-md p-6 text-center">
      <button type="button" onClick={() => setTryNo((n) => n + 1)} className={button}>Try again</button>
    </div>
  ) : null
  return <PageFrame title={task.title || 'Intensive IELTS'} kicker={preview ? 'Preview · Intensive IELTS' : 'Homework · Intensive IELTS'} body={page ? <LessonScreen page={page.page} part={page.info.part} onState={onState} onSubmit={onSubmit} back={back} /> : null} bodyBack={back} error={error} score={score} onClose={onClose} status={status} cover={cover} onCloseCover={onClose} />
}
