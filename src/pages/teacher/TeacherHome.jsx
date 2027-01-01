import PracticeChecksToReview from '../../components/teacher/PracticeChecksToReview'
import CoursesPracticeToday from '../../components/teacher/CoursesPracticeToday'
import { useLatestWork } from '../../components/teacher/latestWork'
import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../../lib/supabaseClient'
import { formatDue, isSameDay } from '../../lib/skills'
import { groupBadge, groupColour, groupDisplayName } from '../../lib/groupLook'
import { fetchAll } from '../../lib/fetchAll'
import { notifyUsers } from '../../lib/notify'
import { firstNameOf } from '../../lib/names'
import ConfirmModal from '../../components/ConfirmModal'

/*
 * TEACHER HOME — "Study room" design (2026-10-06), reworked 2026-10-14
 * after Jasur's "don't you think we can improve teachers dashboard?":
 *
 *   - the numbers agree with the Mock Center: "results to release" only
 *     counts real results (an attempt with 0 correct or handed in within
 *     10 minutes is an abandoned sitting, same rule as the Results tab);
 *   - the top line names the next deadline instead of "No deadlines
 *     today" next to a card showing tomorrow's deadline;
 *   - one card per group (next deadline, who's handed in, a Remind
 *     button, two-week hand-in rate, how many are behind) instead of one
 *     group in a big hero card;
 *   - "Missed 2+ deadlines" is split by group;
 *   - every "Waiting for you" row opens the exact tab it is about.
 *
 * "Handed in" = a submissions row with status 'done'; for deadlines that
 * have passed, a homework_completions row also counts (kept after a reset).
 */

const DAY = 86400000
const WINDOW_DAYS = 14
const INCOMPLETE_MINUTES = 10 // same rule as TeacherMockCenter's isEmptyAttempt

function isRealResult(a) {
  if (Number(a.score) <= 0) return false
  if (a.started_at && a.submitted_at) {
    const mins = (new Date(a.submitted_at) - new Date(a.started_at)) / 60000
    if (mins < INCOMPLETE_MINUTES) return false
  }
  return true
}

function useTeacherOverview(reloadKey) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    const now = Date.now()
    const since = new Date(now - WINDOW_DAYS * DAY).toISOString()
    const weekAgo = new Date(now - 7 * DAY).toISOString()
    const threeHoursAgo = new Date(now - 3 * 3600 * 1000).toISOString()

    const load = async () => {
      try {
        const [groupsRes, membersRes, hwRes, accessRes, mockRes, writingRes, liveRes, wordRes, reviewRes, feedRes] = await Promise.all([
          supabase.from('groups').select('id, name, created_at').order('created_at'),
          // fetchAll (2026-10-06) — same 1000-row cap.
          fetchAll(() =>
            supabase
              .from('group_members')
              .select('group_id, student_id, created_at, profiles!inner(id, full_name, username, avatar_url, status)')
              .eq('profiles.status', 'approved')
              .order('group_id')
              .order('student_id')
          ),
          supabase
            .from('homeworks')
            .select('id, group_id, title, description, homework_type, enable_speaking, due_date, created_at')
            .or(`due_date.gte.${since},created_at.gte.${since}`)
            .order('due_date', { ascending: true }),
          supabase.from('mock_access_requests').select('id, requested_at').eq('status', 'pending').order('requested_at'),
          supabase
            .from('mock_attempts')
            .select('id, score, started_at, submitted_at')
            .not('submitted_at', 'is', null)
            .is('released_at', null)
            .limit(1000),
          supabase
            .from('writing_mock_attempts')
            .select('id', { count: 'exact', head: true })
            .not('submitted_at', 'is', null)
            .is('released_at', null),
          // Same "live" rule as the Mock Center's Live Mocks badge.
          supabase
            .from('full_mock_attempts')
            .select('id', { count: 'exact', head: true })
            .neq('stage', 'done')
            .gte('updated_at', threeHoursAgo),
          supabase.from('wordlist_attempts').select('student_id, created_at').gte('created_at', weekAgo).limit(5000),
          supabase.from('word_review_sessions').select('student_id, created_at').gte('created_at', weekAgo).limit(5000),
          supabase
            .from('submissions')
            .select('id, homework_id, student_id, group_id, submitted_at, ai_status')
            .eq('status', 'done')
            .not('submitted_at', 'is', null)
            .order('submitted_at', { ascending: false })
            .limit(16),
        ])

        const homeworks = hwRes.data || []
        let submissions = []
        let completions = []
        if (homeworks.length) {
          const subsRes = await fetchAll(() =>
            supabase
              .from('submissions')
              .select('id, homework_id, student_id, status, submitted_at')
              .in('homework_id', homeworks.map((h) => h.id))
              .eq('status', 'done')
              .order('id')
          )
          submissions = subsRes.data || []
          // A teacher reset puts the submission back to pending but keeps
          // the homework_completions row. Past deadlines count those too
          // (same rule as the leaderboard and the parent report).
          const compRes = await fetchAll(() =>
            supabase
              .from('homework_completions')
              .select('homework_id, student_id, completed_at')
              .in('homework_id', homeworks.map((h) => h.id))
              .order('id')
          )
          completions = compRes.data || []
        }

        // Titles for feed rows whose homework is older than the window.
        const feed = feedRes.data || []
        const known = new Set(homeworks.map((h) => h.id))
        const missing = [...new Set(feed.map((f) => f.homework_id).filter((id) => !known.has(id)))]
        let extraHomeworks = []
        if (missing.length) {
          const extra = await supabase
            .from('homeworks')
            .select('id, group_id, title, description, homework_type, enable_speaking, due_date, created_at')
            .in('id', missing)
          extraHomeworks = extra.data || []
        }

        if (cancelled) return
        if (groupsRes.error) throw groupsRes.error
        const unreleasedRows = mockRes.data || []
        setData({
          groups: groupsRes.data || [],
          members: membersRes.data || [],
          homeworks,
          extraHomeworks,
          submissions,
          completions,
          feed,
          accessRequests: accessRes.data || [],
          unreleased: unreleasedRows.filter(isRealResult).length + (writingRes.count || 0),
          liveMocks: liveRes.count || 0,
          wordActivity: [...(wordRes.data || []), ...(reviewRes.data || [])],
        })
      } catch (err) {
        if (!cancelled) setError(err?.message || 'Could not load the overview.')
      }
    }

    load()
    return () => {
      cancelled = true
    }
  }, [reloadKey])

  return { data, error }
}

function Card({ className = '', children, ...rest }) {
  return (
    <section className={`rounded-[20px] border border-line bg-panel ${className}`} {...rest}>
      {children}
    </section>
  )
}

function Arrow({ className = 'h-4 w-4' }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 12h14M13 6l6 6-6 6" />
    </svg>
  )
}

function Avatar({ person, size = 'h-8 w-8', className = '' }) {
  const name = person?.full_name || person?.username || '?'
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('')
  return person?.avatar_url ? (
    <img src={person.avatar_url} alt="" className={`${size} shrink-0 rounded-full object-cover ${className}`} />
  ) : (
    <span className={`${size} flex shrink-0 items-center justify-center rounded-full bg-panel-2 text-[11px] font-semibold text-paper-dim ${className}`}>
      {initials}
    </span>
  )
}

function greeting(now) {
  const h = now.getHours()
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'
}

function timeAgo(value, now) {
  const mins = Math.max(0, Math.round((now - new Date(value)) / 60000))
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins} min ago`
  const hours = Math.round(mins / 60)
  if (hours < 24) return `${hours} h ago`
  const days = Math.round(hours / 24)
  return days === 1 ? 'yesterday' : `${days} days ago`
}

function plural(n, one, many = `${one}s`) {
  return `${n} ${n === 1 ? one : many}`
}

function dueLabel(value, now) {
  return formatDue(value, now).replace(/^Today/, 'today').replace(/^Tomorrow/, 'tomorrow')
}

export default function TeacherHome({ profile, pendingCount = 0, onNavigate, onOpenGroup, onOpenMockCenter }) {
  const [reloadKey, setReloadKey] = useState(0)
  const { data, error } = useTeacherOverview(reloadKey)
  const now = useMemo(() => new Date(), [])
  const work = useLatestWork(80)
  const [feedKey, setFeedKey] = useState('')
  const firstName = firstNameOf(profile?.full_name)
  const [confirmDialog, setConfirmDialog] = useState(null)
  const [reminding, setReminding] = useState('')
  const [reminded, setReminded] = useState({}) // homework id → count sent
  const [openBehind, setOpenBehind] = useState(null) // group id

  const model = useMemo(() => {
    if (!data) return null
    const groupIndex = {}
    data.groups.forEach((g, i) => {
      groupIndex[g.id] = i
    })
    const groupById = Object.fromEntries(data.groups.map((g) => [g.id, g]))

    const membersByGroup = {}
    const personById = {}
    for (const m of data.members) {
      if (!m.profiles) continue // only approved students (inner join) — never crash on a missing profile
      ;(membersByGroup[m.group_id] ||= []).push(m)
      personById[m.student_id] = m.profiles
    }

    const doneSet = new Set(data.submissions.map((s) => `${s.homework_id}:${s.student_id}`))
    const completedSet = new Set((data.completions || []).map((c) => `${c.homework_id}:${c.student_id}`))
    const isDone = (hwId, studentId, countCompletions = false) =>
      doneSet.has(`${hwId}:${studentId}`) || (countCompletions && completedSet.has(`${hwId}:${studentId}`))

    // Expected students for a homework: members of its group who had
    // joined before the deadline.
    const expectedFor = (hw) => {
      const due = hw.due_date ? new Date(hw.due_date) : null
      return (membersByGroup[hw.group_id] || []).filter((m) => !due || !m.created_at || new Date(m.created_at) <= due)
    }

    const progress = (hw) => {
      const expected = expectedFor(hw)
      const past = hw.due_date && new Date(hw.due_date) < now
      const done = expected.filter((m) => isDone(hw.id, m.student_id, past))
      const missing = expected.filter((m) => !isDone(hw.id, m.student_id, past))
      return { total: expected.length, done: done.length, missing }
    }

    const hwWithGroup = data.homeworks.filter((h) => groupById[h.group_id])
    const upcoming = hwWithGroup
      .filter((h) => h.due_date && new Date(h.due_date) >= now)
      .sort((a, b) => new Date(a.due_date) - new Date(b.due_date))
    const past = hwWithGroup
      .filter((h) => h.due_date && new Date(h.due_date) < now && now - new Date(h.due_date) <= WINDOW_DAYS * DAY)
      .sort((a, b) => new Date(b.due_date) - new Date(a.due_date))

    const tomorrow = new Date(now.getTime() + DAY)
    const dueToday = upcoming.filter((h) => isSameDay(new Date(h.due_date), now)).length
    const dueTomorrow = upcoming.filter((h) => isSameDay(new Date(h.due_date), tomorrow)).length
    const handedInToday = data.submissions.filter((s) => s.submitted_at && isSameDay(new Date(s.submitted_at), now)).length

    // Students who missed 2+ deadlines in the window, per group.
    const missedByStudent = {}
    for (const h of past) {
      for (const m of progress(h).missing) {
        const key = `${m.group_id}:${m.student_id}`
        missedByStudent[key] ||= { person: personById[m.student_id], groupId: m.group_id, count: 0, titles: [] }
        missedByStudent[key].count += 1
        missedByStudent[key].titles.push(h.title)
      }
    }
    const behind = Object.values(missedByStudent)
      .filter((r) => r.count >= 2 && r.person)
      .sort((a, b) => b.count - a.count || (a.person.full_name || '').localeCompare(b.person.full_name || ''))
    const behindByGroup = {}
    for (const r of behind) (behindByGroup[r.groupId] ||= []).push(r)
    const behindStudents = new Set(behind.map((r) => r.person.id)).size

    // One card per group.
    const groupCards = data.groups.map((g) => {
      const gPast = past.filter((h) => h.group_id === g.id)
      let expected = 0
      let done = 0
      for (const h of gPast) {
        const p = progress(h)
        expected += p.total
        done += p.done
      }
      const next = upcoming.find((h) => h.group_id === g.id) || null
      const lastClosed = gPast[0] || null
      return {
        group: g,
        index: groupIndex[g.id],
        students: (membersByGroup[g.id] || []).length,
        rate: expected ? Math.round((done / expected) * 100) : null,
        next,
        nextProgress: next ? progress(next) : null,
        moreDue: upcoming.filter((h) => h.group_id === g.id).length - (next ? 1 : 0),
        lastClosed,
        lastClosedProgress: lastClosed ? progress(lastClosed) : null,
        behind: (behindByGroup[g.id] || []).length,
      }
    })
    // Groups with a deadline first (soonest first), then the rest.
    groupCards.sort((a, b) => {
      if (a.next && b.next) return new Date(a.next.due_date) - new Date(b.next.due_date)
      if (a.next) return -1
      if (b.next) return 1
      return a.index - b.index
    })

    // Recently closed deadlines with their hand-in rate.
    const closed = past.slice(0, 6).map((h) => ({ hw: h, p: progress(h) }))

    // Feed rows.
    const hwById = Object.fromEntries([...data.homeworks, ...data.extraHomeworks].map((h) => [h.id, h]))
    const feed = data.feed.map((s) => ({
      ...s,
      person: personById[s.student_id],
      hw: hwById[s.homework_id],
      group: groupById[s.group_id] || groupById[hwById[s.homework_id]?.group_id],
    }))

    // Word practice per day, last 7 days (oldest first).
    const days = Array.from({ length: 7 }, (_, i) => {
      const d = new Date(now)
      d.setDate(now.getDate() - (6 - i))
      return d
    })
    const perDay = days.map((d) => ({
      date: d,
      count: data.wordActivity.filter((a) => isSameDay(new Date(a.created_at), d)).length,
    }))
    const practisers = {}
    for (const a of data.wordActivity) practisers[a.student_id] = (practisers[a.student_id] || 0) + 1
    const topPractisers = Object.entries(practisers)
      .map(([id, count]) => ({ person: personById[id], count }))
      .filter((r) => r.person)
      .sort((a, b) => b.count - a.count)
      .slice(0, 3)

    return {
      groupIndex,
      groupById,
      firstNext: upcoming[0] || null,
      dueToday,
      dueTomorrow,
      handedInToday,
      groupCards,
      behind,
      behindByGroup,
      behindStudents,
      closed,
      feed,
      perDay,
      activeLearners: Object.keys(practisers).length,
      topPractisers,
      totalStudents: new Set(data.members.map((m) => m.student_id)).size,
    }
  }, [data, now])

  // Latest hand-ins, one tab per source (30 Dec, Jasur): Homework, each Foundation group, Intensive IELTS, Practice Bank.
  const feedTabs = useMemo(() => {
    const hw = (model?.feed || []).map((s) => ({ ...s, at: s.submitted_at }))
    const found = {}
    work.filter((r) => r.src === 'foundation').forEach((r) => {
      const k = `f:${r.group?.id || 'none'}`
      ;(found[k] ||= { key: k, label: `Foundation ${r.group ? groupDisplayName(r.group.name).replace(/^Group /, '') : ''}`.trim(), rows: [] }).rows.push(r)
    })
    return [
      { key: 'hw', label: 'Homework', rows: hw },
      ...Object.values(found).sort((a, b) => a.label.localeCompare(b.label, undefined, { numeric: true })),
      { key: 'intensive', label: 'Intensive IELTS', rows: work.filter((r) => r.src === 'intensive') },
      { key: 'bank', label: 'Practice Bank', rows: work.filter((r) => r.src === 'bank') },
    ].filter((t) => t.rows.length)
  }, [model, work])

  const remind = (hw, missing) => {
    if (!missing.length) return
    const overdue = hw.due_date && new Date(hw.due_date) < new Date()
    setConfirmDialog({
      title: `Remind ${plural(missing.length, 'student')}?`,
      message:
        `They haven't handed in "${hw.title}" yet:\n` +
        missing
          .slice(0, 12)
          .map((m) => `• ${m.profiles?.full_name || m.profiles?.username || 'Student'}`)
          .join('\n') +
        (missing.length > 12 ? `\n…and ${missing.length - 12} more` : ''),
      confirmLabel: 'Send reminder',
      cancelLabel: 'Cancel',
      tone: 'brass',
      onConfirm: async () => {
        setReminding(hw.id)
        const result = await notifyUsers({
          userIds: missing.map((m) => m.student_id),
          type: 'homework_reminder',
          title: overdue ? 'Homework overdue' : 'Homework reminder',
          body: overdue
            ? `"${hw.title}" was due — please complete it as soon as possible.`
            : `Don't forget "${hw.title}"${hw.due_date ? ` — due ${new Date(hw.due_date).toLocaleString([], { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}` : ''}.`,
          link: `homework:${hw.id}`,
        })
        setReminding('')
        if (!result.ok && result.reason === 'all') {
          setConfirmDialog({
            title: "Reminder wasn't sent",
            message: result.detail || 'Unknown error',
            tone: 'coral',
            confirmLabel: 'OK',
            hideCancel: true,
            onConfirm: () => {},
          })
        } else {
          setReminded((prev) => ({ ...prev, [hw.id]: missing.length }))
        }
      },
    })
  }

  if (error) {
    return (
      <Card className="p-8 text-center">
        <p className="text-lg font-semibold">Couldn’t load the overview</p>
        <p className="mt-1 text-sm text-mist">{error}</p>
        <button
          type="button"
          onClick={() => setReloadKey((k) => k + 1)}
          className="focus-ring mt-4 inline-flex h-11 items-center rounded-xl bg-brass px-5 text-sm font-medium text-onbrass hover:bg-brass-dim"
        >
          Try again
        </button>
      </Card>
    )
  }

  if (!model) {
    return (
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12" aria-busy="true">
        {['lg:col-span-12 h-[96px]', 'lg:col-span-8 h-[420px]', 'lg:col-span-4 h-[420px]', 'lg:col-span-5 h-[280px]', 'lg:col-span-7 h-[280px]'].map((c) => (
          <div key={c} className={`${c} animate-pulse rounded-[20px] border border-line bg-panel`} />
        ))}
      </div>
    )
  }

  const oldestRequest = data.accessRequests[0]
  const waiting = [
    pendingCount > 0 && {
      key: 'approvals',
      count: pendingCount,
      label: pendingCount === 1 ? 'new student to approve' : 'new students to approve',
      hint: 'Approvals',
      action: () => onNavigate('approvals'),
    },
    data.accessRequests.length > 0 && {
      key: 'access',
      count: data.accessRequests.length,
      label: data.accessRequests.length === 1 ? 'mock request' : 'mock requests',
      hint: oldestRequest ? `oldest ${timeAgo(oldestRequest.requested_at, now)}` : '',
      action: () => onOpenMockCenter('access'),
    },
    data.unreleased > 0 && {
      key: 'release',
      count: data.unreleased,
      label: data.unreleased === 1 ? 'mock result to release' : 'mock results to release',
      hint: 'Results',
      action: () => onOpenMockCenter('results'),
    },
    model.behindStudents > 0 && {
      key: 'behind',
      count: model.behindStudents,
      label: model.behindStudents === 1 ? 'student missed 2+ deadlines' : 'students missed 2+ deadlines',
      hint: `last ${WINDOW_DAYS} days`,
      action: () => document.getElementById('teacher-home-behind')?.scrollIntoView({ behavior: 'smooth', block: 'start' }),
    },
  ].filter(Boolean)

  const next = model.firstNext
  const nextGroup = next ? model.groupById[next.group_id] : null
  const behindGroups = model.groupCards.filter((c) => (model.behindByGroup[c.group.id] || []).length)

  const stats = [
    {
      key: 'live',
      value: data.liveMocks,
      label: data.liveMocks === 1 ? 'mock running now' : 'mocks running now',
      dot: data.liveMocks > 0,
      action: () => onOpenMockCenter('live'),
    },
    {
      key: 'due',
      value: model.dueToday,
      label: `due today${model.dueTomorrow ? ` · ${model.dueTomorrow} tomorrow` : ''}`,
      action: () => onNavigate('groups'),
    },
    { key: 'handins', value: model.handedInToday, label: model.handedInToday === 1 ? 'hand-in today' : 'hand-ins today', action: () => document.getElementById('teacher-home-feed')?.scrollIntoView({ behavior: 'smooth', block: 'start' }) },
  ]

  // Waiting items as tiles on the lapis band (2026-10-16 Registan look).
  // The band is always deep blue, so these colours don't change with
  // the light/dark theme.
  // Calmer (2026-10-29): one card style on the band; only the number
  // carries the colour, so four solid colours don't compete.
  const TILE_TONE = {
    access: { num: 'text-[#ffc961]', bg: 'bg-[#f0b95a]/20 ring-[#f0b95a]/45 hover:bg-[#f0b95a]/30' },
    release: { num: 'text-[#8ff0e8]', bg: 'bg-[#2bb3ae]/25 ring-[#7fd6d2]/45 hover:bg-[#2bb3ae]/35' },
    behind: { num: 'text-[#ffb0b8]', bg: 'bg-[#e05a6a]/25 ring-[#ff9aa5]/45 hover:bg-[#e05a6a]/35' },
    approvals: { num: 'text-white', bg: 'bg-white/[0.12] ring-white/30 hover:bg-white/[0.18]' },
  }

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* TODAY — lapis band with the girih pattern */}
      <section aria-label="Today" className="registan-band lg:col-span-12 rounded-[28px] px-5 py-7 sm:px-9 sm:py-9">
        <div className="flex flex-col gap-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="min-w-0 max-w-3xl">
              <h1 className="font-brand text-[30px] font-semibold leading-[1.1] tracking-[-0.02em] text-onband sm:text-[42px]">
                {greeting(now)}{firstName ? `, ${firstName}` : ''}
              </h1>
              <p className="mt-2.5 text-[16px] leading-relaxed text-onband-dim sm:text-[17px]">
                {next ? (
                  <>
                    Next deadline <span className="font-semibold text-onband">{dueLabel(next.due_date, now)}</span> for {groupDisplayName(nextGroup?.name)}.
                  </>
                ) : (
                  'No deadlines coming up.'
                )}{' '}
                {plural(model.totalStudents, 'student')} in {plural(data.groups.length, 'group')}.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('groups')}
              className="focus-ring inline-flex h-12 items-center gap-2 rounded-[14px] bg-[#e6a33a] px-5 text-[15px] font-bold text-[#17213a] hover:brightness-105"
            >
              Post homework
              <Arrow />
            </button>
          </div>

          <div className="flex flex-wrap gap-2">
            {stats.map((s) => (
              <button
                key={s.key}
                type="button"
                onClick={s.action}
                className="focus-ring inline-flex h-9 items-center gap-2 rounded-[12px] bg-white/10 px-3.5 text-[14px] text-onband hover:bg-white/20"
              >
                {s.dot && (
                  <span className="relative flex h-2 w-2" aria-hidden="true">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-xl bg-[#7fd6d2] opacity-70" />
                    <span className="relative inline-flex h-2 w-2 rounded-xl bg-[#7fd6d2]" />
                  </span>
                )}
                <span className="font-bold tabular-nums">{s.value}</span>
                <span className="text-onband-dim">{s.label}</span>
              </button>
            ))}
          </div>

          {waiting.length ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {waiting.map((w) => (
                <button
                  key={w.key}
                  type="button"
                  onClick={w.action}
                  className={`focus-ring flex items-center gap-3.5 rounded-[20px] px-4 py-3.5 text-left text-onband ring-1 transition ${TILE_TONE[w.key].bg}`}
                >
                  <span className={`font-brand text-[28px] font-semibold leading-none tabular-nums ${TILE_TONE[w.key].num}`}>{w.count}</span>
                  <span className="flex min-w-0 flex-col leading-tight">
                    <span className="text-[15px] font-bold">{w.label}</span>
                    {w.hint && <span className="text-[12.5px] text-onband-dim">{w.hint}</span>}
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <p className="w-fit rounded-[20px] bg-white/[0.08] px-4 py-3 text-[15px] font-bold text-[#7fd6d2] ring-1 ring-white/15">All clear. Nothing is waiting for you.</p>
          )}
        </div>
      </section>

      {/* 30 Dec: courses and practice first; homework tracking stays below. */}
      <CoursesPracticeToday onNavigate={onNavigate} />

      {/* 1 Jan 2027: Practice Bank AI checks that wait for the teacher (shown only when there are some). */}
      <PracticeChecksToReview />

      {/* 30 Dec (Jasur): the group tiles moved to the Foundation window; the boxes above take their place. Course Plans (today's lessons) left the menu. */}

      {/* Left column: short cards stacked so they sit next to the long
          hand-ins list instead of leaving empty space under it. */}
      <div className="grid grid-cols-1 items-start gap-6 lg:order-last lg:col-span-12 lg:grid-cols-2">
      {/* FALLING BEHIND — by group */}
      <Card id="teacher-home-behind" className="flex scroll-mt-24 flex-col gap-3 p-6">
        <div className="flex items-baseline justify-between">
          <h2 className="font-brand text-[18px] font-semibold text-brass">Missed 2+ deadlines</h2>
          <span className="text-[13px] text-mist">Last {WINDOW_DAYS} days</span>
        </div>
        {behindGroups.length ? (
          <ul className="flex flex-col">
            {behindGroups.map((c) => {
              const rows = model.behindByGroup[c.group.id]
              const colour = groupColour(c.index)
              const open = openBehind === c.group.id
              return (
                <li key={c.group.id} className="border-t border-line first:border-0">
                  <button
                    type="button"
                    onClick={() => setOpenBehind(open ? null : c.group.id)}
                    aria-expanded={open}
                    className="focus-ring flex w-full items-center gap-3 rounded-xl px-1.5 py-2.5 text-left hover:bg-panel-2"
                  >
                    <span className={`flex h-9 w-9 items-center justify-center rounded-[11px] text-[13px] font-semibold ${colour.tint} ${colour.text}`}>
                      {groupBadge(c.group.name)}
                    </span>
                    <span className="flex-1 text-[15px]">{groupDisplayName(c.group.name)}</span>
                    <span className="rounded-lg bg-urgent-tint px-2.5 py-1 text-[13px] font-semibold text-urgent tabular-nums">
                      {rows.length} of {c.students}
                    </span>
                    <svg className={`h-4 w-4 text-mist transition-transform ${open ? 'rotate-180' : ''}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
                  </button>
                  {open && (
                    <ul className="mb-2 ml-12 flex flex-col gap-0.5">
                      {rows.map((r) => (
                        <li key={r.person.id} className="flex items-center gap-2.5 py-1" title={r.titles.join('\n')}>
                          <Avatar person={r.person} size="h-7 w-7" />
                          <span className="min-w-0 flex-1 truncate text-[14px]">{r.person.full_name || r.person.username}</span>
                          <span className="text-[13px] font-medium text-urgent tabular-nums">{r.count} missed</span>
                        </li>
                      ))}
                      <li className="pt-1">
                        <button type="button" onClick={() => onOpenGroup(c.group.id)} className="focus-ring text-[13px] font-medium text-paper-dim hover:text-paper">
                          Open {groupDisplayName(c.group.name)} →
                        </button>
                      </li>
                    </ul>
                  )}
                </li>
              )
            })}
          </ul>
        ) : (
          <p className="rounded-2xl bg-reading-tint px-4 py-6 text-center text-[15px] font-medium text-reading">
            Nobody has missed two deadlines. Nice.
          </p>
        )}
      </Card>

      {/* RECENTLY CLOSED */}
      <Card className="flex flex-col gap-3 p-6">
        <h2 className="font-brand text-[18px] font-semibold text-brass">Recently closed</h2>
        {model.closed.length ? (
          <ul className="flex flex-col gap-2.5">
            {model.closed.map(({ hw, p }) => {
              const g = model.groupById[hw.group_id]
              const colour = groupColour(model.groupIndex[hw.group_id])
              const pctDone = p.total ? Math.round((p.done / p.total) * 100) : 0
              return (
                <li key={hw.id}>
                  <button
                    type="button"
                    onClick={() => onOpenGroup(hw.group_id)}
                    className="focus-ring grid w-full grid-cols-[32px_minmax(0,1fr)_96px_40px] items-center gap-3 rounded-lg text-left hover:bg-panel-2"
                  >
                    <span className={`tile-cut tile-cut-sm flex h-8 w-8 items-center justify-center text-[12px] font-bold ${colour.tint} ${colour.text}`}>
                      {groupBadge(g?.name)}
                    </span>
                    <span className="flex min-w-0 flex-col">
                      <span className="truncate text-[14px] font-semibold">{hw.title}</span>
                      <span className="text-[12px] text-mist">Closed {formatDue(hw.due_date, now)}</span>
                    </span>
                    <span className="h-2 rounded-full bg-panel-2">
                      <span className={`block h-2 rounded-full ${pctDone < 60 ? 'bg-urgent' : 'bg-turquoise'}`} style={{ width: `${pctDone}%` }} />
                    </span>
                    <span className={`text-right text-[14px] font-extrabold tabular-nums ${pctDone < 60 ? 'text-urgent' : 'text-reading'}`}>{pctDone}%</span>
                  </button>
                </li>
              )
            })}
          </ul>
        ) : (
          <p className="text-sm text-mist">No deadlines in the last {WINDOW_DAYS} days.</p>
        )}
      </Card>

      {/* Word practice card removed 30 Dec: Word Lists left the menu. */}
      </div>

      {/* WHO IS WORKING — a live activity feed (30 Dec 2026, Jasur: "I need
          to know whether students are working"). Everything students hand
          in, from every course and homework, newest first, one line each.
          Lines from one student close together in time fold into one line.
          The tabs only filter where the work came from. */}
      <div className="lg:col-span-12">
      <Card id="teacher-home-feed" className="flex scroll-mt-24 flex-col gap-4 p-6">
        {(() => {
          const all = feedTabs.flatMap((t) => t.rows.map((r) => ({ ...r, src: r.src || t.key, srcLabel: t.label })))
          const seen = new Set()
          const everything = all.filter((r) => (seen.has(r.id) ? false : (seen.add(r.id), true)))
            .sort((a, b) => new Date(b.at || b.submitted_at) - new Date(a.at || a.submitted_at))
          const tabsAll = everything.length ? [{ key: 'all', label: 'Everyone', rows: everything }, ...feedTabs] : feedTabs
          const cur = tabsAll.find((t) => t.key === feedKey) || tabsAll[0]
          const ms = (r) => new Date(r.at || r.submitted_at).getTime()
          const nowMs = new Date(now).getTime()
          const people = (since) => new Set(everything.filter((r) => nowMs - ms(r) < since).map((r) => r.person?.id || r.sid || r.student_id)).size
          const hour = people(3600e3)
          const today = people(86400e3)

          // Fold: same student, under 45 minutes apart, into one line.
          const lines = []
          for (const r of (cur?.rows || []).slice(0, 300)) {
            const who = r.person?.id || r.sid || r.student_id || r.id
            const last = lines[lines.length - 1]
            if (last && last.who === who && ms(last.items[last.items.length - 1]) - ms(r) < 45 * 60e3) last.items.push(r)
            else lines.push({ who, person: r.person, group: r.group, items: [r] })
          }
          const shown = lines.slice(0, 60)

          const dayOf = (t) => {
            const d = new Date(t), n = new Date(now)
            const days = Math.round((new Date(n.getFullYear(), n.getMonth(), n.getDate()) - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 86400e3)
            return days === 0 ? 'Today' : days === 1 ? 'Yesterday' : d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'short' })
          }
          const fresh = (r) => nowMs - ms(r) < 15 * 60e3

          const markLook = (mark) => {
            const m = String(mark || '')
            const pct = m.match(/(\d+)\s*%/)
            const band = m.match(/band\s*([\d.]+)/i)
            const good = pct ? +pct[1] >= 85 : band ? +band[1] >= 7 : null
            const ok = pct ? +pct[1] >= 65 : band ? +band[1] >= 5.5 : null
            if (good === null) return 'text-mist'
            return good ? 'text-[#2f9a55]' : ok ? 'text-[#c0841c]' : 'text-[#c8456c]'
          }
          const partOf = (s) => {
            if (s.where) return { name: String(s.what || 'Work').replace(/\s*\((workbook|class)\)\s*$/i, ''), mark: s.mark }
            return { name: s.hw?.title || 'Homework', mark: s.ai_status === 'done' ? 'AI checked' : 'handed in' }
          }
          const placeOf = (L) => {
            const s = L.items[0]
            return s.where || (s.hw ? `Homework, ${groupDisplayName(L.group?.name) || 'group'}` : groupDisplayName(L.group?.name))
          }

          let lastDay = ''
          return (
            <>
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <h2 className="font-brand text-[18px] font-semibold text-brass">Who is working</h2>
                  <p className="mt-1 text-[14px] text-paper-dim">
                    {hour > 0 && <span className="mr-1.5 inline-block h-2 w-2 animate-pulse rounded-full bg-[#3a9d5d] align-middle" aria-hidden="true" />}
                    <b className="text-paper">{hour}</b> {hour === 1 ? 'student' : 'students'} in the last hour, <b className="text-paper">{today}</b> in the last 24 hours.
                  </p>
                </div>
              </div>

              {tabsAll.length > 1 && (
                <div role="tablist" aria-label="Where the work comes from" className="-mx-1 flex gap-1 overflow-x-auto border-b border-line">
                  {tabsAll.map((t) => (
                    <button key={t.key} type="button" role="tab" aria-selected={t.key === cur.key} onClick={() => setFeedKey(t.key)}
                      className={`focus-ring shrink-0 border-b-[3px] px-3 pb-2 pt-1 text-[14px] font-extrabold ${t.key === cur.key ? 'border-brass text-brass' : 'border-transparent text-mist hover:text-paper'}`}>
                      {t.label}
                    </button>
                  ))}
                </div>
              )}

              {shown.length ? (
                <ol className="-mr-2 flex max-h-[70vh] flex-col overflow-y-auto pr-2">
                  {shown.map((L, i) => {
                    const first = L.items[0]
                    const day = dayOf(ms(first))
                    const head = day !== lastDay ? day : null
                    lastDay = day
                    const parts = L.items.map(partOf)
                    return (
                      <li key={`${L.who}-${i}`}>
                        {head && <div className="sticky top-0 z-[1] bg-panel pb-1.5 pt-3 text-[13px] font-bold text-mist">{head}</div>}
                        <button type="button" onClick={() => L.group && onOpenGroup(L.group.id)} disabled={!L.group}
                          className="focus-ring flex w-full items-start gap-3 rounded-[14px] px-2 py-2.5 text-left transition hover:bg-panel-2 disabled:cursor-default">
                          <span className="relative shrink-0">
                            <Avatar person={L.person} size="h-10 w-10" />
                            {fresh(first) && <span className="absolute -right-0.5 -top-0.5 h-3 w-3 rounded-full border-2 border-[var(--color-panel)] bg-[#3a9d5d]" aria-label="Working now" />}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="flex items-baseline justify-between gap-3">
                              <span className="truncate text-[15px] font-bold text-paper">{L.person?.full_name || 'A student'}</span>
                              <span className={`shrink-0 text-[12.5px] ${fresh(first) ? 'font-bold text-[#2f9a55]' : 'text-mist'}`}>{fresh(first) ? 'now' : timeAgo(first.at || first.submitted_at, now)}</span>
                            </span>
                            <span className="block text-[14px] leading-snug text-paper-dim">
                              {parts.slice(0, 6).map((pt, k) => (
                                <span key={k}>
                                  {k > 0 && ', '}
                                  {pt.name}{pt.mark && <> <b className={`font-semibold ${markLook(pt.mark)}`}>{pt.mark}</b></>}
                                </span>
                              ))}
                              {parts.length > 6 && <span className="text-mist">, and {parts.length - 6} more</span>}
                            </span>
                            {placeOf(L) && <span className="block truncate text-[12.5px] text-mist">{placeOf(L)}</span>}
                          </span>
                        </button>
                      </li>
                    )
                  })}
                </ol>
              ) : (
                <p className="text-sm text-mist">Nothing handed in yet. Work appears here the moment a student sends it.</p>
              )}
            </>
          )
        })()}
      </Card>
      </div>

      <ConfirmModal
        open={Boolean(confirmDialog)}
        {...confirmDialog}
        onCancel={() => setConfirmDialog(null)}
        onConfirm={() => {
          const run = confirmDialog?.onConfirm
          setConfirmDialog(null)
          run?.()
        }}
      />
    </div>
  )
}
