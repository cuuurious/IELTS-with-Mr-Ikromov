import { Suspense, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { withHelper } from '../homework/HtmlTask'
import PageFrame from '../homework/PageFrame'
import PortedPage from '../practice/PortedPage'
import NativePage from '../practice/NativePage'
import usePort from '../practice/usePort'
import { nativeContent } from '../../lib/nativePages'
import { qtypeLabel } from '../../lib/questionTypes'
import { lazyWithReload } from '../../lib/lazyWithReload'

const SpeakingTask = lazyWithReload(() => import('../speaking/SpeakingTask'))
const LessonPartTask = lazyWithReload(() => import('../course/LessonPartTask'))

/*
 * Teacher preview of a Practice Bank page (2026-11-02). Same sealed frame
 * students get, plus a live "score check": press the page's own Submit and
 * this shows the score the site would save — so a page that doesn't
 * report its score is spotted before it is set as homework.
 */
export default function PagePreview({ page, onClose }) {
  // Speaking tests: the real test screen, without handing in.
  if (/^speaking:/.test(page.url || '')) {
    return createPortal(
      <Suspense fallback={<div className="fixed inset-0 z-[70] bg-ink/80" />}>
        <SpeakingTask task={{ id: null, html_url: page.url, title: page.title }} preview onClose={onClose} />
      </Suspense>,
      document.body
    )
  }
  // A lesson of Intensive IELTS: its page is in private storage (2026-12-19).
  if (/^pcourse:/.test(page.url || '')) {
    return createPortal(
      <Suspense fallback={<div className="fixed inset-0 z-[70] bg-ink/80" />}>
        <LessonPartTask task={{ id: null, html_url: page.url, title: page.title }} preview onClose={onClose} />
      </Suspense>,
      document.body
    )
  }
  return <HtmlPagePreview page={page} onClose={onClose} />
}

const LESSON_RE = /^\/practice\/(grammar|vocabulary|vocabulary-advanced)\//

function HtmlPagePreview({ page, onClose }) {
  const [html, setHtml] = useState(null)
  const [error, setError] = useState('')
  const [score, setScore] = useState(null)
  const [texts, setTexts] = useState(0)

  const { state, port } = usePort(page.url)
  const back = useRef(null)
  // Grammar lessons and Vocabulary units exist only as screens of the site (2026-12-29)
  const isLessonPage = LESSON_RE.test(page.url)
  const [lesson, setLesson] = useState(null)
  const [lessonAns, setLessonAns] = useState({})
  useEffect(() => {
    if (!isLessonPage) return undefined
    let on = true
    nativeContent(page.url).then((c) => {
      if (!on) return
      if (c) setLesson(c)
      else setError('This lesson could not load. Check your connection and open it again.')
    })
    return () => {
      on = false
    }
  }, [page.url, isLessonPage])
  const hear = useRef((d) => {
    if (d?.type === 'ielts-workshop-score') setScore(d)
    if (d?.type === 'ielts-workshop-text') setTexts((d.texts || []).filter((t) => t.text).length)
  })

  useEffect(() => {
    if (state !== 'off' || isLessonPage) return undefined
    fetchPage(page.url)
      .then((t) => setHtml(withHelper(t)))
      .catch((e) => setError(e.message))
    const onMessage = (e) => hear.current(e.data)
    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  }, [page.url, state, isLessonPage])

  return createPortal(
    <PageFrame
      title={page.title}
      kicker={`Preview · ${page.collection}${page.question_type ? ` · ${qtypeLabel(page.question_type)}` : ''}`}
      html={html}
      bodyBack={back}
      body={port ? <PortedPage content={port} studentId="preview" onMessage={hear.current} back={back} /> : lesson ? <NativePage content={lesson} answers={lessonAns} onChange={setLessonAns} /> : null}
      error={error}
      onClose={onClose}
      score={score ? { score: score.score, max: score.max } : null}
      badge={!score && page.skill === 'writing' && texts ? '✓' : null}
      status={
        score
          ? 'Score check ✓ — this is what the site saves for a student.'
          : page.skill === 'writing'
            ? texts
              ? 'Writing check ✓ — the typed answer is saved with the homework.'
              : 'Type a few words: the site saves the text with the homework.'
            : 'Score check: answer a little and press the page’s own Submit.'
      }
    />,
    document.body
  )
}
