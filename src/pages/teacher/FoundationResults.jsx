import { useCallback, useEffect, useMemo, useState } from 'react'
import { supabase } from '../../lib/supabaseClient'
import {
  LABELS, PARTS_OF, TABLE_PARTS, isOptionalPart, announceDayOff, calendar, courseState, markAttempt, startCourse, stopCourse, fmtDay, fmtWhen, isBandPart, partLabel, setupGroup, suggestEnd,
  teach, openForStudent, teacherAttempts, teacherCourse, teacherDay, groupsOverview, setBuddy, unlockRetake, removeStudent, readdStudent, removedList,
} from '../../lib/fcourse'
import { groupColour } from '../../lib/groupLook'
import AcceptAnswers from '../../components/foundation/AcceptAnswers'
import { deckViewerUrl, DeckViewer } from '../../components/teacher/LessonDecks'
import { openClassDeck } from '../../lib/classDeck'
import FoundationGroups, { slotText, fmtEnd } from './FoundationGroups'
import GroupWorkspace from './GroupWorkspace'

/*
 * FOUNDATION: teacher page (2026-12-20, made clearer 2026-12-22).
 * Tabs: All students (every Foundation student of every running group, one row each, click for the details),
 * One lesson (one group, one lesson, every part), Course map (36 boxes per student), Setup (schedule, start, days off),
 * Decks (teacher-only PowerPoint decks). A retake unlock gives practice only: no new points.
 */
const SHORT = { t1: 'Task 1', t1intro: 'T1 intro', t1ov: 'T1 over.', listen: 'Listening', read: 'Reading', lb_listen: 'Lang. box L', lb_read: 'Lang. box R', translation: 'Translation', script: 'Script', art: 'Ideas talk', lab: 'Vocab lab', write: 'Writing', speak: 'Speaking' }
const shortName = (kind, part) => (kind === 'workbook' && part === 'write' ? 'Essay' : isOptionalPart(kind, part) ? `${SHORT[part]} (opt.)` : SHORT[part])
const DOW = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const STATUS_WORD = { open: 'Open', catchup: 'Catch-up', locked: 'Not open yet' }
const LABEL_TONE = { pass: 'bg-reading-tint text-reading', prog: 'bg-writing-tint text-writing', fail: 'bg-urgent-tint text-coral', open: 'bg-listening-tint text-listening' }
const LABEL_ORDER = { behind: 0, needs_attention: 1, started: 2, good: 3, on_track: 4 }
const cellText = (kind, part, c) => {
  if (!c) return ''
  return isBandPart(kind, part) ? (c.band != null ? Number(c.band).toFixed(1) : '') : c.pct != null ? `${Math.round(c.pct)}%` : ''
}
const tone = (c) => (!c ? 'bg-panel-2 text-mist' : c.passed ? 'bg-reading-tint text-reading' : 'bg-urgent-tint text-coral')
const boxTone = (b) => (b.status === 'locked' ? 'bg-panel-2 text-mist' : b.late ? 'bg-urgent-tint text-coral' : b.finished ? 'bg-reading-tint text-reading' : 'bg-listening-tint text-listening')
const ago = (iso) => {
  if (!iso) return 'Never'
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000)
  if (m < 2) return 'Just now'
  if (m < 60) return `${m} min ago`
  if (m < 48 * 60) return `${Math.round(m / 60)} h ago`
  return `${Math.round(m / 1440)} days ago`
}
const monthOf = (lesson) => Math.min(3, Math.ceil(lesson / 12))

function Label({ k }) {
  const l = LABELS[k]
  if (!l) return <span className="text-mist">No lesson yet</span>
  return <span title={l.hint} className={`inline-flex h-7 items-center whitespace-nowrap rounded-xl px-2.5 text-[12px] font-extrabold ${LABEL_TONE[l.tone]}`}>{l.text}</span>
}

function Legend({ items }) {
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-1 text-[12px] font-semibold text-mist">
      {items.map(([cls, text]) => <span key={text} className="flex items-center gap-1.5"><span className={`inline-block h-3.5 w-3.5 rounded ${cls}`} />{text}</span>)}
    </div>
  )
}

function Empty({ title, children }) {
  return (
    <div className="rounded-[20px] border border-dashed border-line bg-panel p-6">
      <h3 className="font-brand text-[17px] font-semibold">{title}</h3>
      <div className="mt-1 text-sm font-semibold text-mist">{children}</div>
    </div>
  )
}

/** Supabase gives at most 1000 rows per request. */
async function allRows(make) {
  let out = []
  for (let from = 0; ; from += 1000) {
    const { data, error } = await make().range(from, from + 999)
    if (error) throw new Error(error.message)
    out = out.concat(data || [])
    if (!data || data.length < 1000) return out
  }
}

/* ---------- The student's own work in one try: answers, texts, recordings and the AI feedback ---------- */
const plain = (s) => String(s ?? '').replace(/<[^>]+>/g, '')
const norm = (s) => plain(s).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
const showAns = (v) => (Array.isArray(v) ? v.join(', ') : v == null || v === '' ? '' : String(v))
const byId = (a, b) => (Number(a) - Number(b)) || String(a).localeCompare(String(b))
const OBJECTIVE = ['listen', 'read', 'lb_listen', 'lb_read', 'lab']
const isObjective = (kind, part) => OBJECTIVE.includes(part) || (kind === 'class' && part === 'write')
const needsKeys = (kind, part) => isObjective(kind, part) || part === 'translation' || part === 'script'

function Box({ title, children }) {
  return <div className="mt-3"><p className="mb-1 text-[12px] font-extrabold uppercase tracking-wide text-mist">{title}</p>{children}</div>
}
function Bullets({ items }) {
  if (!items?.length) return null
  return <ul className="list-disc pl-5 text-[13px] font-semibold">{items.map((t, i) => <li key={i}>{plain(typeof t === 'string' ? t : t.tip || t.text || JSON.stringify(t))}</li>)}</ul>
}
function Criteria({ d }) {
  if (!d?.criteria?.length) return null
  return (
    <Box title="Marks">
      <div className="grid gap-2">
        {d.criteria.map((c) => (
          <div key={c.name} className="rounded-[14px] border border-line p-2.5 text-[13px] font-semibold">
            <b>{c.name}: {c.band != null ? Number(c.band).toFixed(1) : ''}</b>
            <p className="mt-0.5 text-paper-dim">{plain(c.comment)}</p>
          </div>
        ))}
      </div>
    </Box>
  )
}
function AiSummary({ d }) {
  if (!d) return null
  return (
    <>
      {d.summary && <Box title="AI summary"><p className="text-[13px] font-semibold">{plain(d.summary)}</p></Box>}
      <Criteria d={d} />
      {d.strengths?.length > 0 && <Box title="What was good"><Bullets items={d.strengths} /></Box>}
      {d.improvements?.length > 0 && <Box title="What to improve"><Bullets items={d.improvements} /></Box>}
    </>
  )
}
function Clip({ clip, transcript, ai }) {
  const [url, setUrl] = useState('')
  const [err, setErr] = useState('')
  const play = async () => {
    const { data, error } = await supabase.storage.from('fcourse-rec').createSignedUrl(clip.path, 3600)
    if (error || !data?.signedUrl) setErr('This recording is no longer kept.'); else setUrl(data.signedUrl)
  }
  return (
    <div className="rounded-[14px] border border-line p-2.5 text-[13px] font-semibold">
      <p className="font-extrabold">{plain(clip.q)}</p>
      <div className="mt-1.5">{url ? <audio src={url} controls autoPlay className="h-9 w-full" /> : <button type="button" onClick={play} className="h-9 rounded-[14px] bg-brass px-3 text-[13px] font-extrabold text-onbrass">▶ Listen{clip.secs ? ` (${clip.secs} s)` : ''}</button>}{err && <span className="ml-2 text-coral">{err}</span>}</div>
      {transcript && <p className="mt-1.5"><span className="text-mist">What the AI heard: </span>{plain(transcript)}</p>}
      {ai?.comment && <p className="mt-1"><span className="text-mist">Comment: </span>{plain(ai.comment)}</p>}
      {ai?.better && <details className="mt-1"><summary className="cursor-pointer text-brass">A better answer</summary><p className="mt-1 whitespace-pre-wrap">{plain(ai.better)}</p></details>}
    </div>
  )
}
function Work({ a, kind, part, keys }) {
  const ans = a.answers || {}
  const d = a.detail || {}
  if (part === 'speak' || part === 'art') {
    const tr = Object.fromEntries((d.transcripts || []).map((t) => [t.key, t.text]))
    const ai = Object.fromEntries((d.answers || []).map((t) => [t.key, t]))
    return (
      <div>
        <Box title="Recordings"><div className="grid gap-2">{(ans.clips || []).map((c) => <Clip key={c.key + c.path} clip={c} transcript={tr[c.key]} ai={ai[c.key]} />)}</div></Box>
        <AiSummary d={d} />
      </div>
    )
  }
  if (part === 't1intro' || part === 't1ov') {
    return (
      <div>
        <Box title={part === 't1intro' ? 'The introduction' : 'The overview'}><p className="whitespace-pre-wrap rounded-[14px] border border-line p-3 text-[13px] font-semibold leading-relaxed">{ans.text || '(empty)'}</p></Box>
        {d.comment && <Box title="AI comment"><p className="text-[13px] font-semibold">{plain(d.comment)}</p></Box>}
        {d.fixes?.length > 0 && <Box title="Hints given to the student"><Bullets items={d.fixes} /></Box>}
      </div>
    )
  }
  if (kind === 'workbook' && (part === 'write' || part === 't1')) {
    return (
      <div>
        <Box title={`${part === 't1' ? 'The Task 1 report' : 'The essay'}${d.words ? ` · ${d.words} words` : ''}`}><p className="whitespace-pre-wrap rounded-[14px] border border-line p-3 text-[13px] font-semibold leading-relaxed">{ans.text || '(empty)'}</p></Box>
        <AiSummary d={d} />
        {d.corrections?.length > 0 && (
          <Box title="Corrections">
            <div className="grid gap-2">{d.corrections.map((c, i) => (
              <div key={i} className="rounded-[14px] border border-line p-2.5 text-[13px] font-semibold">
                <p className="text-coral line-through decoration-1">{plain(c.original)}</p><p className="text-reading">{plain(c.better)}</p>{c.why && <p className="text-mist">{plain(c.why)}</p>}
              </div>))}</div>
          </Box>
        )}
        {d.better_version && <details className="mt-3"><summary className="cursor-pointer text-[13px] font-extrabold text-brass">The AI's better version</summary><p className="mt-1 whitespace-pre-wrap text-[13px] font-semibold">{plain(d.better_version)}</p></details>}
      </div>
    )
  }
  if (part === 'script') {
    return (
      <div>
        <Box title={`What the student typed${d.words ? ` · ${d.words} words` : ''}`}><p className="max-h-72 overflow-auto whitespace-pre-wrap rounded-[14px] border border-line p-3 text-[13px] font-semibold">{ans.text || '(empty)'}</p></Box>
        {keys?.script && <details className="mt-2"><summary className="cursor-pointer text-[13px] font-extrabold text-brass">The real script</summary><p className="mt-1 max-h-72 overflow-auto whitespace-pre-wrap text-[13px] font-semibold">{plain(keys.script)}</p></details>}
      </div>
    )
  }
  if (part === 'translation') {
    const items = d.items || Object.keys(ans).sort(byId).map((id) => ({ id }))
    return (
      <Box title="Sentences">
        <div className="grid gap-2">{items.map((it) => (
          <div key={it.id} className="rounded-[14px] border border-line p-2.5 text-[13px] font-semibold">
            {keys?.items?.[it.id]?.src && <p className="text-mist">{plain(keys.items[it.id].src)}</p>}
            <p><span className="text-mist">Student: </span>{ans[it.id] || '(empty)'}</p>
            {it.model && <p><span className="text-mist">Model: </span>{plain(it.model)}</p>}
            {it.pct != null && <p className={it.pct >= 70 ? 'text-reading' : 'text-coral'}>Meaning {Math.round(it.pct)}%{it.note ? ` · ${plain(it.note)}` : ''}</p>}
          </div>))}</div>
      </Box>
    )
  }
  if (isObjective(kind, part)) {
    const ids = [...new Set([...Object.keys(keys?.items || {}), ...Object.keys(ans)])].sort(byId)
    if (!ids.length) return <p className="mt-2 text-[13px] font-semibold text-mist">No answers were saved.</p>
    return (
      <Box title="Answers">
        <div className="overflow-x-auto rounded-[14px] border border-line">
          <table className="w-full text-left text-[13px] font-semibold">
            <thead className="text-[12px] text-mist"><tr className="border-b border-line"><th className="p-2">#</th><th className="p-2">Student wrote</th>{keys && <th className="p-2">Correct answer</th>}</tr></thead>
            <tbody>{ids.map((id) => {
              const given = showAns(ans[id])
              const ok = keys?.items?.[id]?.a || []
              const same = given && ok.some((x) => norm(showAns(x)) === norm(given))
              return (
                <tr key={id} className="border-b border-line last:border-0">
                  <td className="p-2 text-mist">{/^\d+$/.test(id) ? Number(id) + (ids.includes('0') ? 1 : 0) : /^g\d+$/.test(id) ? `Group ${Number(id.slice(1)) + 1}` : id}</td>
                  <td className={`p-2 ${!given ? 'text-mist' : !keys ? '' : same ? 'text-reading' : 'text-coral'}`}>{given || '(empty)'}</td>
                  {keys && <td className="p-2">{ok.map(showAns).join(' / ')}</td>}
                </tr>)
            })}</tbody>
          </table>
        </div>
        {!keys && <p className="mt-1 text-[12px] font-semibold text-mist">The correct answers cannot be shown yet.</p>}
        {keys && <p className="mt-1 text-[12px] font-semibold text-mist">Green: the same as a correct answer. Red: different (the site's marking also accepts small spelling variants, so check these yourself).</p>}
      </Box>
    )
  }
  return null
}

function Attempts({ row, lesson, kind, part, onClose }) {
  const [list, setList] = useState(null)
  const [msg, setMsg] = useState('')
  const [keys, setKeys] = useState(null)
  const [shown, setShown] = useState(null)
  useEffect(() => { teacherAttempts(row.student_id, lesson, kind, part).then((l) => { setList(l); setShown((s) => s ?? l[l.length - 1]?.id ?? null) }, (e) => setMsg(e.message)) }, [row, lesson, kind, part])
  useEffect(() => {
    if (!needsKeys(kind, part)) return
    // migration 161: students can never read keys; teachers read them through this function
    supabase.rpc('fcourse_teacher_keys', { p_lesson: lesson, p_kind: kind, p_part: part }).then(({ data }) => setKeys(data || null), () => setKeys(null))
  }, [lesson, kind, part])
  const [busy, setBusy] = useState('')
  // the AI could not mark it (no credits, no connection): the teacher can send the same work again
  const remark = async (a) => {
    setBusy(a.id); setMsg('Marking… up to two minutes.')
    const r = await markAttempt(a.id)
    setBusy('')
    setMsg(r?.error ? `Not marked: ${r.error}` : 'Marked.')
    teacherAttempts(row.student_id, lesson, kind, part).then(setList, (e) => setMsg(e.message))
  }
  const unlock = async () => {
    try { await unlockRetake(row.student_id, lesson, kind, part); setMsg('Retake unlocked. It is practice only: no new points.') } catch (e) { setMsg(e.message) }
  }
  return (
    <div className="fixed inset-0 z-[60] grid place-items-center bg-black/50 p-4" role="dialog" aria-modal="true">
      <div className="max-h-[90vh] w-full max-w-2xl overflow-auto rounded-[20px] bg-panel p-5">
        <h3 className="font-brand text-[17px] font-semibold">{row.name}</h3>
        <p className="text-sm font-semibold text-mist">Lesson {lesson} · {kind === 'class' ? 'Class page' : 'Workbook'} · {partLabel(kind, part)}</p>
        {!list && !msg && <p className="mt-3 text-sm font-semibold text-mist">Loading…</p>}
        {list && list.length === 0 && <p className="mt-3 text-sm font-semibold text-mist">No tries yet.</p>}
        <ul className="mt-3 grid gap-2">
          {(list || []).map((a) => (
            <li key={a.id} className="rounded-[14px] border border-line p-3 text-sm font-semibold">
              <b>Try {a.attempt_no ?? ''}</b> · {fmtWhen(a.created_at)} · {a.status === 'failed_check' ? 'could not be marked' : a.status === 'pending' ? 'waiting for the AI' : a.status}{a.practice ? ' · practice' : ''}{a.is_first ? ' · first try (gives the points)' : ''}
              <br />{a.band != null ? `Band ${Number(a.band).toFixed(1)}` : a.pct != null ? `${Math.round(a.pct)}%` : ''}{a.status !== 'marked' ? '' : a.passed == null ? ' · not marked (practice)' : a.passed ? ' · passed' : ' · not passed'}
              {a.status === 'failed_check' && a.detail?.error && <><br /><span className="text-coral">{a.detail.error}</span></>}
              {(a.status === 'failed_check' || a.status === 'pending') && <><br /><button type="button" disabled={!!busy} onClick={() => remark(a)} className="focus-ring mt-2 h-10 rounded-[14px] bg-brass px-4 text-sm font-extrabold text-onbrass disabled:opacity-60">{busy === a.id ? 'Marking…' : 'Mark again'}</button></>}
              <button type="button" onClick={() => setShown(shown === a.id ? null : a.id)} className="mt-2 block text-[13px] font-extrabold text-brass underline">{shown === a.id ? 'Hide the work' : 'Show the work'}</button>
              {shown === a.id && <Work a={a} kind={kind} part={part} keys={keys} />}
             </li>
          ))}
        </ul>
        {msg && <p className="mt-3 text-sm font-extrabold">{msg}</p>}
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" onClick={unlock} title="The student can do this part again. It is practice only: no new points." className="focus-ring h-11 rounded-[14px] bg-saffron px-4 text-sm font-extrabold text-onsaffron">Unlock a retake</button>
          <button type="button" onClick={onClose} className="focus-ring h-11 rounded-[14px] border border-line px-4 text-sm font-extrabold">Close</button>
        </div>
      </div>
    </div>
  )
}

/* ---------- All students: every Foundation student of every running group ---------- */
async function loadOverview(running, groupName) {
  const groupsData = await Promise.all(running.map(async (s) => {
    const [st, rows] = await Promise.all([courseState(s.group_id), teacherCourse(s.group_id)])
    return { s, st, rows }
  }))
  const ids = groupsData.flatMap((g) => g.rows.map((r) => r.student_id))
  if (!ids.length) return { students: [], waiting: [] }
  const [prog, waitingRaw] = await Promise.all([
    allRows(() => supabase.from('fcourse_progress').select('student_id,lesson,kind,parts,updated_at').in('student_id', ids)),
    supabase.from('fcourse_attempts').select('id,student_id,lesson,kind,part,status,created_at').in('status', ['pending', 'failed_check']).in('student_id', ids).order('created_at', { ascending: false }).limit(100)
      .then(({ data, error }) => { if (error) throw new Error(error.message); return data || [] }),
  ])
  const students = []
  for (const { s, st, rows } of groupsData) {
    const now = st?.lesson_now || 1
    for (const r of rows) {
      const mine = prog.filter((p) => p.student_id === r.student_id)
      const at = (lesson, kind) => mine.find((p) => p.lesson === lesson && p.kind === kind)
      const boxes = r.boxes || []
      const done = boxes.filter((b) => b.finished)
      const last = mine.reduce((m, p) => (!m || p.updated_at > m ? p.updated_at : m), null)
      students.push({
        student_id: r.student_id, name: r.name, group_id: s.group_id, group: groupName(s.group_id), lessonNow: now,
        cls: (at(now, 'class')?.parts || []).filter((p) => PARTS_OF.class.includes(p)).length, wb: (at(now, 'workbook')?.parts || []).filter((p) => PARTS_OF.workbook.includes(p)).length,
        todayDone: !!boxes.find((b) => b.lesson === now)?.finished,
        finished: done.length, opened: boxes.filter((b) => b.finished || b.status === 'open').length,
        late: boxes.filter((b) => b.late).length,
        avg: done.length ? Math.round(done.reduce((a, b) => a + (b.pct || 0), 0) / done.length) : null,
        points: r.points || 0, last, label: (r.labels || [])[monthOf(now) - 1] || null, labels: r.labels || [], boxes,
      })
    }
  }
  const byId = Object.fromEntries(students.map((x) => [x.student_id, x]))
  const old = Date.now() - 5 * 60000 // a try sent in the last 5 minutes is still being marked
  const waiting = waitingRaw.filter((a) => a.status === 'failed_check' || new Date(a.created_at).getTime() < old).map((a) => ({ ...a, who: byId[a.student_id] })).filter((a) => a.who)
  return { students, waiting }
}

/* ---------- Writing Task 1 (pages of 25 Dec): the pages check it themselves, so it is read from the saved page ----------
 * Class page: ST.t1.lab = { intro: {t, ok}, ov: {t, ok}, ... } practice sentences, ST.t1.done when the tab is finished.
 * Workbook:   ST.w1 = { t0 (timer start), text (the report), over, res: {w words, p paragraphs, f word-card pieces, a, b, c points} }.
 * The page saves its whole object to fcourse_progress.state every few seconds, so this is what the student wrote. */
const T1_LAB = { intro: 'Introduction', ov: 'Overview' }
function TaskOne({ studentId, lesson }) {
  const [st, setSt] = useState(null)
  const [err, setErr] = useState('')
  useEffect(() => {
    setSt(null); setErr('')
    supabase.from('fcourse_progress').select('kind,t1:state->t1,w1:state->w1').eq('student_id', studentId).eq('lesson', lesson)
      .then(({ data, error }) => { if (error) setErr(error.message); else setSt(Object.fromEntries((data || []).map((r) => [r.kind, r]))) })
  }, [studentId, lesson])
  if (err) return <p className="mt-2 text-sm font-semibold text-coral">{err}</p>
  if (!st) return null
  const t1 = st.class?.t1 && typeof st.class.t1 === 'object' ? st.class.t1 : null
  const w1 = st.workbook?.w1 && typeof st.workbook.w1 === 'object' ? st.workbook.w1 : null
  const lab = Object.entries(t1?.lab || {}).filter(([, v]) => v && typeof v.t === 'string' && v.t.trim())
  const res = w1?.res && typeof w1.res === 'object' ? w1.res : null
  const words = (t) => (String(t || '').match(/[A-Za-z]+(?:['’][A-Za-z]+)?/g) || []).length
  return (
    <div className="mt-4 rounded-[20px] border border-line p-3">
      <p className="text-[13px] font-extrabold">Writing Task 1 <span className="font-semibold text-mist">(the page checks it itself; it gives no course points)</span></p>
      <div className="mt-2 grid gap-3 sm:grid-cols-2">
        <div className="text-[13px] font-semibold">
          <p className="text-[12px] font-extrabold uppercase tracking-wide text-mist">Class page practice</p>
          {!t1 ? <p className="text-mist">Not started.</p> : (
            <>
              <p className={t1.done ? 'text-reading' : 'text-mist'}>{t1.done ? 'Finished' : 'Started, not finished'}</p>
              {lab.map(([k, v]) => (
                <div key={k} className="mt-1.5 rounded-[14px] border border-line p-2">
                  <b>{T1_LAB[k] || k}</b>{v.ok === true ? <span className="ml-2 text-reading">checked: good</span> : v.ok === false ? <span className="ml-2 text-coral">checked: needs work</span> : null}
                  <p className="mt-0.5 whitespace-pre-wrap">{v.t}</p>
                </div>
              ))}
            </>
          )}
        </div>
        <div className="text-[13px] font-semibold">
          <p className="text-[12px] font-extrabold uppercase tracking-wide text-mist">Workbook report (20 minutes)</p>
          {!w1 || (!w1.t0 && !w1.text) ? <p className="text-mist">Not started.</p> : (
            <>
              <p className={res ? 'text-reading' : 'text-mist'}>
                {res ? `Sent · ${res.w} words · ${res.p} paragraphs · page points ${(res.a || 0) + (res.b || 0) + (res.c || 0)} / 10` : `${w1.over ? 'Time is up, not sent yet' : 'Writing now or not sent'} · ${words(w1.text)} words`}
              </p>
              {res?.f?.length > 0 && <p className="text-mist">Word-card pieces used: {res.f.join(', ')}</p>}
              <p className="mt-1.5 max-h-72 overflow-auto whitespace-pre-wrap rounded-[14px] border border-line p-3 leading-relaxed">{w1.text || '(empty)'}</p>
            </>
          )}
        </div>
      </div>
    </div>
  )
}

/* Task 1 boxes for the one-lesson table: read from the saved pages of every student of the lesson */
function useTaskOneCells(ids, lesson) {
  const [cells, setCells] = useState({})
  const key = (ids || []).join(',')
  useEffect(() => {
    setCells({})
    if (!lesson || !key) return
    supabase.from('fcourse_progress').select('student_id,kind,t1:state->t1,w1:state->w1').eq('lesson', lesson).in('student_id', key.split(','))
      .then(({ data }) => {
        const o = {}
        for (const r of data || []) {
          const c = (o[r.student_id] = o[r.student_id] || {})
          if (r.kind === 'class' && r.t1 && typeof r.t1 === 'object') {
            const lab = r.t1.lab || {}, done = ['intro', 'ov'].filter((k) => lab[k]?.ok === true).length, tried = ['intro', 'ov'].filter((k) => lab[k]?.ok !== undefined).length
            c.class = r.t1.done ? { text: 'Done', pass: true } : tried ? { text: `${done}/2`, pass: done === 2 ? true : false } : (lab.intro?.t || lab.ov?.t) ? { text: 'Draft' } : null
          }
          if (r.kind === 'workbook' && r.w1 && typeof r.w1 === 'object') {
            const res = r.w1.res && typeof r.w1.res === 'object' ? r.w1.res : null
            c.workbook = res ? { text: res.band != null ? Number(res.band).toFixed(1) : `${res.w || 0}w`, pass: res.band != null ? !!res.passed : true } : (r.w1.t0 || r.w1.text) ? { text: 'Draft' } : null
          }
        }
        setCells(o)
      })
  }, [key, lesson])
  return cells
}
const t1Tone = (c) => !c ? 'bg-panel-2 text-mist' : c.pass === true ? 'bg-reading-tint' : c.pass === false ? 'bg-urgent-tint' : 'bg-listening-tint'

function StudentDetail({ s, onClose, onRemoved, onChanged }) {
  const [lesson, setLesson] = useState(s.lessonNow)
  const [cells, setCells] = useState(null)
  const [open, setOpen] = useState(null)
  const [err, setErr] = useState('')
  const [removing, setRemoving] = useState(false)
  const [opening, setOpening] = useState(false)
  const [okMsg, setOkMsg] = useState('')
  // 29 Dec 2026 (Command 8b): the student's buddy; only a teacher can change it after the first choice. null = table not there yet.
  const [buddy, setBuddyState] = useState(undefined)
  useEffect(() => {
    supabase.from('foundation_student_pref').select('buddy').eq('student_id', s.student_id).maybeSingle()
      .then(({ data, error }) => setBuddyState(error ? null : data?.buddy || ''))
  }, [s.student_id])
  const changeBuddy = async (b) => {
    setErr(''); setOkMsg('')
    try { await setBuddy(b, s.student_id); setBuddyState(b); setOkMsg(`${s.name}'s buddy is now ${b === 'rex' ? 'Rex the wolf' : 'Luna the bunny'}.`) } catch (e) { setErr(e.message) }
  }
  // 2026-12-27: open the lesson shown below by hand for this one student
  const openNow = async () => {
    setOpening(true); setErr(''); setOkMsg('')
    try { await openForStudent(s.student_id, s.group_id, lesson); setOkMsg(`Lesson ${lesson} is now open for ${s.name}.`); if (onChanged) onChanged() } catch (e) { setErr(e.message) }
    setOpening(false)
  }
  // 2026-12-24: take the student out of this group's course. Their marks stay; "Add back" below the table undoes it.
  const remove = async () => {
    if (!window.confirm(`Remove ${s.name} from the Foundation course of group ${s.group}?\n\nThey will no longer see the course. Their marks and points are kept, and you can add them back from the "Removed from the course" list.`)) return
    setRemoving(true)
    try { await removeStudent(s.student_id, s.group_id); onRemoved() } catch (e) { setErr(e.message); setRemoving(false) }
  }
  const load = useCallback(() => {
    setCells(null)
    supabase.from('fcourse_best').select('kind,part,best_pct,best_band,passed,attempts').eq('student_id', s.student_id).eq('lesson', lesson)
      .then(({ data, error }) => { if (error) setErr(error.message); else setCells(Object.fromEntries((data || []).map((b) => [`${b.kind}.${b.part}`, { pct: b.best_pct, band: b.best_band, passed: b.passed, attempts: b.attempts }]))) })
  }, [s.student_id, lesson])
  useEffect(load, [load])
  const box = s.boxes.find((b) => b.lesson === lesson)
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4" role="dialog" aria-modal="true" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="max-h-[90vh] w-full max-w-3xl overflow-auto rounded-[20px] bg-panel p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="font-brand text-[20px] font-semibold">{s.name}</h3>
            <p className="text-sm font-semibold text-mist">Group {s.group} · {s.points} points · {s.finished} of {s.opened} opened lessons finished{s.last !== undefined ? ` · last active ${ago(s.last).toLowerCase()}` : ''}</p>
          </div>
          <div className="flex gap-2">
            <button type="button" disabled={removing} onClick={remove} className="focus-ring h-10 rounded-[14px] border border-line px-4 text-sm font-extrabold text-coral disabled:opacity-60">{removing ? 'Removing…' : 'Remove from the course'}</button>
            <button type="button" onClick={onClose} className="focus-ring h-10 rounded-[14px] border border-line px-4 text-sm font-extrabold">Close</button>
          </div>
        </div>
        {buddy !== undefined && buddy !== null && (
          <label className="mt-3 flex items-center gap-2 text-[13px] font-extrabold">Buddy
            <select value={buddy} onChange={(e) => changeBuddy(e.target.value)} className="h-9 rounded-[14px] border border-line bg-transparent px-2 text-[13px] font-extrabold" aria-label="Buddy">
              {!buddy && <option value="">Not chosen yet</option>}
              <option value="luna">Luna the bunny</option>
              <option value="rex">Rex the wolf</option>
            </select>
          </label>
        )}
        <div className="mt-3 flex flex-wrap gap-2">{[1, 2, 3].map((m) => <span key={m} className="flex items-center gap-1.5 text-[12px] font-extrabold text-mist">Month {m}: <Label k={s.labels[m - 1]} /></span>)}</div>

        <h4 className="mt-5 text-sm font-extrabold">All 36 lessons <span className="font-semibold text-mist">(click one to see its parts)</span></h4>
        <div className="mt-2 grid grid-cols-12 gap-1">
          {s.boxes.map((b) => (
            <button key={b.lesson} type="button" onClick={() => setLesson(b.lesson)} title={`Lesson ${b.lesson}`}
              className={`grid h-8 place-items-center rounded-lg text-[11px] font-extrabold ${boxTone(b)} ${b.lesson === lesson ? 'ring-2 ring-brass ring-offset-1' : ''}`}>{b.lesson}</button>
          ))}
        </div>
        <div className="mt-2"><Legend items={[['bg-reading-tint', 'Finished'], ['bg-listening-tint', 'Open, not finished'], ['bg-urgent-tint', 'Late'], ['bg-panel-2', 'Not open yet']]} /></div>

        <h4 className="mt-5 text-sm font-extrabold">Lesson {lesson}{box ? ` · ${box.finished ? 'finished' : STATUS_WORD[box.status] || box.status}${box.pct != null ? ` · ${Math.round(box.pct)}%` : ''}` : ''}</h4>
        {box && !box.finished && box.status === 'locked' && (
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <button type="button" disabled={opening} onClick={openNow} title="Opens this lesson for this student now, even before the class time." className="focus-ring h-10 rounded-[14px] bg-brass px-4 text-sm font-extrabold text-white disabled:opacity-60">{opening ? 'Opening…' : `Open lesson ${lesson} now for ${s.name}`}</button>
            <span className="text-[12px] font-semibold text-mist">Use it when a student finished the previous lesson but this one is still locked.</span>
          </div>
        )}
        {okMsg && <p className="mt-2 text-sm font-semibold text-reading">{okMsg}</p>}
        {err && <p className="mt-2 text-sm font-semibold text-coral">{err}</p>}
        {!cells ? <p className="mt-2 text-sm font-semibold text-mist">Loading…</p> : (
          <div className="mt-2 grid gap-3 sm:grid-cols-2">
            {['class', 'workbook'].map((k) => (
              <div key={k} className="rounded-[20px] border border-line p-3">
                <p className="mb-1 text-[13px] font-extrabold">{k === 'class' ? 'Class page' : 'Workbook (homework)'}</p>
                {TABLE_PARTS[k].map((p) => {
                  const c = cells[`${k}.${p}`]
                  return (
                    <button key={p} type="button" onClick={() => setOpen({ k, p })} className="flex w-full items-center justify-between gap-2 border-b border-line py-1.5 text-left text-[13px] font-semibold last:border-0 hover:bg-panel-2">
                      <span>{partLabel(k, p)}</span>
                      <span className="flex items-center gap-2">
                        {c?.attempts > 1 && <span className="text-[11px] text-mist">{c.attempts} tries</span>}
                        <span className={`inline-flex h-7 min-w-[64px] items-center justify-center rounded-xl px-2 text-[12px] font-extrabold ${tone(c)}`}>{c ? `${cellText(k, p, c) || '–'}${c.passed ? '' : ' ✗'}` : 'Not done'}</span>
                      </span>
                    </button>
                  )
                })}
              </div>
            ))}
          </div>
        )}
        <p className="mt-3 text-[12px] font-semibold text-mist">Each result is the student's best try. Click a part to see every try, send work the AI could not mark again, or unlock a retake.</p>
        <TaskOne studentId={s.student_id} lesson={lesson} />
      </div>
      {open && <Attempts row={s} lesson={lesson} kind={open.k} part={open.p} onClose={() => { setOpen(null); load() }} />}
    </div>
  )
}

function AllStudents({ sched, groupName, goSetup, one = null }) {
  const running = useMemo(() => sched.filter((s) => s.started_at && (!one || s.group_id === one)), [sched, one])
  const [data, setData] = useState(null)
  const [err, setErr] = useState('')
  const [filter, setFilter] = useState('all')
  const [q, setQ] = useState('')
  const [sort, setSort] = useState('attention')
  const [open, setOpen] = useState(null)
  const [openTry, setOpenTry] = useState(null)
  const [removed, setRemoved] = useState([])
  const [removedMsg, setRemovedMsg] = useState('')
  const load = useCallback(() => {
    setErr('')
    loadOverview(running, groupName).then(setData, (e) => setErr(e.message))
    const ids = new Set(running.map((s) => s.group_id))
    removedList().then((l) => setRemoved(l.filter((r) => ids.has(r.group_id))), () => setRemoved([]))
  }, [running, groupName])
  useEffect(() => { load() }, [load])
  const addBack = async (r) => {
    setRemovedMsg('')
    try { await readdStudent(r.student_id, r.group_id); setRemovedMsg(`${r.name} is back in the course of group ${groupName(r.group_id)}.`); setData(null); load() } catch (e) { setRemovedMsg(e.message) }
  }

  if (!running.length) {
    return (
      <Empty title={one ? `Group ${groupName(one)} has not started the Foundation course` : 'No group has started the Foundation course yet'}>
        <p>{one ? 'Its course is set up but not started. Check its class days in Setup and press "Start the course".' : 'Choose a group in Setup, save its class days and press "Start the course".'} Its students will then appear here with all their results.</p>
        <button type="button" onClick={goSetup} className="focus-ring mt-3 h-11 rounded-[14px] bg-saffron px-5 text-sm font-extrabold text-onsaffron">Go to Setup</button>
      </Empty>
    )
  }
  if (err) return <p className="text-sm font-semibold text-coral">{err} <button type="button" onClick={load} className="underline">Try again</button></p>
  if (!data) return <p className="text-sm font-semibold text-mist">Loading every student's results…</p>

  const list = data.students
    .filter((s) => (filter === 'all' || s.group_id === filter) && (!q || s.name.toLowerCase().includes(q.toLowerCase())))
    .sort((a, b) => (sort === 'points' ? b.points - a.points : sort === 'name' ? a.name.localeCompare(b.name)
      : (LABEL_ORDER[a.label] ?? 9) - (LABEL_ORDER[b.label] ?? 9) || b.late - a.late || a.name.localeCompare(b.name)))
  const all = data.students
  const attention = all.filter((s) => s.label === 'needs_attention' || s.label === 'behind').length
  const cards = [
    ['Students', all.length, one ? `in group ${groupName(one)}` : `in ${running.length} group${running.length === 1 ? '' : 's'}`],
    ['Finished today\'s lesson', all.filter((s) => s.todayDone).length, `of ${all.length}`],
    ['Need attention', attention, 'not passed, late or behind'],
    ['Waiting for AI marks', data.waiting.length, data.waiting.length ? 'see the list below' : 'nothing waiting'],
  ]
  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {cards.map(([t, n, sub]) => (
          <div key={t} className="rounded-[20px] border border-line bg-panel p-4">
            <p className="text-[12px] font-extrabold uppercase tracking-wide text-mist">{t}</p>
            <p className="mt-1 font-brand text-[28px] font-semibold leading-none">{n}</p>
            <p className="mt-1 text-[12px] font-semibold text-mist">{sub}</p>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {!one && running.length > 1 && [['all', 'All groups'], ...running.map((s) => [s.group_id, groupName(s.group_id)])].map(([k, t]) => (
          <button key={k} type="button" onClick={() => setFilter(k)} className={`h-10 rounded-[14px] px-4 text-sm font-extrabold ${filter === k ? 'bg-brass text-onbrass' : 'border border-line'}`}>{t}</button>
        ))}
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find a student" aria-label="Find a student" className="h-10 w-48 rounded-[14px] border border-line bg-transparent px-3 text-sm font-semibold" />
        <label className="text-sm font-extrabold">Sort <select value={sort} onChange={(e) => setSort(e.target.value)} className="ml-1 h-10 rounded-[14px] border border-line bg-transparent px-2">
          <option value="attention">Needs attention first</option><option value="points">Most points</option><option value="name">Name</option>
        </select></label>
        <button type="button" onClick={() => { setData(null); load() }} className="ml-auto h-10 rounded-[14px] border border-line px-4 text-sm font-extrabold">Refresh</button>
      </div>

      {list.length === 0 ? <Empty title="No students here">{q ? 'No name matches your search.' : 'This group has no students in the Foundation course yet. Students join automatically when they are added to the group.'}</Empty> : (
        <div className="overflow-x-auto rounded-[20px] border border-line bg-panel">
          <table className="w-full min-w-[860px] text-left text-[13px] font-semibold">
            <thead className="text-[12px] font-extrabold text-mist">
              <tr className="border-b border-line">
                <th className="p-3">Student</th>{!one && <th className="p-3">Group</th>}<th className="p-3">Today's lesson</th>
                <th className="p-3">Lessons finished</th><th className="p-3">Average</th><th className="p-3">Points</th><th className="p-3">Last active</th><th className="p-3">Status</th>
              </tr>
            </thead>
            <tbody>
              {list.map((s) => (
                <tr key={s.student_id} onClick={() => setOpen(s)} className="cursor-pointer border-b border-line last:border-0 hover:bg-panel-2">
                  <td className="p-3 text-[14px] font-extrabold">{s.name}{s.late > 0 && <span className="ml-2 rounded-xl bg-urgent-tint px-2 py-0.5 text-[11px] text-coral">{s.late} late</span>}</td>
                  {!one && <td className="p-3">{s.group}</td>}
                  <td className="p-3">
                    <span className="font-extrabold">Lesson {s.lessonNow}</span>
                    <span className="block text-[12px] text-mist">{s.todayDone ? 'Finished' : `Class ${s.cls}/${PARTS_OF.class.length} · Workbook ${s.wb}/${PARTS_OF.workbook.length}`}</span>
                  </td>
                  <td className="p-3">{s.finished} of {s.opened}</td>
                  <td className="p-3">{s.avg != null ? `${s.avg}%` : '–'}</td>
                  <td className="p-3">{s.points}</td>
                  <td className="p-3">{ago(s.last)}</td>
                  <td className="p-3"><Label k={s.label} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="text-[12px] font-semibold text-mist">Click a student to see all 36 lessons and every part. Status, for this month: {Object.values(LABELS).map((l) => `${l.text} = ${l.hint.replace(/\.$/, '').toLowerCase()}`).join('; ')}.</p>

      {data.waiting.length > 0 && (
        <section className="rounded-[20px] border border-line bg-panel p-4">
          <h3 className="font-brand text-[16px] font-semibold">Work the AI has not marked</h3>
          <p className="text-sm font-semibold text-mist">Usually the AI marks in under a minute. Open a try and press "Mark again".</p>
          <ul className="mt-2 grid gap-1">
            {data.waiting.map((a) => (
              <li key={a.id}><button type="button" onClick={() => setOpenTry(a)} className="w-full rounded-[14px] px-2 py-1.5 text-left text-sm font-semibold hover:bg-panel-2">
                <b>{a.who.name}</b> · Lesson {a.lesson} {a.kind === 'class' ? 'class page' : 'Workbook'} · {partLabel(a.kind, a.part)} · {fmtWhen(a.created_at)} · <span className="text-coral">{a.status === 'failed_check' ? 'could not be marked' : 'still waiting'}</span>
              </button></li>
            ))}
          </ul>
        </section>
      )}
      {(removed.length > 0 || removedMsg) && (
        <section className="rounded-[20px] border border-line bg-panel p-4">
          <h3 className="font-brand text-[16px] font-semibold">Removed from the course</h3>
          <p className="text-sm font-semibold text-mist">These students no longer see the course. Their marks are kept: "Add back" shows everything again.</p>
          {removedMsg && <p className="mt-2 text-sm font-extrabold">{removedMsg}</p>}
          <ul className="mt-2 grid gap-1">
            {removed.map((r) => (
              <li key={r.student_id + r.group_id} className="flex flex-wrap items-center justify-between gap-2 rounded-[14px] px-2 py-1.5 text-sm font-semibold hover:bg-panel-2">
                <span><b>{r.name}</b>{!one && ` · Group ${groupName(r.group_id)}`} · removed {ago(r.removed_at).toLowerCase()}</span>
                <button type="button" onClick={() => addBack(r)} className="focus-ring h-9 rounded-[14px] bg-brass px-3 text-[13px] font-extrabold text-onbrass">Add back</button>
              </li>
            ))}
          </ul>
        </section>
      )}
      {open && <StudentDetail s={open} onClose={() => setOpen(null)} onRemoved={() => { setRemovedMsg(`${open.name} was removed from the course.`); setOpen(null); setData(null); load() }} onChanged={() => { load() }} />}
      {openTry && <Attempts row={openTry.who} lesson={openTry.lesson} kind={openTry.kind} part={openTry.part} onClose={() => { setOpenTry(null); load() }} />}
    </div>
  )
}

/* ---------- This lesson (29 Dec 2026, Command 3): one group, one lesson, every class exercise ---------- */
const DAY_CLASS = ['listen', 'lb_listen', 'read', 'lb_read', 'translation', 'script', 't1', 'art', 'write', 'speak']
const DAY_HEAD = { listen: 'Listen', lb_listen: 'Lang L', read: 'Read', lb_read: 'Lang R', translation: 'Transl.', script: 'Script', t1: 'Task 1', art: 'Ideas', write: 'Writing', speak: 'Speak' }
const ROW_STATE = {
  finished: ['Finished', 'bg-reading-tint text-reading'],
  late: ['Late', 'bg-urgent-tint text-coral'],
  working: ['Working', 'bg-listening-tint text-listening'],
  none: ['Not started', 'bg-panel-2 text-mist'],
  locked: ['Not open yet', 'bg-panel-2 text-mist'],
}
const dayState = (r) => {
  if (r.status === 'locked') return 'locked'
  if (r.finished) return 'finished'
  if (r.late) return 'late'
  return Object.keys(r.cells || {}).length ? 'working' : 'none'
}
const wbDone = (r) => PARTS_OF.workbook.filter((p) => r.cells?.[`workbook.${p}`]?.passed).length
const isTester = (name) => /^website tester$/i.test(String(name || '').trim())

function Tile({ n, label, tone = '' }) {
  return (
    <div className="rounded-[20px] border border-line bg-panel p-4">
      <b className={`block font-brand text-[28px] font-semibold leading-none ${tone}`}>{n}</b>
      <span className="mt-1 block text-[13px] font-bold text-mist">{label}</span>
    </div>
  )
}

function Day({ group, started, goSetup, lessonNow }) {
  const [lesson, setLesson] = useState(lessonNow || null)
  const [rows, setRows] = useState(null)
  const [err, setErr] = useState('')
  const [msg, setMsg] = useState('')
  const [open, setOpen] = useState(null)
  const [t1open, setT1open] = useState(null)
  // 30 Dec (Jasur): every Workbook part is always shown; no more hidden "9/9" column.
  const showWb = true
  useEffect(() => {
    setRows(null)
    if (lessonNow) { setLesson(lessonNow); return }
    setLesson(null)
    if (started) courseState(group).then((s) => setLesson(s?.lesson_now || 1), () => setLesson(1))
  }, [group, started, lessonNow])
  const load = useCallback(() => { if (lesson) teacherDay(group, lesson).then((r) => { setRows(r); setErr('') }, (e) => setErr(e.message)) }, [group, lesson])
  useEffect(() => { setRows(null); load() }, [load])
  const t1 = useTaskOneCells(rows?.map((r) => r.student_id), lesson)
  const doTeach = async () => {
    if (!window.confirm('Open today\'s lesson for every student of this group now, before the class time?')) return
    try { const n = await teach(group); setMsg(`Lesson ${n} is now open for every student of this group.`); if (n) setLesson(n); load() } catch (e) { setErr(e.message) }
  }
  const sorted = useMemo(() => {
    const order = { finished: 0, working: 1, late: 1, none: 2, locked: 3 }
    return [...(rows || [])].sort((a, b) => (order[dayState(a)] - order[dayState(b)]) || ((b.lesson_pct || 0) - (a.lesson_pct || 0)) || a.name.localeCompare(b.name))
  }, [rows])
  if (!started) return <Empty title="This group has not started the Foundation course">Results appear here once the course is running. <button type="button" onClick={goSetup} className="font-extrabold text-brass underline">Set it up in Setup</button>.</Empty>
  const st = (rows || []).map(dayState)
  const startedRows = (rows || []).filter((r, i) => st[i] !== 'locked' && st[i] !== 'none')
  const avg = startedRows.length ? Math.round(startedRows.reduce((s, r) => s + Number(r.lesson_pct || 0), 0) / startedRows.length) : null
  const cellFor = (r, p) => {
    if (p === 't1') {
      const c = t1[r.student_id]?.class
      return <button type="button" title="Writing Task 1 (Introduction and Overview): click to read what the student wrote" onClick={() => setT1open(r)} className={`h-8 w-full min-w-[46px] rounded-xl text-[12px] font-extrabold ${c ? (c.pass === true ? 'bg-reading-tint text-reading' : c.pass === false ? 'bg-urgent-tint text-coral' : 'bg-writing-tint text-writing') : 'bg-panel-2 text-mist'}`}>{c?.text || '–'}</button>
    }
    const c = r.cells?.[`class.${p}`]
    return <button type="button" title={`${partLabel('class', p)}${c?.attempts ? ` · ${c.attempts} ${c.attempts === 1 ? 'try' : 'tries'}` : ' · not tried'}`} onClick={() => setOpen({ r, k: 'class', p })} className={`h-8 w-full min-w-[46px] rounded-xl text-[12px] font-extrabold ${!c ? 'bg-panel-2 text-mist' : c.passed ? 'bg-reading-tint text-reading' : 'bg-writing-tint text-writing'}`}>{cellText('class', p, c) || (c ? '✓' : '–')}</button>
  }
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" disabled={!lesson || lesson <= 1} onClick={() => setLesson(lesson - 1)} className="h-11 w-11 rounded-[14px] border border-line bg-panel text-lg font-extrabold disabled:opacity-40" aria-label="Previous lesson">‹</button>
        <label className="flex items-center gap-2 font-brand text-[20px] font-semibold">Lesson
          <select value={lesson || ''} onChange={(e) => setLesson(+e.target.value)} className="h-11 rounded-[14px] border border-line bg-panel px-2 font-brand text-[18px]" aria-label="Lesson">
            {Array.from({ length: 36 }, (_, i) => <option key={i + 1} value={i + 1}>{i + 1}</option>)}
          </select>
        </label>
        <button type="button" disabled={!lesson || lesson >= 36} onClick={() => setLesson(lesson + 1)} className="h-11 w-11 rounded-[14px] border border-line bg-panel text-lg font-extrabold disabled:opacity-40" aria-label="Next lesson">›</button>
        <span className="text-sm font-semibold text-mist">{lesson === lessonNow ? "Today's lesson for this group" : `Lesson ${lessonNow ? `${lessonNow} is today's` : ''}`} · each box is the student's best result for that exercise</span>
        <button type="button" onClick={doTeach} title="Opens today's lesson for every student now, even before the class time." className="ml-auto h-10 rounded-[14px] border border-line px-4 text-sm font-extrabold">Open today's lesson now</button>
      </div>
      {msg && <p className="text-sm font-extrabold">{msg}</p>}
      {err && <p className="text-sm font-semibold text-coral">{err}</p>}
      {!rows ? <p className="text-sm font-semibold text-mist">Loading…</p> : rows.length === 0 ? <Empty title="No students yet">This group has no students in the Foundation course.</Empty> : (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            <Tile n={st.filter((x) => x === 'finished').length} label="Finished" tone="text-reading" />
            <Tile n={st.filter((x) => x === 'working' || x === 'late').length} label="Working" />
            <Tile n={st.filter((x) => x === 'none').length} label="Not started" />
            <Tile n={st.filter((x) => x === 'locked').length} label="Not open yet" />
            <Tile n={avg == null ? '–' : `${avg}%`} label="Average progress of students who started" tone="text-brass" />
          </div>
          <div className="overflow-x-auto rounded-[20px] border border-line bg-panel">
            <table className="w-full min-w-[1180px] text-left text-[12px] font-semibold">
              <thead className="text-mist">
                <tr>
                  <th className="sticky left-0 z-10 bg-panel" />
                  <th colSpan={DAY_CLASS.length} className="px-1 pt-2 text-center"><span className="block rounded-lg bg-listening-tint py-1 text-[12px] font-extrabold text-listening">Class page</span></th>
                  <th colSpan={TABLE_PARTS.workbook.length} className="border-l border-line px-1 pt-2 text-center"><span className="block rounded-lg bg-writing-tint py-1 text-[12px] font-extrabold text-writing">Workbook (homework): {PARTS_OF.workbook.length} required parts</span></th>
                  <th colSpan={2} />
                </tr>
                <tr className="border-b border-line">
                  <th className="sticky left-0 z-10 bg-panel p-2 text-[12px]">Student</th>
                  {DAY_CLASS.map((p) => <th key={p} className={`p-1 text-center text-[11px] leading-tight ${isOptionalPart('class', p) ? 'text-speaking' : ''}`} title={p === 't1' ? 'Writing Task 1: Introduction and Overview' : partLabel('class', p)}>{DAY_HEAD[p]}{isOptionalPart('class', p) && <span className="block text-[10px]">(opt.)</span>}</th>)}
                  {showWb ? TABLE_PARTS.workbook.map((p, i) => <th key={`w${p}`} className={`p-1 text-center text-[11px] leading-tight ${i === 0 ? 'border-l border-line' : ''}`} title={partLabel('workbook', p)}>{shortName('workbook', p)}</th>)
                    : <th className="border-l border-line p-1 text-center text-[11px]" title="Workbook: the 9 required parts">Work&shy;book</th>}
                  <th className="p-2">Lesson progress</th><th className="p-2">Status</th>
                </tr>
              </thead>
              <tbody>{sorted.map((r) => {
                const s = dayState(r), pct = Math.round(Number(r.lesson_pct || 0))
                return (
                  <tr key={r.student_id} className="border-b border-line last:border-0">
                    <td className="sticky left-0 z-10 max-w-[180px] truncate bg-panel p-2 text-[13px] font-extrabold" title={r.name}>{r.name}</td>
                    {DAY_CLASS.map((p) => <td key={p} className="p-0.5 text-center">{cellFor(r, p)}</td>)}
                    {showWb ? TABLE_PARTS.workbook.map((p, i) => {
                      const c = r.cells?.[`workbook.${p}`]
                      return <td key={`w${p}`} className={`p-0.5 text-center ${i === 0 ? 'border-l border-line' : ''}`}><button type="button" onClick={() => (p === 't1' ? setT1open(r) : setOpen({ r, k: 'workbook', p }))} className={`h-8 w-full min-w-[44px] rounded-xl ${tone(c)}`}>{cellText('workbook', p, c) || '·'}</button></td>
                    }) : <td className="border-l border-line p-2 text-center font-extrabold">{wbDone(r)}/{PARTS_OF.workbook.length}</td>}
                    <td className="p-2"><div className="flex items-center gap-2"><div className="h-2 w-16 overflow-hidden rounded-full bg-panel-2"><i className="block h-full rounded-full bg-brass" style={{ width: `${pct}%` }} /></div><b className="w-9 text-right">{pct}%</b></div></td>
                    <td className="p-2"><span className={`whitespace-nowrap rounded-xl px-2 py-1 text-[11px] font-extrabold ${ROW_STATE[s][1]}`}>{ROW_STATE[s][0]}</span></td>
                  </tr>)
              })}</tbody>
            </table>
          </div>
          <Legend items={[['bg-reading-tint', 'Passed'], ['bg-writing-tint', 'Below the pass mark'], ['bg-panel-2', 'Not tried']]} />
          <p className="text-[12px] font-semibold text-mist">Percent for tests, band for Speaking and the Ideas talk. Task 1: 1/2 = one of the two steps passed, Done = both passed. Lang L / Lang R = language boxes (Listening / Reading). (opt.) = optional Extra practice, not needed to finish. Click a box to see every try.</p>
        </>
      )}
      {open && <Attempts row={open.r} lesson={lesson} kind={open.k} part={open.p} onClose={() => { setOpen(null); load() }} />}
      {t1open && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-3" onClick={() => setT1open(null)}>
          <div role="dialog" aria-label="Writing Task 1" className="max-h-[90vh] w-full max-w-3xl overflow-auto rounded-[20px] bg-panel p-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between gap-2"><b className="text-[15px]">{t1open.name} · Lesson {lesson} · Writing Task 1</b><button type="button" onClick={() => setT1open(null)} className="h-9 rounded-[14px] border border-line px-3 text-sm font-extrabold">Close</button></div>
            <TaskOne studentId={t1open.student_id} lesson={lesson} />
          </div>
        </div>
      )}
    </div>
  )
}

/* ---------- Course map (29 Dec 2026, Command 4): 36 boxes per student, in three months ---------- */
const MAP_STATE = {
  F: ['bg-reading text-white', 'Finished on time'],
  f: ['bg-saffron text-onsaffron', 'Finished late'],
  O: ['bg-listening-tint text-listening ring-1 ring-listening', 'Open now'],
  L: ['bg-coral text-white', 'Overdue, not finished'],
  C: ['bg-panel border border-dashed border-mist/50 text-mist', 'Catch-up (no deadline)'],
  X: ['bg-panel-2 text-mist/60', 'Not open yet'],
}
const mapCode = (b) => (b.finished ? (b.late ? 'f' : 'F') : b.status === 'locked' ? 'X' : b.status === 'catchup' ? 'C' : b.late ? 'L' : 'O')
const whereText = (boxes) => {
  const open = boxes.filter((b) => b.status === 'open')
  const cur = open.length ? open[open.length - 1] : null
  const behind = boxes.filter((b) => mapCode(b) === 'L').length
  if (!cur) return { lesson: 0, text: 'Not open yet' }
  const what = behind ? `${behind} behind` : cur.finished ? 'finished' : cur.pct ? 'working' : 'not started'
  return { lesson: cur.lesson, text: `Lesson ${cur.lesson} · ${what}` }
}
/** teacherCourse rows -> the shape StudentDetail reads */
const detailRow = (r, group, groupLabel) => ({
  ...r, group_id: group, group: groupLabel, last: undefined,
  finished: r.boxes.filter((b) => b.finished).length, opened: r.boxes.filter((b) => b.status !== 'locked').length,
  lessonNow: whereText(r.boxes).lesson || 1,
})

function useCourseRows(group, started) {
  const [rows, setRows] = useState(null)
  const [err, setErr] = useState('')
  const load = useCallback(() => { setErr(''); if (started) teacherCourse(group).then(setRows, (e) => setErr(e.message)) }, [group, started])
  useEffect(() => { setRows(null); load() }, [load])
  return { rows, err, load }
}

function Course({ group, started, goSetup, groupLabel }) {
  const { rows, err, load } = useCourseRows(group, started)
  const [sort, setSort] = useState('where')
  const [q, setQ] = useState('')
  const [detail, setDetail] = useState(null)
  if (!started) return <Empty title="This group has not started the Foundation course">The course map appears once the course is running. <button type="button" onClick={goSetup} className="font-extrabold text-brass underline">Set it up in Setup</button>.</Empty>
  if (err) return <p className="text-sm font-semibold text-coral">{err}</p>
  if (!rows) return <p className="text-sm font-semibold text-mist">Loading…</p>
  if (!rows.length) return <Empty title="No students yet">This group has no students in the Foundation course.</Empty>
  const list = rows
    .map((r) => ({ r, w: whereText(r.boxes || []), done: (r.boxes || []).filter((b) => b.finished).length }))
    .filter((x) => !q || x.r.name.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => (sort === 'name' ? a.r.name.localeCompare(b.r.name) : (b.w.lesson - a.w.lesson) || (b.done - a.done) || a.r.name.localeCompare(b.r.name)))
  const fmtTitle = (b) => `Lesson ${b.lesson} · ${MAP_STATE[mapCode(b)][1].toLowerCase()}${b.pct != null && b.status !== 'locked' ? ` · ${Math.round(b.pct)}%` : ''}`
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find a student" aria-label="Find a student" className="h-10 w-52 rounded-[14px] border border-line bg-panel px-3 text-sm font-semibold" />
        <div className="flex rounded-[14px] border border-line p-0.5" role="group" aria-label="Sort">
          {[['where', 'Furthest first'], ['name', 'Name A to Z']].map(([k, t]) => <button key={k} type="button" onClick={() => setSort(k)} className={`h-9 rounded-xl px-3 text-[13px] font-extrabold ${sort === k ? 'bg-brass text-onbrass' : ''}`}>{t}</button>)}
        </div>
        <button type="button" onClick={load} className="ml-auto h-10 rounded-[14px] border border-line px-4 text-sm font-extrabold">Refresh</button>
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-[12px] font-semibold text-mist">
        {Object.entries(MAP_STATE).map(([k, [cls, t]]) => <span key={k} className="flex items-center gap-1.5"><span className={`grid h-5 w-5 place-items-center rounded-md text-[10px] font-extrabold ${cls}`}>{k}</span>{t}</span>)}
      </div>
      <div className="grid gap-2">
        {list.map(({ r, w }) => (
          <div key={r.student_id} className="rounded-[20px] border border-line bg-panel p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div><b className="text-sm">{r.name}</b><span className={`ml-2 text-[12px] font-bold ${/behind/.test(w.text) ? 'text-coral' : 'text-mist'}`}>{w.text}</span></div>
              <b className="text-[13px]">{r.points} <span className="font-semibold text-mist">points</span></b>
            </div>
            <div className="mt-2 grid gap-2 md:grid-cols-3">
              {[1, 2, 3].map((m) => (
                <div key={m}>
                  <span className="text-[11px] font-extrabold uppercase tracking-wide text-mist">Month {m}</span>
                  <div className="mt-1 grid grid-cols-12 gap-0.5">
                    {(r.boxes || []).filter((b) => monthOf(b.lesson) === m).map((b) => {
                      const c = mapCode(b)
                      return <button key={b.lesson} type="button" title={fmtTitle(b)} onClick={() => setDetail({ s: detailRow(r, group, groupLabel), lesson: b.lesson })} className={`grid h-7 place-items-center rounded-md text-[10px] font-extrabold ${MAP_STATE[c][0]}`}>{b.lesson}</button>
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
      <p className="text-[12px] font-semibold text-mist">Click a box to open the student on that lesson. Catch-up lessons (before the lesson a student joined at, or missed ones) have no deadline and are never late.</p>
      {detail && <StudentDetail s={{ ...detail.s, lessonNow: detail.lesson }} onClose={() => setDetail(null)} onRemoved={() => { setDetail(null); load() }} onChanged={load} />}
    </div>
  )
}

/* ---------- Points (29 Dec 2026, Command 5): the group's Foundation points, highest first ---------- */
// 29 Dec 2026: each student's pet (migration 174): buddy, how fed it is now (8 a day off since the last meal), stars spent.
function usePets(ids) {
  const [pets, setPets] = useState({})
  const key = ids.join(',')
  useEffect(() => {
    if (!ids.length) return
    Promise.all([
      supabase.from('foundation_student_pref').select('student_id,buddy,pet_name').in('student_id', ids),
      supabase.from('foundation_buddy_state').select('student_id,fed,fed_at').in('student_id', ids),
      supabase.from('foundation_star_spend').select('student_id,price').in('student_id', ids),
    ]).then(([p, s, sp]) => {
      const out = {}
      for (const r of p.data || []) out[r.student_id] = { buddy: r.buddy, petName: r.pet_name, fed: null, spent: 0 }
      for (const r of s.data || []) {
        const days = r.fed_at ? (Date.now() - new Date(r.fed_at).getTime()) / 86400000 : 0
        ;(out[r.student_id] ||= { spent: 0 }).fed = Math.max(0, Math.round(r.fed - 8 * days))
      }
      for (const r of sp.data || []) (out[r.student_id] ||= { fed: null, spent: 0 }).spent += r.price
      setPets(out)
    }, () => setPets({}))
  }, [key]) // eslint-disable-line react-hooks/exhaustive-deps
  return pets
}
function PetCell({ p }) {
  if (!p || !p.buddy) return <span className="hidden text-right text-[12.5px] font-semibold text-mist sm:block">no buddy yet</span>
  const name = p.petName || (p.buddy === 'rex' ? 'Rex' : 'Luna')
  const tone = p.fed == null ? 'text-mist' : p.fed < 25 ? 'text-coral' : p.fed < 60 ? 'text-writing' : 'text-reading'
  return (
    <span className="hidden text-right text-[12.5px] font-bold leading-tight sm:block" title="How fed the pet is now, and stars spent in the pet corner">
      {name} · <span className={tone}>{p.fed == null ? 'not visited' : `${p.fed}% fed`}</span>
      <span className="block font-semibold text-mist">{p.spent} stars spent</span>
    </span>
  )
}

function Points({ group, started, goSetup }) {
  const { rows, err } = useCourseRows(group, started)
  const pets = usePets((rows || []).map((r) => r.student_id))
  if (!started) return <Empty title="This group has not started the Foundation course">Points appear once the course is running. <button type="button" onClick={goSetup} className="font-extrabold text-brass underline">Set it up in Setup</button>.</Empty>
  if (err) return <p className="text-sm font-semibold text-coral">{err}</p>
  if (!rows) return <p className="text-sm font-semibold text-mist">Loading…</p>
  const list = rows.filter((r) => !isTester(r.name)).map((r) => ({
    ...r, done: (r.boxes || []).filter((b) => b.finished).length, late: (r.boxes || []).filter((b) => b.finished && b.late).length,
  }))
  if (!list.length) return <Empty title="No students yet">This group has no students in the Foundation course.</Empty>
  const ranked = [...list].sort((a, b) => (b.points - a.points) || a.name.localeCompare(b.name))
  const withPts = ranked.filter((r) => r.points > 0), zero = ranked.filter((r) => r.points <= 0).sort((a, b) => a.name.localeCompare(b.name))
  const max = Math.max(1, ...list.map((r) => r.points))
  const total = list.reduce((s, r) => s + r.points, 0)
  const MEDAL = ['bg-saffron text-onsaffron', 'bg-panel-2 text-paper ring-2 ring-mist/40', 'bg-writing-tint text-writing ring-2 ring-writing/40']
  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-3 gap-3">
        <Tile n={max === 1 && !withPts.length ? 0 : max} label="Highest points" tone="text-brass" />
        <Tile n={Math.round(total / list.length)} label="Average points" />
        <Tile n={total} label="Total points of the group" />
      </div>
      <div className="rounded-[20px] border border-line bg-panel">
        <div className="grid grid-cols-[2.5rem_minmax(0,1fr)_4.5rem] items-center gap-3 border-b border-line px-3 py-2 text-[12px] font-extrabold text-mist sm:grid-cols-[2.5rem_minmax(0,14rem)_minmax(0,1fr)_4.5rem_5rem_3.5rem_8.5rem]">
          <span>#</span><span>Student</span><span className="hidden sm:block" /><span className="text-right">Points</span><span className="hidden text-right sm:block">Finished</span><span className="hidden text-right sm:block">Late</span><span className="hidden text-right sm:block">Pet</span>
        </div>
        {[...withPts, ...zero].map((r, i) => {
          const rank = r.points > 0 ? i + 1 : null
          return (
            <div key={r.student_id} className="grid grid-cols-[2.5rem_minmax(0,1fr)_4.5rem] items-center gap-3 border-b border-line px-3 py-2 last:border-0 sm:grid-cols-[2.5rem_minmax(0,14rem)_minmax(0,1fr)_4.5rem_5rem_3.5rem_8.5rem]">
              <span className={`grid h-8 w-8 place-items-center rounded-xl text-[13px] font-extrabold ${rank && rank <= 3 ? MEDAL[rank - 1] : 'text-mist'}`}>{rank || '–'}</span>
              <div className="min-w-0">
                <b className="block truncate text-[14px]">{r.name}</b>
                <div className="mt-1 h-2 overflow-hidden rounded-full bg-panel-2 sm:hidden"><i className="block h-full rounded-full bg-brass" style={{ width: `${(r.points / max) * 100}%` }} /></div>
              </div>
              <div className="hidden h-2.5 overflow-hidden rounded-full bg-panel-2 sm:block"><i className="block h-full rounded-full bg-brass" style={{ width: `${(r.points / max) * 100}%` }} /></div>
              <b className="text-right font-brand text-[15px] font-semibold">{r.points}</b>
              <span className="hidden text-right text-[13px] font-bold sm:block">{r.done}</span>
              <span className={`hidden text-right text-[13px] font-bold sm:block ${r.late ? 'text-coral' : 'text-mist'}`}>{r.late}</span>
              <PetCell p={pets[r.student_id]} />
            </div>
          )
        })}
      </div>
      <p className="text-[12px] font-semibold text-mist">Foundation points only (Homework and Intensive have their own leaderboards). Finished = lessons finished; Late = lessons finished after their due time. Pet = the student's buddy, how fed it is now, and stars spent on it (spending never lowers points).</p>
    </div>
  )
}

/* ---------- Setup, right column: the next classes with their lesson numbers, and the days off ---------- */
function NextClasses({ group, st, ver }) {
  const [list, setList] = useState(null)
  const [off, setOff] = useState([])
  const [err, setErr] = useState('')
  useEffect(() => {
    setList(null); setErr('')
    if (!st?.saved) return
    Promise.all([
      calendar(group, null, 70),
      supabase.from('foundation_days_off').select('id,group_id,from_date,to_date,reason').or(`group_id.eq.${group},group_id.is.null`).gte('to_date', new Date().toISOString().slice(0, 10)).order('from_date')
        .then(({ data }) => data || []),
    ]).then(([cal, o]) => {
      const now = Date.now()
      const begin = st.started ? now : new Date(`${String(st.course_start).slice(0, 10)}T00:00:00`).getTime()
      let n = st.started ? (st.lesson_now || 1) : (st.first_lesson || 1) - 1
      const rows = []
      for (const c of cal) {
        const t = new Date(c.class_time).getTime()
        if (t < begin) continue
        if (c.is_off) { rows.push({ t: c.class_time, off: true, reason: c.reason }); continue }
        n += 1
        if (n > 36) break
        rows.push({ t: c.class_time, lesson: n })
        if (rows.filter((r) => !r.off).length >= 10) break
      }
      setList(rows); setOff(o)
    }, (e) => setErr(e.message))
  }, [group, st, ver])
  return (
    <section className="rounded-[20px] border border-line bg-panel p-4">
      <h3 className="font-brand text-[16px] font-semibold">Next classes</h3>
      {!st ? <p className="mt-2 text-sm font-semibold text-mist">Loading…</p> : !st.saved ? <p className="mt-2 text-sm font-semibold text-mist">Save the class days and times first. The next classes with their lesson numbers will appear here.</p> : (
        <>
          <p className="mt-1 text-sm font-semibold text-mist">{st.started ? `Today is lesson ${st.lesson_now}. Each lesson opens for the students at its class time.` : 'This is the plan once you press Start.'}</p>
          {err && <p className="mt-2 text-sm font-semibold text-coral">{err}</p>}
          {!list ? <p className="mt-2 text-sm font-semibold text-mist">Loading…</p> : list.length === 0 ? <p className="mt-2 text-sm font-semibold text-mist">No more classes: the course is finished.</p> : (
            <ul className="mt-2 grid gap-1">
              {list.map((r) => (
                <li key={r.t} className={`flex items-center justify-between rounded-[14px] px-3 py-2 text-sm font-semibold ${r.off ? 'bg-panel-2 text-mist line-through' : 'border border-line'}`}>
                  <span>{fmtWhen(r.t)}</span>
                  <span className="font-extrabold">{r.off ? `Day off${r.reason ? `: ${r.reason}` : ''}` : `Lesson ${r.lesson}`}</span>
                </li>
              ))}
            </ul>
          )}
          {off.length > 0 && (
            <>
              <h4 className="mt-4 text-sm font-extrabold">Days off coming up</h4>
              <ul className="mt-1 grid gap-1 text-sm font-semibold">{off.map((o) => <li key={o.id}>{fmtDay(o.from_date)}{o.to_date !== o.from_date ? ` to ${fmtDay(o.to_date)}` : ''}{o.reason ? ` · ${o.reason}` : ''}{!o.group_id ? ' · all groups' : ''}</li>)}</ul>
            </>
          )}
        </>
      )}
    </section>
  )
}

function Setup({ group }) {
  const [slots, setSlots] = useState([{ dow: 1, time: '14:00' }, { dow: 3, time: '14:00' }, { dow: 5, time: '14:00' }])
  const [start, setStart] = useState('')
  const [first, setFirst] = useState(1)
  const [end, setEnd] = useState('')
  const [off, setOff] = useState({ from: '', to: '', reason: '' })
  const [msg, setMsg] = useState('')
  const [st, setSt] = useState(null)
  const [ask, setAsk] = useState(false)
  const [askStop, setAskStop] = useState(false)
  const [ver, setVer] = useState(0)
  const load = useCallback(() => courseState(group).then((r) => {
    setSt(r)
    if (r.saved) { setSlots(r.slots); setStart(String(r.course_start).slice(0, 10)); setFirst(r.first_lesson); setEnd(String(r.course_end).slice(0, 10)) }
  }, (e) => setMsg(e.message)), [group])
  useEffect(() => { setAsk(false); setAskStop(false); load() }, [load])
  const valid = start && slots.length > 0
  const doStart = async () => { try { const r = await startCourse(group, start || null, first); setMsg(`Started. ${r.students} students can open lesson ${r.first_lesson} from ${String(r.course_start).slice(0, 10)}. Course end: ${String(r.course_end).slice(0, 10)}.`); setAsk(false); load(); setVer((v) => v + 1) } catch (e) { setMsg(e.message) } }
  const doStop = async () => { try { await stopCourse(group); setMsg('Paused. Students see "not started yet". Their progress is kept.'); setAskStop(false); load(); setVer((v) => v + 1) } catch (e) { setMsg(e.message) } }
  const suggest = async () => { try { const e = await suggestEnd(slots, start, first); setEnd(String(e).slice(0, 10)) } catch (e) { setMsg(e.message) } }
  const save = async () => { try { await setupGroup(group, slots, start, first, end || null); setMsg(st && st.started ? 'Saved. The course is running.' : 'Saved. The course has NOT started yet: press "Start the course" when the group begins.'); load(); setVer((v) => v + 1) } catch (e) { setMsg(e.message) } }
  const dayOff = async () => { try { await announceDayOff(group, off.from, off.to || off.from, off.reason); setMsg('Day off saved. Classes on those days are skipped and the end date moved.'); setOff({ from: '', to: '', reason: '' }); load(); setVer((v) => v + 1) } catch (e) { setMsg(e.message) } }
  return (
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,36rem)_minmax(0,1fr)]">
    <div className="grid gap-5">
      <section className={`rounded-[20px] border border-line p-4 ${st && st.started ? 'bg-reading-tint text-reading' : 'bg-writing-tint text-writing'}`}>
        <h3 className="font-brand text-[16px] font-semibold">{!st ? 'Loading…' : st.started ? 'The course is running' : 'The course has not started'}</h3>
        {st && st.started && <p className="mt-1 text-sm font-semibold">Started {String(st.started_at).slice(0, 10)} · lesson {st.lesson_now} today · {st.students} students · ends {String(st.course_end).slice(0, 10)}</p>}
        {st && !st.started && <p className="mt-1 text-sm font-semibold">{st.saved ? 'Students see "not started yet" and nothing is open. Check the days and the first lesson below, then press Start.' : 'Save the class days and times below first, then press Start.'}</p>}
        {st && st.saved && !st.started && !ask && <button type="button" disabled={!valid} onClick={() => setAsk(true)} className="focus-ring mt-3 h-11 rounded-[14px] bg-saffron px-5 text-sm font-extrabold text-onsaffron disabled:opacity-50">Start the course</button>}
        {st && st.saved && !st.started && ask && (
          <div className="mt-3 text-sm font-extrabold">
            <p>Start now? The first class is on <b>{start || 'today'}</b> with lesson <b>{first}</b>. Every student in the group can open it at that time.</p>
            <div className="mt-2 flex gap-2">
              <button type="button" onClick={doStart} className="focus-ring h-11 rounded-[14px] bg-saffron px-5 text-onsaffron">Yes, start</button>
              <button type="button" onClick={() => setAsk(false)} className="h-11 rounded-[14px] border border-line px-5">Not yet</button>
            </div>
          </div>)}
        {st && st.started && !askStop && <button type="button" onClick={() => setAskStop(true)} className="mt-3 h-11 rounded-[14px] border border-line px-5 text-sm font-extrabold">Pause the course</button>}
        {st && st.started && askStop && (
          <div className="mt-3 text-sm font-extrabold">
            <p>Pause the course? Students will see "not started yet" and cannot open any lesson until you start it again. Their work is kept.</p>
            <div className="mt-2 flex gap-2">
              <button type="button" onClick={doStop} className="h-11 rounded-[14px] bg-coral px-5 text-white">Yes, pause</button>
              <button type="button" onClick={() => setAskStop(false)} className="h-11 rounded-[14px] border border-line px-5">Keep it running</button>
            </div>
          </div>)}
      </section>
      <section className="rounded-[20px] border border-line bg-panel p-4">
        <h3 className="font-brand text-[16px] font-semibold">Class days and times</h3>
        {slots.map((s, i) => (
          <div key={i} className="mt-2 flex gap-2">
            <select value={s.dow} onChange={(e) => setSlots(slots.map((x, j) => j === i ? { ...x, dow: +e.target.value } : x))} className="h-10 rounded-[14px] border border-line bg-transparent px-2">{DOW.map((d, k) => <option key={d} value={k + 1}>{d}</option>)}</select>
            <input type="time" value={s.time} onChange={(e) => setSlots(slots.map((x, j) => j === i ? { ...x, time: e.target.value } : x))} className="h-10 rounded-[14px] border border-line bg-transparent px-2" />
            <button type="button" onClick={() => setSlots(slots.filter((_, j) => j !== i))} className="h-10 rounded-[14px] border border-line px-3 text-sm font-extrabold">Remove</button>
          </div>))}
        <button type="button" onClick={() => setSlots([...slots, { dow: 2, time: '14:00' }])} className="mt-2 h-10 rounded-[14px] border border-line px-3 text-sm font-extrabold">Add a day</button>
        <div className="mt-3 flex flex-wrap gap-3 text-sm font-extrabold">
          <label>Start date <input type="date" value={start} onChange={(e) => setStart(e.target.value)} className="ml-1 h-10 rounded-[14px] border border-line bg-transparent px-2" /></label>
          <label>First lesson <input type="number" min="1" max="36" value={first} onChange={(e) => setFirst(+e.target.value || 1)} className="ml-1 h-10 w-20 rounded-[14px] border border-line bg-transparent px-2" /></label>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2 text-sm font-extrabold">
          <label>End date <input type="date" value={end} onChange={(e) => setEnd(e.target.value)} className="ml-1 h-10 rounded-[14px] border border-line bg-transparent px-2" /></label>
          <button type="button" disabled={!valid} onClick={suggest} className="h-10 rounded-[14px] border border-line px-3 disabled:opacity-50">Suggest the end date</button>
        </div>
        <button type="button" disabled={!valid} onClick={save} className="focus-ring mt-4 h-11 rounded-[14px] bg-saffron px-5 text-sm font-extrabold text-onsaffron disabled:opacity-50">Save days and dates</button>
      </section>
      <section className="rounded-[20px] border border-line bg-panel p-4">
        <h3 className="font-brand text-[16px] font-semibold">Day off</h3>
        <div className="mt-2 flex flex-wrap gap-2 text-sm font-extrabold">
          <input type="date" value={off.from} onChange={(e) => setOff({ ...off, from: e.target.value })} className="h-10 rounded-[14px] border border-line bg-transparent px-2" aria-label="From" />
          <input type="date" value={off.to} onChange={(e) => setOff({ ...off, to: e.target.value })} className="h-10 rounded-[14px] border border-line bg-transparent px-2" aria-label="To (optional)" />
          <input value={off.reason} onChange={(e) => setOff({ ...off, reason: e.target.value })} placeholder="Reason (optional)" className="h-10 rounded-[14px] border border-line bg-transparent px-3" />
        </div>
        <button type="button" disabled={!off.from} onClick={dayOff} className="mt-3 h-11 rounded-[14px] border border-line px-5 text-sm font-extrabold disabled:opacity-50">Announce day off</button>
      </section>
      {msg && <p className="text-sm font-extrabold">{msg}</p>}
    </div>
    <NextClasses group={group} st={st} ver={ver} />
    </div>
  )
}

/* ---------- Decks (teacher only): the 36 + 36 PowerPoint decks. Students can never read them (storage rule: names starting "deck"). ---------- */
const deckPath = (n, kind) => `lesson-${String(n).padStart(2, '0')}/deck-${kind}.pptx`
function Decks({ sched, groupName }) {
  const [month, setMonth] = useState(1)
  const [today, setToday] = useState([])
  useEffect(() => {
    const run = (sched || []).filter((s) => s.started_at)
    Promise.all(run.map((s) => courseState(s.group_id).then(async (st) => {
      const lesson = st?.lesson_now || 1
      const files = await supabase.storage.from('fcourse').list(`lesson-${String(lesson).padStart(2, '0')}`, { limit: 100 }).then(({ data }) => data || [], () => [])
      return { group: groupName(s.group_id), lesson, html: files.some((f) => f.name === 'deck-class.html') }
    }, () => null))).then((l) => {
      const ok = l.filter(Boolean)
      setToday(ok)
      if (ok[0]) setMonth(monthOf(ok[0].lesson))
    })
  }, [sched, groupName])
  const [have, setHave] = useState(null) // null while loading, then 'n:kind' -> size in MB
  const [busy, setBusy] = useState('')
  const [msg, setMsg] = useState('')
  useEffect(() => {
    let off = false
    setHave(null)
    const lessons = Array.from({ length: 12 }, (_, i) => (month - 1) * 12 + i + 1)
    Promise.all(
      lessons.map((n) =>
        supabase.storage.from('fcourse').list(`lesson-${String(n).padStart(2, '0')}`, { limit: 100 }).then(({ data }) => [n, data || []]),
      ),
    ).then((all) => {
      if (off) return
      const h = {}
      all.forEach(([n, files]) =>
        files.forEach((f) => {
          const m = /^deck-(class|workbook)\.(pptx|html)$/.exec(f.name)
          if (m && (m[2] === 'html' || h[`${n}:${m[1]}`] === undefined)) h[`${n}:${m[1]}`] = Math.round(((f.metadata?.size || 0) / 1048576) * 10) / 10
          if (m && m[2] === 'html') h[`${n}:classfmt`] = 'html'
        }),
      )
      setHave(h)
    })
    return () => { off = true }
  }, [month])
  const open = async (n, kind, html) => {
    setBusy(`${n}:${kind}`); setMsg('')
    if (kind === 'class' && (html || have?.[`${n}:classfmt`] === 'html')) { // HTML class screen: its own tab
      const r = await openClassDeck(n)
      setMsg(r.ok ? `Lesson ${n} opened in a new tab. Press F for full screen, W for the teacher window. Keep this tab open while you teach.` : `Could not open lesson ${n}: ${r.message}`)
      setBusy('')
      return
    }
    try { setViewer({ n, kind, url: await deckViewerUrl(n, kind), title: `Lesson ${n}, ${kind === 'class' ? 'class deck' : 'Workbook deck'}` }) } catch (e) { setMsg(`Could not open the deck of lesson ${n}: ${e.message}`) }
    setBusy('')
  }
  const [viewer, setViewer] = useState(null)
  const Btn = ({ n, kind, label }) => {
    const size = have?.[`${n}:${kind}`]
    return size === undefined
      ? <span className="flex h-10 items-center rounded-[14px] border border-dashed border-line px-3 text-xs font-bold text-mist">{label}: {have ? 'not uploaded' : 'checking…'}</span>
      : <button type="button" disabled={busy === `${n}:${kind}`} onClick={() => open(n, kind)} className="h-10 rounded-[14px] bg-brass px-4 text-sm font-extrabold text-onbrass disabled:opacity-60">{busy === `${n}:${kind}` ? 'Preparing…' : `${label} · ${size} MB`}</button>
  }
  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm font-semibold text-mist">Teacher only. A Class screen opens in a new browser tab (F = full screen, W = teacher window, M = slide menu; keep this tab open while you teach). Other decks open right here in the PowerPoint viewer; press Full screen to show them to the class. If a video inside a slide does not play, press Download and open it in PowerPoint.</p>
      {today.length > 0 && (
        <div className="grid gap-2">
          {today.map((d) => (
            <div key={d.group} className="flex flex-wrap items-center gap-3 rounded-[20px] border-2 border-saffron bg-panel px-4 py-3">
              <span className="font-brand text-[15px] font-semibold text-paper">Today · group {d.group} · Lesson {d.lesson}</span>
              <button type="button" disabled={!!busy} onClick={() => open(d.lesson, 'class', d.html)} className="h-10 rounded-[14px] bg-saffron px-4 text-sm font-extrabold text-onsaffron disabled:opacity-60">{busy === `${d.lesson}:class` ? 'Preparing…' : d.html ? 'Class screen' : 'Class deck'}</button>
              <button type="button" disabled={!!busy} onClick={() => open(d.lesson, 'workbook')} className="h-10 rounded-[14px] border border-line px-4 text-sm font-extrabold disabled:opacity-60">{busy === `${d.lesson}:workbook` ? 'Preparing…' : 'Workbook deck'}</button>
            </div>
          ))}
        </div>
      )}
      <div className="flex gap-2">
        {[1, 2, 3].map((m) => <button key={m} type="button" onClick={() => setMonth(m)} className={`h-10 rounded-[14px] px-4 text-sm font-extrabold ${month === m ? 'bg-brass text-onbrass' : 'border border-line'}`}>Month {m}</button>)}
      </div>
      <div className="flex flex-col gap-2">
        {Array.from({ length: 12 }, (_, i) => (month - 1) * 12 + i + 1).map((n) => (
          <div key={n} className="flex flex-wrap items-center gap-3 rounded-[20px] border border-line bg-panel px-4 py-3">
            <span className="w-24 font-brand text-[15px] font-semibold text-paper">Lesson {n}</span>
            <Btn n={n} kind="class" label="Class deck" />
            <Btn n={n} kind="workbook" label="Workbook deck" />
          </div>
        ))}
      </div>
      {msg && <p className="text-sm font-extrabold text-paper">{msg}</p>}
      {viewer && <DeckViewer deck={viewer} onClose={() => setViewer(null)} />}
    </div>
  )
}

/* ---------- Main (29 Dec 2026, Commands 1 and 2): group boxes, then one group's page with tabs ---------- */
// 30 Dec 2026: "Groups & Homework" and "Foundation" are one Groups page now;
// a group's homework is its Homework tab. A group with no Foundation course
// gets only Homework and Setup (to start the course).
// 30 Dec 2026 (Jasur: "organize"): seven tabs became four groups, each
// with a lighter second row of tabs when it holds more than one page.
const GROUP_SETS = [
  { key: 'today', label: 'Today', pages: [['lesson', 'This lesson'], ['decks', 'Decks']] },
  { key: 'progress', label: 'Progress', pages: [['map', 'Course map'], ['points', 'Points'], ['students', 'Students']] },
  { key: 'homework', label: 'Homework', pages: [['homework', 'Homework']] },
  { key: 'setup', label: 'Setup', pages: [['setup', 'Course dates']] },
]
const GROUP_TABS = GROUP_SETS.flatMap((s) => s.pages)
const PLAIN_TABS = [['homework', 'Homework'], ['setup', 'Start the Foundation course']]
const readUrl = () => { const p = new URLSearchParams(window.location.search); return { group: p.get('fgroup') || '', tab: p.get('ftab') || '' } }
const writeUrl = (group, tab) => {
  const p = new URLSearchParams(window.location.search)
  if (group) p.set('fgroup', group); else p.delete('fgroup')
  if (tab) p.set('ftab', tab); else p.delete('ftab')
  const qs = p.toString()
  window.history.replaceState(window.history.state, '', `${window.location.pathname}${qs ? `?${qs}` : ''}${window.location.hash}`)
}

function GroupHeader({ g, colour, onBack, onTeach, isCourse = true }) {
  return (
    <div className="registan-band relative overflow-hidden rounded-[28px] px-5 pb-4 pt-4 text-white sm:px-7">
      <button type="button" onClick={onBack} className="text-[13px] font-extrabold text-white/90 hover:text-white">‹ All groups</button>
      <div className="mt-2 flex flex-wrap items-center gap-4">
        <span className="font-brand text-[52px] font-semibold leading-none">{g.name}</span>
        <div className="min-w-0 flex-1">
          <h2 className="font-brand text-[20px] font-semibold text-white">{/^\d+$/.test(g.name) ? `Group ${g.name}` : g.name}{isCourse ? ' · Foundation course' : ''}</h2>
          <p className="text-[13px] font-semibold text-white/85">{isCourse ? slotText(g.slots) : 'Homework group, no Foundation course yet'}{g.started ? ` · Lesson ${g.lesson_now} of 36` : ' · not started'}{g.course_end ? ` · course ends ${fmtEnd(g.course_end)}` : ''}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {g.started && <span className={`rounded-xl px-3 py-1.5 text-[13px] font-extrabold ${g.behind > 0 ? 'bg-white text-coral' : 'bg-white text-reading'}`}>{g.behind > 0 ? `${g.behind} behind` : 'All on time'}</span>}
          {g.started && <button type="button" onClick={onTeach} className="focus-ring h-11 rounded-[14px] bg-saffron px-5 text-sm font-extrabold text-onsaffron">Teach lesson {g.lesson_now} today</button>}
        </div>
      </div>
      <span className={`absolute inset-x-0 bottom-0 h-1.5 ${colour.bar}`} aria-hidden="true" />
    </div>
  )
}

export default function FoundationResults({ teacherId = null }) {
  const [groups, setGroups] = useState([])
  const [sched, setSched] = useState(null)
  const [over, setOver] = useState(null)
  const [err, setErr] = useState('')
  const start = readUrl()
  const [group, setGroup] = useState(start.group)
  const [tab, setTab] = useState(start.tab || (start.group ? 'lesson' : ''))
  const [allView, setAllView] = useState(start.tab === 'all')
  const [setupPick, setSetupPick] = useState(false)
  const [showTest, setShowTest] = useState(() => localStorage.getItem('fcourse:showTestGroups') === '1')
  const [acceptView, setAcceptView] = useState(false)
  // "Manage groups": the old group list (new group, rename, delete).
  const [manageView, setManageView] = useState(false)
  const loadSched = useCallback(() => supabase.from('foundation_group_schedule').select('group_id,started_at,course_start,course_end').then(({ data }) => data || []), [])
  const loadOver = useCallback(() => groupsOverview().then((r) => { setOver(r); setErr('') }, (e) => { setOver([]); setErr(e.message) }), [])
  useEffect(() => {
    Promise.all([supabase.from('groups').select('id,name').order('created_at').then(({ data }) => data || []), loadSched()]).then(([g, s]) => { setGroups(g); setSched(s) })
    loadOver()
  }, [loadSched, loadOver])
  useEffect(() => { writeUrl(group, allView ? 'all' : group ? tab : '') }, [group, tab, allView])
  const groupName = useCallback((id) => groups.find((g) => g.id === id)?.name || '?', [groups])
  const colourIndex = useCallback((id) => groups.findIndex((g) => g.id === id), [groups])
  const goTab = (k) => { if (tab === 'setup' && k !== 'setup') { loadSched().then(setSched); loadOver() } setTab(k) }
  const openGroup = (id, t = 'lesson') => { setAllView(false); setSetupPick(false); setGroup(id); setTab(t) }
  const back = () => { setGroup(''); setTab(''); setAllView(false); setSetupPick(false); loadOver(); loadSched().then(setSched) }
  const teachDeck = (g) => { if (window.confirm(`Open the lesson ${g.lesson_now} deck for group ${g.name} now?`)) openGroup(g.group_id, 'decks') }
  const toggleTest = (v) => { setShowTest(v); localStorage.setItem('fcourse:showTestGroups', v ? '1' : '0') }

  if (!sched || !over) return <p className="text-sm font-semibold text-mist">Loading…</p>

  // All students of all running groups (the old first tab)
  if (allView) {
    return (
      <div className="flex flex-col gap-4 pb-16">
        <button type="button" onClick={back} className="self-start text-[13px] font-extrabold text-brass">‹ All groups</button>
        <AllStudents sched={sched} groupName={groupName} goSetup={() => setSetupPick(true)} />
      </div>
    )
  }

  // "Set up a new course": pick a group that has no course yet, then its Setup tab
  if (setupPick) {
    const have = new Set(sched.map((s) => s.group_id))
    const free = groups.filter((g) => !have.has(g.id))
    return (
      <div className="flex flex-col gap-4 pb-16">
        <button type="button" onClick={back} className="self-start text-[13px] font-extrabold text-brass">‹ All groups</button>
        <section className="rounded-[20px] border border-line bg-panel p-5">
          <h3 className="font-brand text-[18px] font-semibold">Set up a new course</h3>
          <p className="mt-1 text-sm font-semibold text-mist">Choose the group. Then save its class days, the start date and the first lesson, and press Start when the group begins.</p>
          {free.length === 0 ? <p className="mt-3 text-sm font-semibold">Every group already has a Foundation course. Open a group box to change its days.</p> : (
            <div className="mt-3 flex flex-wrap gap-2">
              {free.map((g) => <button key={g.id} type="button" onClick={() => openGroup(g.id, 'setup')} className="h-11 rounded-[14px] border border-line px-4 text-sm font-extrabold hover:bg-panel-2">{/^\d+$/.test(g.name) ? `Group ${g.name}` : g.name}</button>)}
            </div>
          )}
        </section>
      </div>
    )
  }

  // migration_189: the teacher's list of extra accepted answers for the Writing challenge
  if (acceptView) return <AcceptAnswers onBack={() => setAcceptView(false)} />

  if (manageView) {
    return (
      <div className="flex flex-col gap-4 pb-16">
        <button type="button" onClick={() => { setManageView(false); back() }} className="self-start text-[13px] font-extrabold text-brass">‹ All groups</button>
        <GroupWorkspace teacherId={teacherId} />
      </div>
    )
  }

  // Landing: the group boxes
  if (!group) {
    return (
      <div className="pb-16">
        {err && <p className="mb-3 text-sm font-semibold text-coral">{err}</p>}
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-[20px] border border-line bg-panel px-4 py-3">
          <p className="text-sm font-semibold text-mist"><b className="text-paper">Writing challenge too strict?</b> See the answers students type most often and accept the ones that are fine.</p>
          <button type="button" onClick={() => setAcceptView(true)} className="focus-ring h-11 rounded-[14px] bg-saffron px-4 text-sm font-extrabold text-onsaffron">Accept answers</button>
        </div>
        <FoundationGroups rows={over} colourIndex={colourIndex} showTest={showTest} onShowTest={toggleTest} onOpen={(id) => openGroup(id)} onTeach={teachDeck} onNewCourse={() => setSetupPick(true)} onAllStudents={() => setAllView(true)} />
        {(() => {
          const onCourse = new Set([...over.map((x) => x.group_id), ...sched.map((s) => s.group_id)])
          const others = groups.filter((x) => !onCourse.has(x.id))
          return (
            <section className="mt-5 rounded-[20px] border border-line bg-panel p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-[16px] font-bold">Other groups</h3>
                  <p className="text-[13px] text-mist">Groups without a Foundation course. Open one to post homework.</p>
                </div>
                <button type="button" onClick={() => setManageView(true)} className="focus-ring h-10 rounded-[14px] border border-line px-4 text-sm font-bold hover:bg-panel-2">New group, rename or delete</button>
              </div>
              {others.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {others.map((x) => {
                    const c = groupColour(colourIndex(x.id))
                    return (
                      <button key={x.id} type="button" onClick={() => openGroup(x.id, 'homework')} className="focus-ring flex h-11 items-center gap-2.5 rounded-[14px] bg-panel-2 pl-1.5 pr-4 text-sm font-bold hover:brightness-110">
                        <span className={`flex h-8 min-w-8 items-center justify-center rounded-[10px] px-1.5 text-[13px] font-extrabold ${c.tint} ${c.text}`}>{/^\d+$/.test(x.name) ? x.name : x.name.slice(0, 1)}</span>
                        {/^\d+$/.test(x.name) ? `Group ${x.name}` : x.name}
                      </button>
                    )
                  })}
                </div>
              )}
            </section>
          )
        })()}
      </div>
    )
  }

  // One group's page
  const g = over.find((x) => x.group_id === group) || { group_id: group, name: groupName(group), started: false, slots: [], behind: 0, lesson_now: null, course_end: null }
  const started = !!g.started
  const ownSched = sched.filter((s) => s.group_id === group)
  const isCourse = started || ownSched.length > 0 || over.some((x) => x.group_id === group)
  const tabs = isCourse ? GROUP_TABS : PLAIN_TABS
  const shownTab = tabs.some(([k]) => k === tab) ? tab : tabs[0][0]
  return (
    <div className="flex flex-col gap-4 pb-16">
      <GroupHeader g={g} isCourse={isCourse} colour={groupColour(colourIndex(group))} onBack={back} onTeach={() => teachDeck(g)} />
      {isCourse ? (() => {
        const set = GROUP_SETS.find((s) => s.pages.some(([k]) => k === shownTab)) || GROUP_SETS[0]
        return (
          <div className="flex flex-col gap-3">
            <div className="flex w-fit max-w-full gap-1 overflow-x-auto rounded-[16px] border border-line bg-panel p-1" role="tablist">
              {GROUP_SETS.map((s) => (
                <button key={s.key} type="button" role="tab" aria-selected={set.key === s.key} onClick={() => goTab(s.pages[0][0])}
                  className={`focus-ring h-10 shrink-0 rounded-[12px] px-4 text-sm font-extrabold transition ${set.key === s.key ? 'bg-brass text-onbrass' : 'text-paper-dim hover:text-paper'}`}>{s.label}</button>
              ))}
            </div>
            {set.pages.length > 1 && (
              <div className="flex gap-5 overflow-x-auto border-b border-line px-1">
                {set.pages.map(([k, l]) => (
                  <button key={k} type="button" onClick={() => goTab(k)} aria-pressed={shownTab === k}
                    className={`focus-ring -mb-px shrink-0 border-b-[3px] pb-2 pt-1 text-[14px] font-bold transition ${shownTab === k ? 'border-brass text-brass' : 'border-transparent text-mist hover:text-paper'}`}>{l}</button>
                ))}
              </div>
            )}
          </div>
        )
      })() : (
        <div className="flex flex-wrap gap-2" role="tablist">
          {tabs.map(([k, t]) => <button key={k} type="button" role="tab" aria-selected={shownTab === k} onClick={() => goTab(k)} className={`h-10 rounded-[14px] px-4 text-sm font-extrabold ${shownTab === k ? 'bg-brass text-onbrass' : 'border border-line bg-panel'}`}>{t}</button>)}
        </div>
      )}
      {shownTab === 'homework' && <GroupWorkspace key={group} teacherId={teacherId} pinnedGroupId={group} onlyTabs={isCourse ? ['grades', 'homework'] : null} />}
      {shownTab === 'lesson' && <Day key={group} group={group} started={started} lessonNow={g.lesson_now} goSetup={() => goTab('setup')} />}
      {shownTab === 'map' && <Course key={group} group={group} started={started} groupLabel={g.name} goSetup={() => goTab('setup')} />}
      {shownTab === 'points' && <Points key={group} group={group} started={started} goSetup={() => goTab('setup')} />}
      {shownTab === 'decks' && <Decks sched={ownSched} groupName={groupName} />}
      {shownTab === 'students' && <AllStudents key={group} one={group} sched={sched} groupName={groupName} goSetup={() => goTab('setup')} />}
      {shownTab === 'setup' && <Setup key={group} group={group} />}
    </div>
  )
}
