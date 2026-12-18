import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { supabase } from '../../lib/supabaseClient'
import { groupColour, groupDisplayName } from '../../lib/groupLook'
import CourseResult from '../../components/course/CourseResult'
import CourseHomework from '../../components/course/CourseHomework'
import ExtrasAdmin from '../../components/course/ExtrasAdmin'
import { FlagsTab, PointsTab, StarsTab } from '../../components/course/GameAdmin'
import { downloadCsv, readAll } from '../../lib/pcourseGame'
import { PART_LABEL, RESULT_COLS, RESULT_LABEL, RESULT_ORDER, byPart, expectedStep, niceDate, resultText, splitLessonFile, tashkentDay, uploadLesson, ymd } from '../../lib/pcourse'

/*
 * PRACTICE COURSE — teacher side (2026-12-18).
 *   Students  : tick students (one, many, a whole group) and enrol them; add new group members; remove.
 *   Progress  : every enrolled student against the 20 lessons; unlock a lesson by hand; mark a part done by hand.
 *   Results   : every handed-in part by day, with scores, essays, recordings, AI feedback and the teacher's band.
 *   Extras    : extra tasks for chosen students, outside the 20 lessons (migration_149).
 *   Homework  : who did the normal homework and the extras, in one table.
 *   Points    : the ranking, points by hand, leaderboard settings and point values (migration_149).
 *   Flags     : hints about cheating, to clear or confirm. Stars : who earned stars, and the teacher's letters.
 *   Lessons   : name the 20 lessons and upload each lesson file (the original file is never changed).
 *   Calendar  : days off. Sundays are always off. On a day off no new lesson opens and nobody loses anything.
 */

const TABS = [
  ['students', 'Students'],
  ['progress', 'Progress'],
  ['results', 'Results'],
  ['extras', 'Extras'],
  ['homework', 'Homework'],
  ['points', 'Points'],
  ['flags', 'Flags'],
  ['stars', 'Stars'],
  ['lessons', 'Lessons'],
  ['calendar', 'Calendar'],
]

const card = 'rounded-[20px] border border-line bg-panel'
const btn = 'focus-ring h-10 shrink-0 rounded-[12px] px-4 text-sm font-extrabold transition disabled:opacity-50'
const btnMain = `${btn} bg-brass text-onbrass hover:brightness-105`
const btnSoft = `${btn} bg-panel-2 text-paper ring-1 ring-inset ring-line hover:brightness-95`

export default function PracticeCourseAdmin() {
  const [tab, setTab] = useState('students')
  const [course, setCourse] = useState(null)
  const [steps, setSteps] = useState([])
  const [error, setError] = useState('')

  const loadCourse = useCallback(async () => {
    const [c, s] = await Promise.all([
      supabase.from('pcourse_courses').select('id, title, is_active, starts_on, catch_up').order('created_at').limit(1).maybeSingle(),
      supabase.from('pcourse_steps').select('id, position, title, has_file, audio_count, speaking_count, required_parts').order('position'),
    ])
    if (c.error || s.error) {
      setError('The course tables are not installed yet. Run migration_148_practice_course.sql in the Supabase SQL editor first.')
      setCourse(false)
      return
    }
    setCourse(c.data)
    setSteps(s.data || [])
  }, [])
  useEffect(() => {
    loadCourse()
  }, [loadCourse])

  if (course === null) return <p className="text-sm font-semibold text-mist">Loading…</p>
  if (course === false) return <p className="rounded-[14px] bg-urgent-tint px-4 py-3 text-sm font-bold text-coral">{error}</p>

  return (
    <div className="flex flex-col gap-5">
      <div className="flex w-fit max-w-full gap-1 overflow-x-auto rounded-[16px] border border-line bg-panel p-1">
        {TABS.map(([k, l]) => (
          <button
            key={k}
            type="button"
            onClick={() => setTab(k)}
            aria-pressed={tab === k}
            className={`focus-ring h-10 shrink-0 rounded-[12px] px-4 text-sm font-extrabold transition ${tab === k ? 'bg-brass text-onbrass' : 'text-paper-dim hover:text-paper'}`}
          >
            {l}
          </button>
        ))}
      </div>
      {tab === 'students' && <StudentsTab course={course} />}
      {tab === 'progress' && <ProgressTab course={course} steps={steps} />}
      {tab === 'results' && <ResultsTab steps={steps} />}
      {tab === 'extras' && <ExtrasAdmin course={course} />}
      {tab === 'homework' && <CourseHomework course={course} />}
      {tab === 'points' && <PointsTab course={course} />}
      {tab === 'flags' && <FlagsTab course={course} steps={steps} />}
      {tab === 'stars' && <StarsTab course={course} steps={steps} />}
      {tab === 'lessons' && <LessonsTab steps={steps} reload={loadCourse} />}
      {tab === 'calendar' && <CalendarTab course={course} reload={loadCourse} />}
    </div>
  )
}

/* ====================== STUDENTS (enrol) ====================== */

function StudentsTab({ course }) {
  const [students, setStudents] = useState(null)
  const [groups, setGroups] = useState([])
  const [members, setMembers] = useState([])
  const [enrolled, setEnrolled] = useState(new Set())
  const [q, setQ] = useState('')
  const [groupId, setGroupId] = useState('')
  const [picked, setPicked] = useState(new Set())
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState('')
  const [confirmRemove, setConfirmRemove] = useState(false)

  const load = useCallback(async () => {
    const [p, g, m, e] = await Promise.all([
      supabase.from('profiles').select('id, full_name, username').eq('role', 'student').eq('status', 'approved').order('full_name'),
      supabase.from('groups').select('id, name, created_at').order('created_at'),
      supabase.from('group_members').select('group_id, student_id'),
      supabase.from('pcourse_enrolments').select('student_id').eq('course_id', course.id),
    ])
    setStudents(p.data || [])
    setGroups(g.data || [])
    setMembers(m.data || [])
    setEnrolled(new Set((e.data || []).map((r) => r.student_id)))
  }, [course.id])
  useEffect(() => {
    load()
  }, [load])

  const groupsOf = useMemo(() => {
    const byStudent = {}
    members.forEach((m) => {
      ;(byStudent[m.student_id] ||= []).push(m.group_id)
    })
    return byStudent
  }, [members])

  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase()
    return (students || []).filter((s) => {
      if (groupId && !(groupsOf[s.id] || []).includes(groupId)) return false
      if (!needle) return true
      return `${s.full_name} ${s.username}`.toLowerCase().includes(needle)
    })
  }, [students, q, groupId, groupsOf])

  const toggle = (id) =>
    setPicked((prev) => {
      const n = new Set(prev)
      if (n.has(id)) n.delete(id)
      else n.add(id)
      return n
    })
  const allShownPicked = shown.length > 0 && shown.every((s) => picked.has(s.id))
  const toggleAllShown = () =>
    setPicked((prev) => {
      const n = new Set(prev)
      if (allShownPicked) shown.forEach((s) => n.delete(s.id))
      else shown.forEach((s) => n.add(s.id))
      return n
    })

  const enrol = async (ids) => {
    const fresh = ids.filter((id) => !enrolled.has(id))
    if (!fresh.length) {
      setNote('Everyone you picked is already in the course.')
      return
    }
    setBusy(true)
    setNote('')
    const rows = fresh.map((id) => ({ course_id: course.id, student_id: id, group_id: groupId || null }))
    const { error } = await supabase.from('pcourse_enrolments').upsert(rows, { onConflict: 'course_id,student_id', ignoreDuplicates: true })
    setBusy(false)
    if (error) {
      setNote(`Could not enrol: ${error.message}`)
      return
    }
    setNote(`${fresh.length} student${fresh.length === 1 ? '' : 's'} enrolled. They see the course now.`)
    setPicked(new Set())
    load()
  }

  const addNewMembers = () => {
    const ids = (members || []).filter((m) => m.group_id === groupId).map((m) => m.student_id)
    enrol(ids)
  }

  const remove = async () => {
    const ids = [...picked].filter((id) => enrolled.has(id))
    if (!ids.length) return
    setBusy(true)
    const { error } = await supabase.from('pcourse_enrolments').delete().eq('course_id', course.id).in('student_id', ids)
    setBusy(false)
    setConfirmRemove(false)
    if (error) {
      setNote(`Could not remove: ${error.message}`)
      return
    }
    setNote(`${ids.length} removed from the course. Their work is kept; if you enrol them again they continue where they stopped.`)
    setPicked(new Set())
    load()
  }

  if (students === null) return <p className="text-sm font-semibold text-mist">Loading students…</p>
  const pickedNew = [...picked].filter((id) => !enrolled.has(id)).length
  const pickedIn = [...picked].filter((id) => enrolled.has(id)).length
  const groupIdx = (id) => groups.findIndex((g) => g.id === id)

  return (
    <section className={`${card} p-4 sm:p-5`}>
      <h2 className="text-[18px] font-extrabold text-paper">Who is in the course</h2>
      <p className="mt-1 text-sm font-semibold text-paper-dim">
        {enrolled.size} enrolled. Students who are not enrolled see nothing: no tab, no card. Tick students, then press Enrol.
      </p>

      <div className="mt-4 flex flex-wrap gap-2">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search by name"
          aria-label="Search students"
          className="focus-ring h-10 min-w-[180px] flex-1 rounded-[14px] border border-line bg-panel-2 px-3 text-sm font-semibold text-paper"
        />
        <select
          value={groupId}
          onChange={(e) => setGroupId(e.target.value)}
          aria-label="Filter by group"
          className="focus-ring h-10 rounded-[14px] border border-line bg-panel-2 px-3 text-sm font-semibold text-paper"
        >
          <option value="">All groups</option>
          {groups.map((g) => (
            <option key={g.id} value={g.id}>
              {groupDisplayName(g.name)}
            </option>
          ))}
        </select>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <label className="flex h-10 items-center gap-2 rounded-[12px] bg-panel-2 px-3 text-sm font-extrabold text-paper ring-1 ring-inset ring-line">
          <input type="checkbox" checked={allShownPicked} onChange={toggleAllShown} className="h-4 w-4" />
          Select all shown ({shown.length})
        </label>
        <button type="button" className={btnMain} disabled={busy || !pickedNew} onClick={() => enrol([...picked])}>
          Enrol selected{pickedNew ? ` (${pickedNew})` : ''}
        </button>
        {groupId && (
          <button type="button" className={btnSoft} disabled={busy} onClick={addNewMembers}>
            Add new group members
          </button>
        )}
        {!confirmRemove ? (
          <button type="button" className={btnSoft} disabled={busy || !pickedIn} onClick={() => setConfirmRemove(true)}>
            Remove selected{pickedIn ? ` (${pickedIn})` : ''}
          </button>
        ) : (
          <>
            <button type="button" className={`${btn} bg-coral text-white`} disabled={busy} onClick={remove}>
              Yes, remove {pickedIn}
            </button>
            <button type="button" className={btnSoft} onClick={() => setConfirmRemove(false)}>
              Keep them
            </button>
          </>
        )}
      </div>
      {note && <p className="mt-3 rounded-[12px] bg-panel-2 px-3 py-2 text-sm font-bold text-paper">{note}</p>}

      <ul className="mt-4 divide-y divide-line overflow-hidden rounded-[16px] border border-line">
        {shown.map((s) => {
          const gs = (groupsOf[s.id] || []).map((gid) => groups.find((g) => g.id === gid)).filter(Boolean)
          return (
            <li key={s.id}>
              <label className="flex cursor-pointer items-center gap-3 px-3 py-2.5 hover:bg-panel-2">
                <input type="checkbox" checked={picked.has(s.id)} onChange={() => toggle(s.id)} className="h-4 w-4 shrink-0" />
                <span className="min-w-0 flex-1 truncate text-sm font-extrabold text-paper">{s.full_name}</span>
                <span className="hidden gap-1 sm:flex">
                  {gs.map((g) => {
                    const c = groupColour(groupIdx(g.id))
                    return (
                      <span key={g.id} className={`rounded-[10px] px-2 py-0.5 text-xs font-extrabold ${c.tint} ${c.text}`}>
                        {groupDisplayName(g.name)}
                      </span>
                    )
                  })}
                </span>
                {enrolled.has(s.id) && <span className="rounded-[10px] bg-brass px-2 py-0.5 text-xs font-extrabold text-onbrass">In the course</span>}
              </label>
            </li>
          )
        })}
        {!shown.length && <li className="px-3 py-6 text-center text-sm font-semibold text-mist">No students match.</li>}
      </ul>
    </section>
  )
}

/* ====================== PROGRESS ====================== */

function ProgressTab({ course, steps }) {
  const [rows, setRows] = useState(null)
  const [people, setPeople] = useState([])
  const [unlocks, setUnlocks] = useState([])
  const [sel, setSel] = useState(null) // { student, step }
  const [note, setNote] = useState('')
  const [results, setResults] = useState([])
  const [openId, setOpenId] = useState(null)
  const [extras, setExtras] = useState({}) // student -> { done, all }

  const load = useCallback(async () => {
    const [e, off] = await Promise.all([
      supabase.from('pcourse_enrolments').select('student_id, enrolled_at, profiles:student_id(full_name)').eq('course_id', course.id),
      supabase.from('pcourse_days_off').select('day'),
    ])
    const daysOff = new Set((off.data || []).map((d) => d.day))
    const ids = (e.data || []).map((r) => r.student_id)
    setPeople(
      (e.data || [])
        .map((r) => ({ id: r.student_id, name: r.profiles?.full_name || 'Student', expected: expectedStep(r.enrolled_at, course.starts_on, daysOff) }))
        .sort((a, b) => a.name.localeCompare(b.name))
    )
    if (!ids.length) {
      setRows([])
      setUnlocks([])
      return
    }
    const [p, u, res] = await Promise.all([
      readAll(() => supabase.from('pcourse_progress').select('student_id, step_id, parts, started_at, finished_at, updated_at').in('student_id', ids).order('student_id').order('step_id')),
      supabase.from('pcourse_unlocks').select('student_id, step_id').in('student_id', ids),
      readAll(() => supabase.from('pcourse_results').select(RESULT_COLS).in('student_id', ids).order('id')),
    ])
    const x = await readAll(() => supabase.from('pcourse_extras').select('student_id, submitted_at').in('student_id', ids).order('id'))
    const count = {}
    ;(x.data || []).forEach((r) => {
      const c = (count[r.student_id] ||= { done: 0, all: 0 })
      c.all += 1
      if (r.submitted_at) c.done += 1
    })
    setExtras(count)
    setResults(res.data || [])
    setRows(p.data || [])
    setUnlocks(u.data || [])
  }, [course.id, course.starts_on])
  useEffect(() => {
    load()
  }, [load])

  const cell = useMemo(() => {
    const m = {}
    ;(rows || []).forEach((r) => {
      m[`${r.student_id}:${r.step_id}`] = r
    })
    return m
  }, [rows])
  const unlocked = useMemo(() => new Set(unlocks.map((u) => `${u.student_id}:${u.step_id}`)), [unlocks])

  const unlock = async (studentId, stepId) => {
    const { error } = await supabase.from('pcourse_unlocks').upsert({ student_id: studentId, step_id: stepId }, { onConflict: 'student_id,step_id' })
    setNote(error ? `Could not unlock: ${error.message}` : 'Unlocked. The student can open it now.')
    load()
  }
  const markPart = async (studentId, stepId, part) => {
    const { error } = await supabase.rpc('pcourse_teacher_mark_part', { p_student: studentId, p_step: stepId, p_part: part })
    setNote(error ? `Could not mark: ${error.message}` : `${PART_LABEL[part] || part} marked as done.`)
    load()
  }

  if (rows === null) return <p className="text-sm font-semibold text-mist">Loading…</p>
  if (!people.length) return <p className={`${card} p-5 text-sm font-semibold text-paper-dim`}>Nobody is enrolled yet. Enrol students in the Students tab.</p>

  const selStep = sel && steps.find((s) => s.id === sel.step)
  const selRow = sel && cell[`${sel.student}:${sel.step}`]
  const selResults = sel ? byPart(results.filter((r) => r.student_id === sel.student && r.step_id === sel.step)) : {}
  const selName = sel && people.find((p) => p.id === sel.student)?.name

  return (
    <section className={`${card} p-4 sm:p-5`}>
      <h2 className="text-[18px] font-extrabold text-paper">Progress</h2>
      <p className="mt-1 text-sm font-semibold text-paper-dim">
        ✓ finished · ● started · empty = not started. Click a box to see scores and essays, unlock the lesson, or mark a part done by hand.
      </p>
      <div className="mt-4 overflow-x-auto rounded-[16px] border border-line">
        <table className="w-full min-w-[720px] border-collapse text-sm">
          <thead>
            <tr className="bg-panel-2 text-left text-xs font-extrabold text-paper-dim">
              <th className="sticky left-0 bg-panel-2 px-3 py-2">Student</th>
              <th className="px-2 py-2">Done</th>
              <th className="px-2 py-2">Behind</th>
              {steps.map((s) => (
                <th key={s.id} className="px-1 py-2 text-center" title={s.title}>
                  {s.position}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {people.map((p) => {
              const done = steps.filter((s) => cell[`${p.id}:${s.id}`]?.finished_at).length
              const behind = Math.max(0, Math.min(p.expected - 1, steps.length) - done)
              return (
                <tr key={p.id} className="border-t border-line">
                  <td className="sticky left-0 max-w-[180px] truncate bg-panel px-3 py-2 font-extrabold text-paper">
                    {p.name}
                    {extras[p.id] && <span className="block text-xs font-bold text-paper-dim">Extras {extras[p.id].done}/{extras[p.id].all}</span>}
                  </td>
                  <td className="px-2 py-2 font-extrabold text-paper-dim">{done}/{steps.length}</td>
                  <td className={`px-2 py-2 font-extrabold ${behind >= 2 ? 'text-coral' : 'text-paper-dim'}`}>{behind || '–'}</td>
                  {steps.map((s) => {
                    const r = cell[`${p.id}:${s.id}`]
                    const k = `${p.id}:${s.id}`
                    const on = sel && sel.student === p.id && sel.step === s.id
                    return (
                      <td key={s.id} className="px-0.5 py-1 text-center">
                        <button
                          type="button"
                          onClick={() => {
                            setSel({ student: p.id, step: s.id })
                            setOpenId(null)
                          }}
                          title={`${p.name} · ${s.title}`}
                          className={`focus-ring h-7 w-7 rounded-[8px] text-xs font-extrabold ${r?.finished_at ? 'bg-brass text-onbrass' : r ? 'bg-saffron text-[#17213a]' : unlocked.has(k) ? 'bg-panel-2 text-paper ring-1 ring-inset ring-brass' : 'bg-panel-2 text-mist ring-1 ring-inset ring-line'} ${on ? 'outline outline-2 outline-offset-1 outline-brass' : ''}`}
                        >
                          {r?.finished_at ? '✓' : r ? '●' : unlocked.has(k) ? '🔓' : ''}
                        </button>
                      </td>
                    )
                  })}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      {sel && selStep && (
        <div className="mt-4 rounded-[16px] bg-panel-2 p-4">
          <p className="text-sm font-extrabold text-paper">
            {selName} · {selStep.title}
          </p>
          <ul className="mt-2 flex flex-wrap gap-1.5">
            {(selStep.required_parts || []).map((part) => {
              const ok = (selRow?.parts || []).includes(part)
              return (
                <li key={part} className="flex items-center gap-1">
                  <span className={`rounded-[10px] px-2 py-1 text-xs font-extrabold ${ok ? 'bg-brass text-onbrass' : 'bg-panel text-paper-dim ring-1 ring-inset ring-line'}`}>
                    {ok ? '✓ ' : ''}
                    {PART_LABEL[part] || part}
                  </span>
                  {!ok && (
                    <button type="button" className="focus-ring rounded-[8px] px-1.5 py-1 text-xs font-extrabold text-brass underline" onClick={() => markPart(sel.student, sel.step, part)}>
                      mark done
                    </button>
                  )}
                </li>
              )
            })}
          </ul>
          {Object.keys(selResults).length > 0 && (
            <div className="mt-3 flex flex-col gap-3">
              <div className="flex flex-wrap gap-1.5">
                {RESULT_ORDER.filter((p) => selResults[p]).map((p) => (
                  <button key={p} type="button" aria-pressed={openId === selResults[p].id} onClick={() => setOpenId(openId === selResults[p].id ? null : selResults[p].id)} className={`focus-ring h-9 rounded-[12px] px-3 text-xs font-extrabold ${openId === selResults[p].id ? 'bg-brass text-onbrass' : 'bg-panel text-paper ring-1 ring-inset ring-line'}`}>
                    {RESULT_LABEL[p]}: {resultText(selResults[p])}
                  </button>
                ))}
              </div>
              {openId && <CourseResult key={openId} id={openId} step={asStep(selStep)} teacher onChanged={load} />}
            </div>
          )}
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" className={btnSoft} onClick={() => unlock(sel.student, sel.step)}>
              Unlock this lesson for {selName?.split(' ')[0]}
            </button>
            <button type="button" className={btnSoft} onClick={() => setSel(null)}>
              Close
            </button>
          </div>
        </div>
      )}
      {note && <p className="mt-3 rounded-[12px] bg-panel-2 px-3 py-2 text-sm font-bold text-paper">{note}</p>}
    </section>
  )
}

// A course row in the form the shared student components use.
const asStep = (s) => ({ step_id: s.id, step_no: s.position, title: s.title, speaking_count: s.speaking_count })

/* ====================== RESULTS (by day) ====================== */

function ResultsTab({ steps }) {
  const [day, setDay] = useState(() => tashkentDay(new Date()))
  const [rows, setRows] = useState(null)
  const [q, setQ] = useState('')
  const [part, setPart] = useState('')
  const [openId, setOpenId] = useState(null)

  const load = useCallback(async () => {
    const from = new Date(`${day}T00:00:00+05:00`)
    const { data, error } = await supabase
      .from('pcourse_results')
      .select(`${RESULT_COLS}, ai:results->ai->>status, profiles:student_id(full_name)`)
      .gte('submitted_at', from.toISOString())
      .lt('submitted_at', new Date(from.getTime() + 864e5).toISOString())
      .order('submitted_at', { ascending: false })
      .limit(1000)
    setRows(error ? [] : data || [])
  }, [day])
  useEffect(() => {
    load()
  }, [load])

  const stepOf = useMemo(() => Object.fromEntries(steps.map((s) => [s.id, s])), [steps])
  const shown = (rows || []).filter((r) => (!part || r.part.startsWith(part)) && (r.profiles?.full_name || '').toLowerCase().includes(q.trim().toLowerCase()))
  const statusOf = (r) => (!/^(writing|speaking)/.test(r.part) || r.ai === 'done' ? 'Checked' : r.ai === 'error' ? 'AI check failed' : 'Being checked')

  const csv = () => {
    const lines = [['Student', 'Lesson', 'Part', 'Try', 'Score', 'Band', 'Status', 'Time'], ...shown.map((r) => [r.profiles?.full_name, stepOf[r.step_id]?.title, RESULT_LABEL[r.part], r.attempt_no, r.score != null ? `${r.score} of ${r.max_score}` : '', r.band, statusOf(r), new Date(r.submitted_at).toLocaleString('en-GB', { timeZone: 'Asia/Tashkent' })])]
    downloadCsv(`course-results-${day}.csv`, lines)
  }

  return (
    <section className={`${card} p-4 sm:p-5`}>
      <h2 className="text-[18px] font-extrabold text-paper">Results by day</h2>
      <p className="mt-1 text-sm font-semibold text-paper-dim">Everything handed in on {niceDate(day)}. Press a row to see the answers, the essay or the recordings, and to give your own band.</p>
      <div className="mt-4 flex flex-wrap gap-2">
        <input type="date" value={day} onChange={(e) => e.target.value && setDay(e.target.value)} aria-label="Day" className="focus-ring h-10 rounded-[14px] border border-line bg-panel-2 px-3 text-sm font-semibold text-paper" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name" aria-label="Search students" className="focus-ring h-10 min-w-[160px] flex-1 rounded-[14px] border border-line bg-panel-2 px-3 text-sm font-semibold text-paper" />
        <select value={part} onChange={(e) => setPart(e.target.value)} aria-label="Part" className="focus-ring h-10 rounded-[14px] border border-line bg-panel-2 px-3 text-sm font-semibold text-paper">
          <option value="">All parts</option>
          {['reading', 'listening', 'writing', 'speaking'].map((p) => (
            <option key={p} value={p}>{PART_LABEL[p]}</option>
          ))}
        </select>
        <button type="button" className={btnSoft} onClick={csv} disabled={!shown.length}>Download for Excel</button>
      </div>
      {rows === null && <p className="mt-4 text-sm font-semibold text-mist">Loading…</p>}
      {rows !== null && !shown.length && <p className="mt-4 text-sm font-semibold text-paper-dim">Nothing was handed in on this day.</p>}
      <ul className="mt-4 flex flex-col gap-1.5">
        {shown.map((r) => (
          <li key={r.id} className="rounded-[14px] border border-line">
            <button type="button" aria-expanded={openId === r.id} onClick={() => setOpenId(openId === r.id ? null : r.id)} className="focus-ring flex w-full flex-wrap items-center gap-x-3 gap-y-1 rounded-[14px] px-3 py-2.5 text-left text-sm hover:bg-panel-2">
              <span className="min-w-[150px] flex-1 font-extrabold text-paper">{r.profiles?.full_name || 'Student'}</span>
              <span className="font-bold text-paper-dim">{stepOf[r.step_id]?.title} · {RESULT_LABEL[r.part]}{r.attempt_no > 1 ? ` · try ${r.attempt_no}` : ''}</span>
              <span className="font-extrabold text-paper">{resultText(r)}</span>
              {statusOf(r) !== 'Checked' && <span className={`rounded-[10px] px-2 py-0.5 text-xs font-extrabold ${r.ai === 'error' ? 'bg-urgent-tint text-coral' : 'bg-panel-2 text-paper-dim'}`}>{statusOf(r)}</span>}
            </button>
            {openId === r.id && stepOf[r.step_id] && (
              <div className="border-t border-line p-3">
                <CourseResult id={r.id} step={asStep(stepOf[r.step_id])} teacher onChanged={load} />
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}

/* ====================== LESSONS (names + files) ====================== */

/** Files from a drop, including the files inside a dropped folder. */
async function droppedFiles(dataTransfer) {
  // the entries must be read before the first await: the browser empties the list afterwards
  const entries = [...(dataTransfer.items || [])].filter((i) => i.kind === 'file').map((i) => i.webkitGetAsEntry?.())
  if (!entries.length || entries.some((e) => !e)) return [...dataTransfer.files]
  const out = []
  const walk = async (entry) => {
    if (entry.isFile) return out.push(await new Promise((res, rej) => entry.file(res, rej)))
    const reader = entry.createReader()
    for (;;) {
      const part = await new Promise((res, rej) => reader.readEntries(res, rej))
      if (!part.length) break
      for (const e of part) await walk(e)
    }
  }
  for (const e of entries) await walk(e)
  return out
}

function LessonsTab({ steps, reload }) {
  const [log, setLog] = useState({}) // position -> text
  const [busy, setBusy] = useState(false)
  const [over, setOver] = useState(false) // files are being dragged over the page
  const manyRef = useRef(null)

  const say = (pos, text) => setLog((l) => ({ ...l, [pos]: text }))

  const importFile = async (file, forcedPos) => {
    const split = await splitLessonFile(file)
    const pos = forcedPos || split.lesson
    if (!pos || !steps.find((s) => s.position === pos)) throw new Error(`${file.name}: cannot tell which lesson this is.`)
    if (forcedPos && split.lesson && split.lesson !== forcedPos) {
      throw new Error(`${file.name} is Lesson ${split.lesson}, but you chose slot ${forcedPos}. Nothing was uploaded.`)
    }
    say(pos, `Uploading ${file.name}…`)
    await uploadLesson(steps.find((s) => s.position === pos), split, (what) => say(pos, `Uploading ${what}…`))
    say(pos, `Uploaded: page, ${split.audios.length} recordings, 80 answers and ${split.answers.S.sets.length === 1 ? 'the speaking test' : '2 speaking tests'}.`)
  }

  const uploadMany = async (all) => {
    const files = all
      .filter((f) => /\.html?$/i.test(f.name))
      .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }))
    if (!files.length) {
      setLog((l) => ({ ...l, _err: all.length ? 'These are not lesson files. Drop the 20 .html files, or the folder they are in.' : '' }))
      return
    }
    setBusy(true)
    setLog((l) => ({ ...l, _err: '' }))
    for (const f of files) {
      try {
        await importFile(f, null)
      } catch (err) {
        setLog((l) => ({ ...l, _err: `${l._err ? l._err + ' ' : ''}${err.message}` }))
      }
    }
    setBusy(false)
    reload()
  }
  const onMany = (e) => {
    const files = [...(e.target.files || [])]
    e.target.value = ''
    uploadMany(files)
  }
  // Files can be dropped anywhere on this tab. Without this the browser would
  // open a file that missed the box and leave the page.
  useEffect(() => {
    const hasFiles = (e) => [...(e.dataTransfer?.types || [])].includes('Files')
    const onOver = (e) => {
      if (!hasFiles(e)) return
      e.preventDefault()
      e.dataTransfer.dropEffect = busy ? 'none' : 'copy'
      if (!busy) setOver(true)
    }
    const onLeave = (e) => {
      if (!e.relatedTarget) setOver(false)
    }
    const onDrop = async (e) => {
      if (!hasFiles(e)) return
      e.preventDefault()
      setOver(false)
      if (busy) return
      try {
        await uploadMany(await droppedFiles(e.dataTransfer))
      } catch {
        setLog((l) => ({ ...l, _err: 'The files could not be read. Please drop them again.' }))
      }
    }
    window.addEventListener('dragover', onOver)
    window.addEventListener('dragleave', onLeave)
    window.addEventListener('drop', onDrop)
    return () => {
      window.removeEventListener('dragover', onOver)
      window.removeEventListener('dragleave', onLeave)
      window.removeEventListener('drop', onDrop)
    }
  })
  const onOne = async (e, pos) => {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f) return
    setBusy(true)
    try {
      await importFile(f, pos)
    } catch (err) {
      say(pos, err.message)
    }
    setBusy(false)
    reload()
  }
  const rename = async (s, title) => {
    const t = title.trim()
    if (!t || t === s.title) return
    await supabase.from('pcourse_steps').update({ title: t }).eq('id', s.id)
    reload()
  }

  return (
    <section className={`${card} p-4 sm:p-5`}>
      <h2 className="text-[18px] font-extrabold text-paper">The 20 lessons</h2>
      <p className="mt-1 text-sm font-semibold text-paper-dim">
        Upload each original lesson file as it is. The site keeps the answers, model essays and recordings in private storage, so students cannot find them in the page.
        Students can open a lesson only on the day it unlocks for them.
      </p>
      <div className={`mt-4 flex flex-col items-center gap-2 rounded-[20px] border-2 border-dashed px-4 py-6 text-center ${over ? 'border-brass bg-panel-2' : 'border-line'}`}>
        <p className="text-base font-extrabold text-paper">
          {busy ? 'Uploading. Keep this page open.' : over ? 'Drop the files now' : 'Drag the lesson files or their folder here'}
        </p>
        <input ref={manyRef} type="file" accept=".html,text/html" multiple onChange={onMany} className="hidden" />
        <button type="button" className={btnMain} disabled={busy} onClick={() => manyRef.current?.click()}>
          Upload many lesson files
        </button>
        <span className="text-xs font-bold text-paper-dim">Each file goes to its own number automatically (Lesson 1 to Lesson 20). It can take a minute per file.</span>
      </div>
      {log._err && <p className="mt-3 rounded-[12px] bg-urgent-tint px-3 py-2 text-sm font-bold text-coral">{log._err}</p>}

      <ul className="mt-4 divide-y divide-line overflow-hidden rounded-[16px] border border-line">
        {steps.map((s) => (
          <li key={s.id} className="flex flex-wrap items-center gap-3 px-3 py-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-panel-2 text-sm font-extrabold text-paper ring-1 ring-inset ring-line">{s.position}</span>
            <input
              defaultValue={s.title}
              onBlur={(e) => rename(s, e.target.value)}
              aria-label={`Title of lesson ${s.position}`}
              className="focus-ring h-9 min-w-[140px] flex-1 rounded-[12px] border border-line bg-panel-2 px-3 text-sm font-extrabold text-paper"
            />
            <span className={`rounded-[10px] px-2 py-1 text-xs font-extrabold ${s.has_file ? 'bg-brass text-onbrass' : 'bg-panel-2 text-paper-dim ring-1 ring-inset ring-line'}`}>
              {s.has_file ? `File uploaded · ${s.audio_count} recordings` : 'No file yet'}
            </span>
            <label className={`${btnSoft} inline-flex cursor-pointer items-center ${busy ? 'pointer-events-none opacity-50' : ''}`}>
              {s.has_file ? 'Replace file' : 'Upload file'}
              <input type="file" accept=".html,text/html" className="hidden" onChange={(e) => onOne(e, s.position)} />
            </label>
            {log[s.position] && <p className="w-full text-xs font-bold text-paper-dim">{log[s.position]}</p>}
          </li>
        ))}
      </ul>
    </section>
  )
}

/* ====================== CALENDAR (days off) ====================== */

function CourseDates({ course, reload }) {
  const [start, setStart] = useState(course.starts_on || '')
  const [note, setNote] = useState('')
  const save = async (patch, done) => {
    const { error } = await supabase.from('pcourse_courses').update(patch).eq('id', course.id)
    setNote(error ? `Could not save: ${error.message}` : done)
    reload()
  }
  return (
    <div className="mb-5 flex flex-col gap-3 rounded-[16px] bg-panel-2 p-4">
      <div className="flex flex-wrap items-center gap-2">
        <label className="text-sm font-extrabold text-paper" htmlFor="pcourse-start">First day of the course</label>
        <input id="pcourse-start" type="date" value={start} onChange={(e) => setStart(e.target.value)} className="focus-ring h-10 rounded-[14px] border border-line bg-panel px-3 text-sm font-semibold text-paper" />
        <button type="button" className={btnMain} disabled={start === (course.starts_on || '')} onClick={() => save({ starts_on: start || null }, start ? `Saved. Lesson 1 opens on ${niceDate(start)}.` : 'Saved. Each student starts on the day you enrol them.')}>Save</button>
      </div>
      <p className="text-xs font-bold text-paper-dim">
        {course.starts_on ? `Lesson 1 opens on ${niceDate(course.starts_on)}. To test earlier, unlock Lesson 1 for your test student in Progress.` : 'No date yet: each student starts on the day you enrol them.'}
      </p>
      <label className="flex items-center gap-2 text-sm font-extrabold text-paper">
        <input type="checkbox" checked={course.catch_up !== false} onChange={(e) => save({ catch_up: e.target.checked }, 'Saved.')} className="h-4 w-4" />
        Students who are behind may open the next lesson on the same day
      </label>
      {note && <p className="text-sm font-bold text-paper">{note}</p>}
    </div>
  )
}

function CalendarTab({ course, reload }) {
  const [month, setMonth] = useState(() => {
    const d = new Date()
    return new Date(d.getFullYear(), d.getMonth(), 1)
  })
  const [off, setOff] = useState({}) // 'YYYY-MM-DD' -> reason
  const [reason, setReason] = useState('')
  const [note, setNote] = useState('')

  const load = useCallback(async () => {
    const { data } = await supabase.from('pcourse_days_off').select('day, reason')
    const m = {}
    ;(data || []).forEach((r) => {
      m[r.day] = r.reason || ''
    })
    setOff(m)
  }, [])
  useEffect(() => {
    load()
  }, [load])

  const toggle = async (key) => {
    setNote('')
    if (key in off) {
      const { error } = await supabase.from('pcourse_days_off').delete().eq('day', key)
      if (error) setNote(error.message)
    } else {
      const { error } = await supabase.from('pcourse_days_off').insert({ day: key, reason: reason.trim() || null })
      if (error) setNote(error.message)
    }
    load()
  }

  const y = month.getFullYear()
  const m = month.getMonth()
  const first = new Date(y, m, 1)
  const lead = (first.getDay() + 6) % 7 // Monday first
  const days = new Date(y, m + 1, 0).getDate()
  const cells = [...Array(lead).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)]
  const todayKey = ymd(new Date())

  return (
    <section className={`${card} p-4 sm:p-5`}>
      <CourseDates course={course} reload={reload} />
      <h2 className="text-[18px] font-extrabold text-paper">Days off</h2>
      <p className="mt-1 text-sm font-semibold text-paper-dim">
        Click a day to make it a day off; click again to make it a working day. On a day off no new lesson opens and nobody loses anything. Sundays are always off.
      </p>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button type="button" className={btnSoft} onClick={() => setMonth(new Date(y, m - 1, 1))} aria-label="Previous month">
          ◀
        </button>
        <p className="min-w-[150px] text-center text-[16px] font-extrabold text-paper">{month.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}</p>
        <button type="button" className={btnSoft} onClick={() => setMonth(new Date(y, m + 1, 1))} aria-label="Next month">
          ▶
        </button>
        <input
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="Reason for the next day off (optional)"
          aria-label="Reason"
          className="focus-ring h-10 min-w-[200px] flex-1 rounded-[14px] border border-line bg-panel-2 px-3 text-sm font-semibold text-paper"
        />
      </div>
      <div className="mt-4 grid grid-cols-7 gap-1.5 text-center text-xs font-extrabold text-paper-dim">
        {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
          <div key={d}>{d}</div>
        ))}
      </div>
      <div className="mt-1.5 grid grid-cols-7 gap-1.5">
        {cells.map((d, i) => {
          if (!d) return <div key={`b${i}`} />
          const key = ymd(new Date(y, m, d))
          const sunday = new Date(y, m, d).getDay() === 0
          const marked = key in off
          const isOff = sunday || marked
          return (
            <button
              key={key}
              type="button"
              disabled={sunday}
              onClick={() => toggle(key)}
              title={sunday ? 'Sunday: always a day off' : marked ? off[key] || 'Day off' : 'Working day'}
              className={`focus-ring flex min-h-[54px] flex-col items-center justify-center rounded-[12px] text-sm font-extrabold ${isOff ? 'bg-vocab-tint text-vocab' : 'bg-panel-2 text-paper ring-1 ring-inset ring-line hover:brightness-95'} ${key === todayKey ? 'outline outline-2 outline-offset-1 outline-brass' : ''} ${sunday ? 'cursor-default opacity-80' : ''}`}
            >
              <span>{d}</span>
              {isOff && <span className="text-[10px] font-extrabold uppercase">{sunday ? 'Sunday' : off[key] || 'Day off'}</span>}
            </button>
          )
        })}
      </div>
      {note && <p className="mt-3 rounded-[12px] bg-urgent-tint px-3 py-2 text-sm font-bold text-coral">{note}</p>}
    </section>
  )
}
