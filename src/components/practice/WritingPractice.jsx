import { useEffect, useRef, useState } from 'react'
import { fetchPage } from '../../lib/fetchPage'
import { withHelper } from '../homework/HtmlTask'
import PageFrame from '../homework/PageFrame'
import { useAuth } from '../../context/AuthContext'
import PortedPage from './PortedPage'
import usePort from './usePort'
import useWritingCheck from './useWritingCheck'

/*
 * One Writing Task 1 / Task 2 page opened for practice (2026-12-29): the student writes, submits,
 * and can have the text marked by AI for a star. Homework opens the same page through HtmlTask.
 */
export default function WritingPractice({ url, title, kicker = 'Practice', onClose }) {
  const [html, setHtml] = useState(null)
  const [error, setError] = useState('')
  const { profile } = useAuth()
  const { state, port } = usePort(url)
  const back = useRef(null)
  const guard = useRef(null) // 2027-01-01: no pasting, how the essay was written (writingGuard.js)
  useEffect(() => {
    if (state !== 'off') return undefined // the site's own screen, or still deciding
    let live = true
    fetchPage(url)
      .then((text) => live && setHtml(withHelper(text)))
      .catch((err) => live && setError(err.message))
    return () => {
      live = false
    }
  }, [url, state])
  const w = useWritingCheck({ url, html, content: port, guard })
  return <PageFrame title={title} kicker={kicker} html={html} bodyBack={back} body={port ? <PortedPage content={port} studentId={profile?.id} onMessage={w.hear} back={back} guard={guard} /> : null} error={error} onClose={onClose} badge={w.badge} status={w.status} action={w.action} cover={w.cover} onCloseCover={w.closeCover} />
}
