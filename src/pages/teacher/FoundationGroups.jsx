import { groupColour } from '../../lib/groupLook'

/*
 * FOUNDATION teacher landing (29 Dec 2026, Command 1): one box per group, in creation order, with the group's own colour.
 * Data: foundation_groups_overview() (migration 172). Pure view: FoundationResults.jsx loads the data and handles clicks.
 */
const DOW = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

/** "Mon · Wed · Fri, 16:00", or "Mon · Wed 10:30 · Fri 10:00" when the times differ. */
export function slotText(slots) {
  const s = [...(slots || [])].sort((a, b) => a.dow - b.dow)
  if (!s.length) return 'No class days yet'
  const same = s.every((x) => x.time === s[0].time)
  if (same) return `${s.map((x) => DOW[x.dow - 1]).join(' · ')}, ${s[0].time}`
  // group neighbouring days that share a time: Mon · Wed 10:30 · Fri 10:00
  const parts = []
  s.forEach((x, i) => {
    const next = s[i + 1]
    parts.push(next && next.time === x.time ? DOW[x.dow - 1] : `${DOW[x.dow - 1]} ${x.time}`)
  })
  return parts.join(' · ')
}

export const fmtEnd = (d) => (d ? new Date(`${String(d).slice(0, 10)}T12:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '')
export const isTestGroup = (name) => /^(test|practice group)$/i.test(String(name || '').trim())

function GroupBox({ g, colour, onOpen, onTeach }) {
  const pct = g.lesson_now ? Math.round((g.lesson_now / 36) * 100) : 0
  return (
    <div role="button" tabIndex={0} onClick={onOpen} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onOpen() } }}
      className="focus-ring relative flex cursor-pointer flex-col overflow-hidden rounded-[20px] border border-line bg-panel p-5 pt-6 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
      <span className={`absolute inset-x-0 top-0 h-2 ${colour.bar}`} aria-hidden="true" />
      <div className="flex items-start justify-between gap-2">
        <span className={`font-brand text-[44px] font-semibold leading-none ${colour.text}`}>{g.name}</span>
        <span className={`rounded-xl px-2.5 py-1 text-[12px] font-extrabold ${g.started ? 'bg-reading-tint text-reading' : 'bg-panel-2 text-mist'}`}>{g.started ? 'Running' : 'Not started'}</span>
      </div>
      <p className="mt-2 text-[14px] font-extrabold">{/^\d+$/.test(g.name) ? `Group ${g.name}` : g.name}</p>
      <p className="mt-1 text-[13px] font-semibold text-mist">{slotText(g.slots)}</p>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <div className="rounded-[14px] bg-panel-2 px-3 py-2"><b className="font-brand text-[20px] font-semibold leading-none">{g.students}</b><span className="block text-[12px] font-bold text-mist">students</span></div>
        <div className={`rounded-[14px] px-3 py-2 ${g.behind > 0 ? 'bg-urgent-tint text-coral' : 'bg-reading-tint text-reading'}`}><b className="font-brand text-[20px] font-semibold leading-none">{g.behind}</b><span className="block text-[12px] font-bold">{g.behind > 0 ? 'behind' : 'all on time'}</span></div>
      </div>
      {g.started ? (
        <>
          <div className="mt-3 flex items-center justify-between text-[13px] font-extrabold"><span>Lesson {g.lesson_now} of 36</span><span className="text-mist">{pct}%</span></div>
          <div className="mt-1 h-2 overflow-hidden rounded-full bg-panel-2"><i className={`block h-full rounded-full ${colour.bar}`} style={{ width: `${pct}%` }} /></div>
        </>
      ) : <p className="mt-3 text-[13px] font-semibold text-mist">Set up, not started. Open the group and press Start in Setup.</p>}
      {g.course_end && <p className="mt-2 text-[13px] font-semibold text-mist">Course ends {fmtEnd(g.course_end)}</p>}
      <div className="mt-auto pt-4">
        {g.started && (
          <button type="button" onClick={(e) => { e.stopPropagation(); onTeach() }} className="focus-ring h-11 w-full rounded-[14px] bg-saffron px-4 text-sm font-extrabold text-onsaffron">Teach lesson {g.lesson_now} today</button>
        )}
      </div>
    </div>
  )
}

export default function FoundationGroups({ rows, colourIndex, showTest, onShowTest, onOpen, onTeach, onNewCourse, onAllStudents }) {
  const list = (rows || []).filter((g) => showTest || !isTestGroup(g.name))
  const hiddenCount = (rows || []).filter((g) => isTestGroup(g.name)).length
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <p className="text-sm font-semibold text-mist">Choose a group to open its course.</p>
        <button type="button" onClick={onAllStudents} className="text-sm font-extrabold text-brass underline">All students (all groups)</button>
        {hiddenCount > 0 && (
          <label className="ml-auto flex items-center gap-2 text-[13px] font-extrabold text-mist">
            <input type="checkbox" checked={showTest} onChange={(e) => onShowTest(e.target.checked)} className="h-4 w-4" />
            Show test groups ({hiddenCount})
          </label>
        )}
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {list.map((g) => <GroupBox key={g.group_id} g={g} colour={groupColour(colourIndex(g.group_id))} onOpen={() => onOpen(g.group_id)} onTeach={() => onTeach(g)} />)}
        <button type="button" onClick={onNewCourse} className="focus-ring flex min-h-[260px] flex-col items-center justify-center gap-3 rounded-[20px] border-2 border-dashed border-brass/50 bg-listening-tint/40 p-5 text-center">
          <span className="grid h-14 w-14 place-items-center rounded-[14px] bg-brass text-[28px] font-bold text-onbrass">+</span>
          <span className="font-brand text-[16px] font-semibold text-brass">Set up a new course</span>
          <span className="text-[13px] font-semibold text-mist">Choose a group, its class days and the start lesson</span>
        </button>
      </div>
    </div>
  )
}
