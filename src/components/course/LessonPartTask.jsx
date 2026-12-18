import { useEffect, useRef, useState } from 'react'
import { supabase } from '../../lib/supabaseClient'
import { applyState, loadLessonPage, rpc, statePrefix } from '../../lib/pcourse'
import { dressPart, fillLesson } from '../../lib/pcourseLesson'
import PageFrame from '../homework/PageFrame'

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
  const page = await loadLessonPage(info)
  applyState(info.step_no, state)
  return { info, html: dressPart(fillLesson(page, info.unlock ? { [info.part]: info.unlock } : null), info.part) }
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

  useEffect(() => {
    if (!page) return undefined
    const { info } = page
    let next = null
    let timer = 0
    const save = () => {
      clearTimeout(timer)
      timer = 0
      if (!next) return
      const row = { task_id: task.id, data: JSON.stringify({ state: next }), updated_at: new Date().toISOString() }
      next = null
      supabase
        .from('homework_drafts')
        .upsert(row, { onConflict: 'student_id,task_id' })
        .then((r) => setStatus(r.error ? 'Your last answers are not saved yet. Check your connection.' : 'Saved.'), () => setStatus('Your last answers are not saved yet. Check your connection.'))
    }
    const submit = async (answers) => {
      if (preview) {
        const { data, error: e } = await supabase.from('pcourse_answers').select('content').eq('step_id', info.step_id).maybeSingle()
        if (e || !data) throw new Error('The answers of this lesson could not be loaded.')
        return { unlock: data.content[info.part === 'reading' ? 'R' : 'L'] }
      }
      return rpc('pcourse_hw_submit', { p_task: task.id, p_answers: answers })
    }
    const onMessage = (e) => {
      const d = e.data
      if (!d || d.lesson !== info.step_no) return
      if (d.type === 'pcourse-state' && !preview) {
        next = d.state || {}
        if (!timer) timer = setTimeout(save, 2500)
      }
      if (d.type === 'pcourse-submit' && d.part === info.part) {
        const from = e.source
        submit(d.payload?.answers || {}).then(
          (r) => {
            if (r.score != null) {
              setScore({ score: r.score, max: r.max })
              changed.current?.()
            }
            if (r.unlock) from?.postMessage({ type: 'pcourse-reply', id: d.id, ok: true, unlock: r.unlock }, '*')
            else setClosed(true)
          },
          (err) => from?.postMessage({ type: 'pcourse-reply', id: d.id, ok: false, error: err.message }, '*')
        )
      }
    }
    window.addEventListener('message', onMessage)
    return () => {
      window.removeEventListener('message', onMessage)
      save()
    }
  }, [page, preview, task.id])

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
  return <PageFrame title={task.title || 'Intensive IELTS'} kicker={preview ? 'Preview · Intensive IELTS' : 'Homework · Intensive IELTS'} html={page?.html || null} sameOrigin error={error} score={score} onClose={onClose} status={status} cover={cover} onCloseCover={onClose} />
}
