import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { supabase } from '../../lib/supabaseClient'
import { groupColour, groupDisplayName } from '../../lib/groupLook'
import CourseResultsBoard from '../../components/course/CourseResultsBoard'
import CourseProgressBoard from '../../components/course/CourseProgressBoard'
import IntensiveTeacherMap from '../../components/course/IntensiveTeacherMap'
import CourseHomework from '../../components/course/CourseHomework'
import ExtrasAdmin from '../../components/course/ExtrasAdmin'
import { FlagsTab, PointsTab, StarsTab } from '../../components/course/GameAdmin'
import { niceDate, ymd } from '../../lib/pcourse'

/*
 * PRACTICE COURSE — teacher side (2026-12-18).
 *   Students  : tick students (one, many, a whole group) and enrol them; add new group members; remove.
 *   Progress  : components/course/CourseProgressBoard.jsx: each student as a track of the 20 lessons; unlock a lesson or mark a part done by hand.
 *   Results   : the day's board (components/course/CourseResultsBoard.jsx): one row per student, R/L/W/S bands, summary, what needs your band.
 *   Extras    : extra tasks for chosen students, outside the 20 lessons (migration_149).
 *   Homework  : who did the normal homework and the extras, in one table.
 *   Points    : the ranking, points by hand, leaderboard settings and point values (migration_149).
 *   Flags     : hints about cheating, to clear or confirm. Stars : who earned stars, and the teacher's letters.
 *   Lessons   : the names of the 20 lessons. Their content is part of the site (table pcourse_content).
 *   Calendar  : days off. Sundays are always off. On a day off no new lesson opens and nobody loses anything.
 */

// 30 Dec 2026 (Jasur: "too many things here"): eleven tabs became five
// groups. Each group shows its pages as a second, lighter row of tabs.
const GROUPS = [
  { key: 'class', label: 'Progress', pages: [['progress', 'Progress'], ['results', 'Results'], ['map', 'Course map']] },
  { key: 'homework', label: 'Homework', pages: [['homework', 'Homework'], ['extras', 'Extra tasks']] },
  { key: 'rewards', label: 'Points and stars', pages: [['points', 'Points'], ['stars', 'Stars']] },
  { key: 'flags', label: 'Cheating checks', pages: [['flags', 'Cheating checks']] },
  { key: 'setup', label: 'Setup', pages: [['students', 'Students'], ['lessons', 'Lessons'], ['calendar', 'Days off']] },
]

const card = 'rounded-[20px] border border-line bg-panel'
const btn = 'focus-ring h-10 shrink-0 rounded-[12px] px-4 text-sm font-extrabold transition disabled:opacity-50'
const btnMain = `${btn} bg-brass text-onbrass hover:brightness-105`
const btnSoft = `${btn} bg-panel-2 text-paper ring-1 ring-inset ring-line hover:brightness-95`

export default function PracticeCourseAdmin() {
  const [tab, setTab] = useState('progress')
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

  const group = GROUPS.find((g) => g.pages.some(([k]) => k === tab)) || GROUPS[0]

  if (course === null) return <p className="text-sm font-semibold text-mist">Loading…</p>
  if (course === false) return <p className="rounded-[14px] bg-urgent-tint px-4 py-3 text-sm font-bold text-coral">{error}</p>

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-3">
        <div className="flex w-fit max-w-full gap-1 overflow-x-auto rounded-[16px] border border-line bg-panel p-1">
          {GROUPS.map((g) => (
            <button
              key={g.key}
              type="button"
              onClick={() => setTab(g.pages[0][0])}
              aria-pressed={group.key === g.key}
              className={`focus-ring h-10 shrink-0 rounded-[12px] px-4 text-sm font-extrabold transition ${group.key === g.key ? 'bg-brass text-onbrass' : 'text-paper-dim hover:text-paper'}`}
            >
              {g.label}
            </button>
          ))}
        </div>
        {group.pages.length > 1 && (
          <div className="flex gap-5 overflow-x-auto border-b border-line px-1">
            {group.pages.map(([k, l]) => (
              <button
                key={k}
                type="button"
                onClick={() => setTab(k)}
                aria-pressed={tab === k}
                className={`focus-ring -mb-px shrink-0 border-b-[3px] pb-2 pt-1 text-[14px] font-bold transition ${tab === k ? 'border-brass text-brass' : 'border-transparent text-mist hover:text-paper'}`}
              >
                {l}
              </button>
            ))}
          </div>
        )}
      </div>
      {tab === 'students' && <StudentsTab course={course} />}
      {tab === 'map' && <IntensiveTeacherMap />}
      {tab === 'progress' && <CourseProgressBoard course={course} steps={steps} />}
      {tab === 'results' && <CourseResultsBoard course={course} steps={steps} />}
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

/* ====================== LESSONS (names) ====================== */

function LessonsTab({ steps, reload }) {
  const [error, setError] = useState('')
  const rename = async (s, title) => {
    const t = title.trim()
    if (!t || t === s.title) return
    const { error: e } = await supabase.from('pcourse_steps').update({ title: t }).eq('id', s.id)
    setError(e ? `Lesson ${s.position} could not be renamed: ${e.message}` : '')
    reload()
  }

  return (
    <section className={`${card} p-4 sm:p-5`}>
      <h2 className="text-[18px] font-extrabold text-paper">The 20 lessons</h2>
      <p className="mt-1 text-sm font-semibold text-paper-dim">
        The lessons are part of the site, so there is nothing to upload. You can change a lesson&rsquo;s name here. Students can open a lesson only on the day it unlocks for them.
      </p>
      {error && <p className="mt-3 rounded-[12px] bg-urgent-tint px-3 py-2 text-sm font-bold text-coral">{error}</p>}
      <ul className="mt-4 divide-y divide-line overflow-hidden rounded-[16px] border border-line">
        {steps.map((s) => (
          <li key={s.id} className="flex items-center gap-3 px-3 py-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-panel-2 text-sm font-extrabold text-paper ring-1 ring-inset ring-line">{s.position}</span>
            <input
              defaultValue={s.title}
              onBlur={(e) => rename(s, e.target.value)}
              aria-label={`Name of lesson ${s.position}`}
              className="focus-ring h-9 min-w-0 flex-1 rounded-[12px] border border-line bg-panel-2 px-3 text-sm font-extrabold text-paper"
            />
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
