import { useCallback, useEffect, useState } from 'react'
import { addGroupTodo, dayWord, deleteGroupTodo, groupTodo, pageName, pagesName, when } from '../../lib/todo'

/*
 * TO-DO TASKS of one group (2 Jan 2027, migration_206).
 * The teacher gives the whole group a task (it shows under "Must do" on every student's Home) and sees who ticked it.
 * Below: the tasks students added for themselves. Students are told that the teacher can see them.
 */
function Names({ label, list, tone }) {
  return (
    <div className="min-w-0">
      <p className={`text-[13px] font-extrabold ${tone}`}>{label} ({list.length})</p>
      <p className="mt-0.5 text-[14px] leading-relaxed">{list.length ? list.map((s) => s.name).join(', ') : 'Nobody'}</p>
    </div>
  )
}

export default function GroupTodo({ group }) {
  const [data, setData] = useState(null)
  const [err, setErr] = useState('')
  const [title, setTitle] = useState('')
  const [due, setDue] = useState('')
  const [busy, setBusy] = useState(false)
  const [openTask, setOpenTask] = useState(null)

  const load = useCallback(() => groupTodo(group).then((d) => { setData(d); setErr('') }, (e) => setErr(e.missing ? 'The to-do list is not switched on yet: the database file migration_206 has to be run first.' : e.message)), [group])
  useEffect(() => { load() }, [load])

  const run = async (job) => {
    setBusy(true)
    try {
      await job()
      await load()
    } catch (e) {
      setErr(e.message)
    }
    setBusy(false)
  }
  const add = (e) => {
    e.preventDefault()
    if (!title.trim() || busy) return
    run(async () => { await addGroupTodo(group, title, due || data.today); setTitle(''); setDue('') })
  }

  if (!data) return <p className={`rounded-[16px] p-4 text-sm font-semibold ${err ? 'bg-urgent-tint' : 'text-mist'}`}>{err || 'Loading…'}</p>
  const withOwn = data.students.filter((s) => s.own.length)

  return (
    <div className="flex flex-col gap-4">
      <section className="rounded-[20px] border border-line bg-panel p-5">
        <h3 className="font-brand text-[18px] font-semibold">Give the group a task</h3>
        <p className="mt-1 text-sm text-mist">It appears under “Must do” on every student’s Home. Students tick it themselves. Course lessons and homework are already in their lists, so don’t add those.</p>
        <form onSubmit={add} className="mt-3 flex flex-wrap items-end gap-2">
          <label className="min-w-0 flex-[1_1_260px] text-[13px] font-bold">Task
            <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={80} placeholder="Bring your Speaking notes" className="focus-ring mt-1 h-11 w-full rounded-[14px] border border-line bg-panel px-4 text-[15px] font-normal" />
          </label>
          <label className="text-[13px] font-bold">Do it by
            <input type="date" value={due || data.today} min={data.today} onChange={(e) => setDue(e.target.value)} className="focus-ring mt-1 block h-11 rounded-[14px] border border-line bg-panel px-3 text-[15px] font-normal" />
          </label>
          <button type="submit" disabled={busy || !title.trim()} className="focus-ring h-11 rounded-[14px] bg-saffron px-5 text-[15px] font-extrabold text-onsaffron disabled:opacity-60">Give task</button>
        </form>
        {err && <p className="mt-2 text-sm font-semibold text-urgent" role="alert">{err}</p>}
      </section>

      <section className="rounded-[20px] border border-line bg-panel p-5">
        <h3 className="font-brand text-[18px] font-semibold">Tasks you gave</h3>
        {data.tasks.length === 0 ? <p className="mt-2 text-sm text-mist">No tasks yet.</p> : (
          <ul className="mt-2 divide-y divide-line">
            {data.tasks.map((t) => {
              const did = new Set(t.done)
              const yes = data.students.filter((s) => did.has(s.id))
              const no = data.students.filter((s) => !did.has(s.id))
              return (
                <li key={t.id} className="py-3">
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                    <div className="min-w-0 flex-[1_1_220px]">
                      <p className="text-[15px] font-bold [overflow-wrap:anywhere]">{t.title}</p>
                      <p className="text-[13px] text-mist">{t.due_on < data.today ? 'Ended' : 'Until'} {dayWord(t.due_on, data.today)}</p>
                    </div>
                    <button type="button" onClick={() => setOpenTask(openTask === t.id ? null : t.id)} aria-expanded={openTask === t.id} className="focus-ring h-11 rounded-[14px] border border-line px-4 text-sm font-extrabold hover:bg-panel-2">{yes.length} of {data.students.length} done</button>
                    <button type="button" disabled={busy} onClick={() => window.confirm(`Delete “${t.title}” from every student’s list?`) && run(() => deleteGroupTodo(t.id))} className="focus-ring h-11 rounded-[14px] px-3 text-sm font-bold text-urgent hover:bg-urgent-tint">Delete</button>
                  </div>
                  {openTask === t.id && (
                    <div className="mt-3 grid gap-4 rounded-[14px] bg-panel-2 p-4 sm:grid-cols-2">
                      <Names label="Done" list={yes} tone="text-reading" />
                      <Names label="Not yet" list={no} tone="text-urgent" />
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </section>

      <section className="rounded-[20px] border border-line bg-panel p-5">
        <h3 className="font-brand text-[18px] font-semibold">Tasks students added themselves</h3>
        <p className="mt-1 text-sm text-mist">They choose these from the Practice Bank. A task is done only when the site has saved the result.</p>
        {withOwn.length === 0 ? <p className="mt-2 text-sm text-mist">Nobody in this group has added a task yet.</p> : (
          <ul className="mt-2 divide-y divide-line">
            {withOwn.map((s) => (
              <li key={s.id} className="grid gap-1 py-3 sm:grid-cols-[200px_minmax(0,1fr)]">
                <b className="text-[15px]">{s.name}</b>
                <ul className="text-[14px]">
                  {s.own.map((o) => <li key={o.id} className="[overflow-wrap:anywhere]">{o.bank ? pagesName(o.pages) : o.title} <span className={o.done ? 'font-bold text-reading' : o.missed ? 'font-bold text-urgent' : 'text-mist'}>{o.done ? 'Done' : o.missed ? `Late, it was for ${when(o.due_at, data.today)}` : o.bank ? `Before ${when(o.due_at, data.today)}` : o.scope === 'today' ? 'Not done yet' : 'This week'}</span>
                    {o.bank && o.pages.length > 1 && <span className="block pl-4 text-[13px] text-mist">{o.pages.map((p) => `${pageName(p.item)}${p.done && !o.done ? ' (done)' : ''}`).join('; ')}</span>}
                  </li>)}
                </ul>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
