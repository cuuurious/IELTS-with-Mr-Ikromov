import { useCallback, useEffect, useRef, useState } from 'react'
import { addBankTodo, addTodo, deleteTodo, describe, loadTodo, pageName, sortMust, tickTodo } from '../../lib/todo'
import { myPref } from '../../lib/fcourse'
import { markOpened } from '../../lib/practiceBank'
import { qtypeLabel } from '../../lib/questionTypes'
import { buddyOf } from '../foundation/Buddies'
import LivingPet from '../pets/LivingPet'
import PetShop from '../pets/PetShop'
import PetHouse from '../pets/PetHouse'
import { petRoom, useClothes, useHouse } from '../pets/pets'
import BankPicker from './BankPicker'
import BankPlayer from '../practice/BankPlayer'
import { CoinAmount } from '../coins/Coin'

/*
 * TO-DO LIST, "Luna's list" (Jasur chose this design on 2 Jan 2027).
 * The buddy sits beside the list. Every "Must do" task earns a carrot (an apple for Rex), and the buddy
 * wears a medal when all of them are done. Lessons and homework tick themselves (todo_home, migration_206);
 * students tick only the ones the teacher gave the group. Their own tasks are chosen from the Practice Bank
 * (BankPicker, migration_206b) and tick themselves too; a typed task from before that is still ticked by hand.
 * 2 Jan 2027: the student's own living pet, Luna or Rex, in its own room; it dances each time a task is finished.
 */
const SHORT = 5
const PIC = '/home-buddy'

function Tick({ on, auto, label, onClick }) {
  const face = (
    <svg viewBox="0 0 26 26" className="h-[26px] w-[26px]" aria-hidden="true">
      <circle cx="13" cy="13" r="12" fill={on ? 'var(--color-reading)' : 'none'} stroke={on ? 'var(--color-reading)' : 'var(--color-mist)'} strokeWidth="2" strokeDasharray={auto && !on ? '3.4 3' : undefined} />
      {on && <path d="M7.5 13.5l4 4L19 9" fill="none" stroke="var(--color-panel)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />}
    </svg>
  )
  const box = '-m-1.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-full'
  if (auto) return <span className={box} role="img" aria-label={on ? 'Finished' : 'Not finished yet'} title={on ? undefined : 'Ticks itself when the work is finished'}>{face}</span>
  return <button type="button" role="checkbox" aria-checked={on} aria-label={label} onClick={onClick} className={`focus-ring ${box} hover:bg-panel-2`}>{face}</button>
}

function Row({ t, today, onOpen, onTick, onDelete }) {
  const { name, info } = describe(t, today, qtypeLabel)
  const byHand = (t.kind === 'own' && !t.bank) || t.kind === 'group'
  const many = t.bank && t.pages.length > 1
  const text = (
    <>
      <span className={`block text-[15px] font-bold leading-snug [overflow-wrap:anywhere] ${t.done ? 'text-mist line-through' : 'text-paper'}`}>{name}</span>
      <span className={`block text-[13px] leading-snug ${t.missed ? 'font-semibold text-urgent' : 'text-mist'}`}>{info}</span>
    </>
  )
  return (
    <li className="flex flex-wrap items-center gap-x-3 py-0.5">
      <Tick on={t.done} auto={!byHand} label={name} onClick={() => onTick(t)} />
      {byHand || many ? <span className="min-w-0 flex-1 py-1.5">{text}</span> : (
        <button type="button" onClick={() => onOpen(t)} className="focus-ring min-h-11 min-w-0 flex-1 rounded-[12px] py-1.5 text-left hover:underline">{text}</button>
      )}
      {t.kind === 'own' && (
        <button type="button" onClick={() => onDelete(t)} aria-label={`Delete ${name}`} className="focus-ring -my-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[22px] leading-none text-mist hover:bg-panel-2 hover:text-paper">×</button>
      )}
      {many && (
        <ul className="ml-[22px] w-full border-l-2 border-line pl-5">
          {t.pages.map((p) => (
            <li key={p.item.id}>
              <button type="button" onClick={() => onOpen(t, p.item)} className="focus-ring flex min-h-11 w-full items-center gap-2 rounded-[12px] py-1 text-left text-[14px] leading-snug hover:underline">
                <span className={`min-w-0 flex-1 [overflow-wrap:anywhere] ${p.done ? 'text-mist line-through' : 'font-semibold'}`}>{pageName(p.item)}</span>
                <span className={`shrink-0 text-[13px] font-bold ${p.done ? 'text-reading' : 'text-brass'}`}>{p.done ? 'Done' : 'Start'}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </li>
  )
}

/** True when a task is finished now that was not finished when this student last saw the list today. */
function newlyDone(studentId, d) {
  const all = [...(d?.must || []), ...(d?.own || []), ...(d?.week || [])]
  const keys = all.filter((t) => t.done).map((t) => t.key)
  const slot = `todo_done_${studentId}`
  try {
    const old = JSON.parse(localStorage.getItem(slot) || 'null')
    localStorage.setItem(slot, JSON.stringify({ day: d?.today, keys }))
    return !!old && old.day === d?.today && keys.some((k) => !old.keys.includes(k))
  } catch {
    return false
  }
}

function says(must, today) {
  const open = must.filter((t) => !t.done)
  if (!must.length) return 'Nothing you must do right now. Shall we do something extra?'
  if (!open.length) return 'You did it! I’m so proud of you.'
  const first = describe(open[0], today).name.replace(/^Homework: .*/, 'your homework').replace(/^Foundation /, '')
  const what = open[0].kind === 'group' ? 'your teacher’s task' : first
  if (open[0].missed) return `Let’s finish ${what} first. I’ll help you!`
  return open.length < must.length ? 'Great work! What’s next?' : `Let’s start with ${what}!`
}

export default function TodoCard({ studentId, onOpenFoundation, onOpenIntensive, onOpenHomework, onReady }) {
  const [list, setList] = useState(null)
  const [state, setState] = useState('loading') // loading | ready | missing | error
  const [note, setNote] = useState(null) // { text, undo }
  const [all, setAll] = useState(false)
  const [pref, setPref] = useState({})
  const [play, setPlay] = useState(null)
  const [picking, setPicking] = useState(false)
  const [shop, setShop] = useState(false)
  const closeShop = useCallback(() => setShop(false), [])
  const clothes = useClothes() // null until migration_209 has run
  const house = useHouse() // the pet's home, migration_221; the clothes shop is inside it
  const [won, setWon] = useState(false)
  const [dance, setDance] = useState(0) // goes up by one when a task is finished
  const turn = useRef(0) // only the newest answer counts

  const load = useCallback(async () => {
    const mine = ++turn.current
    try {
      const d = await loadTodo()
      if (mine !== turn.current) return
      setList(d)
      if (d?.reward?.new) setWon(true)
      if (newlyDone(studentId, d)) setDance((n) => n + 1)
      setState('ready')
    } catch (e) {
      if (mine !== turn.current) return
      setState((s) => (e.missing ? 'missing' : s === 'ready' ? s : 'error'))
    }
  }, [studentId])
  useEffect(() => {
    if (!studentId) return undefined
    load()
    myPref().then((p) => setPref(p || {}), () => {})
    // Back from a lesson in another tab, or the phone was locked: read the list again.
    const again = () => document.visibilityState === 'visible' && load()
    document.addEventListener('visibilitychange', again)
    return () => {
      document.removeEventListener('visibilitychange', again)
      turn.current += 1
    }
  }, [studentId, load])
  useEffect(() => { onReady?.(state === 'ready') }, [state, onReady])

  if (state === 'missing') return null
  if (state === 'error') {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[20px] border border-line bg-panel px-5 py-4">
        <p className="text-sm font-semibold">Your to-do list could not load. Check your internet.</p>
        <button type="button" onClick={load} className="focus-ring h-11 rounded-[14px] border border-line px-4 text-sm font-extrabold hover:bg-panel-2">Try again</button>
      </div>
    )
  }
  if (!list) return <div className="min-h-[300px] animate-pulse rounded-[28px] border border-line bg-panel lg:min-h-[420px]" aria-label="Loading your to-do list" />

  const today = list.today
  const must = sortMust(list.must, today)
  const undoneFirst = (a) => [...a].sort((x, y) => Number(x.done) - Number(y.done))
  const rows = [
    ...must.map((t) => ({ ...t, part: 'must' })),
    ...undoneFirst(list.own).map((t) => ({ ...t, part: 'own' })),
    ...undoneFirst(list.week).map((t) => ({ ...t, part: 'week' })),
  ]
  const shown = all ? rows : rows.slice(0, SHORT)
  const done = must.filter((t) => t.done).length
  const finished = must.length > 0 && done === must.length
  const isRex = pref.buddy === 'rex'
  const B = buddyOf(isRex ? 'rex' : 'luna', pref.pet_name)
  const treat = isRex ? 'apple' : 'carrot'

  const act = async (job, text) => {
    setNote(null)
    try {
      await job()
      if (text) setNote(text)
    } catch (e) {
      setNote({ text: e.message, bad: true })
    }
    await load()
  }
  const tick = (t) => {
    const on = !t.done
    const flip = (a) => a.map((x) => (x.key === t.key ? { ...x, done: on } : x))
    turn.current += 1 // a list that is on its way is older than this tap
    setList((l) => ({ ...l, own: flip(l.own), must: flip(l.must) }))
    act(() => tickTodo(t.kind, t.id, on))
  }
  const remove = (t) => {
    turn.current += 1
    setList((l) => ({ ...l, own: l.own.filter((x) => x.key !== t.key) }))
    // A task brought back starts again, so there is no Undo once a page is finished or the deadline has passed.
    act(() => deleteTodo(t.id), { text: 'Task deleted.', undo: t.done || t.missed || t.pages?.some((p) => p.done) ? null : t })
  }
  const putBack = (t) => (t.bank ? addBankTodo(t.pages.map((p) => p.item.id), t.due_at) : addTodo(t.title, t.scope))
  // Errors stay inside the window, so the student keeps what they chose.
  const add = async (ids, due) => {
    await addBankTodo(ids, due)
    setPicking(false)
    setNote({ text: 'Added. It ticks itself when you finish.' })
    if (rows.length >= SHORT) setAll(true)
    await load()
  }
  const open = (t, page) => {
    const item = page || t.item || t.pages?.[0]?.item
    if (t.kind === 'foundation') onOpenFoundation(t.no)
    else if (t.kind === 'intensive') onOpenIntensive()
    else if (t.kind === 'homework') onOpenHomework(t.id, t.group_id)
    else if (item) { markOpened(item.id); setPlay(item) }
  }

  const PARTS = [['must', 'Must do'], ['own', 'My own tasks'], ['week', 'This week, if you have time']]
  return (
    <section aria-labelledby="todo-h" className="grid overflow-hidden rounded-[28px] border border-line bg-panel lg:grid-cols-[320px_minmax(0,1fr)]">
      <div className={`relative h-[200px] ${isRex ? 'bg-[#6b452b]' : 'bg-[#f3dfd5]'} bg-cover bg-[position:50%_82%] lg:h-auto lg:min-h-[420px] lg:bg-[length:auto_112%] lg:bg-[position:46%_100%]`} style={{ backgroundImage: `url(${petRoom(pref.buddy)})` }}>
        <p className="absolute left-4 right-[190px] top-5 rounded-[20px] bg-[#ffffff] px-4 py-2.5 text-[15px] font-bold leading-snug text-[#4a2b3c] lg:right-4 lg:top-4" aria-live="polite">
          {says(must, today)}
          <span aria-hidden="true" className="absolute -right-2 bottom-5 h-0 w-0 border-y-[9px] border-l-[9px] border-y-transparent border-l-[#ffffff] lg:-bottom-2 lg:left-1/2 lg:right-auto lg:border-x-[9px] lg:border-b-0 lg:border-t-[9px] lg:border-x-transparent lg:border-t-[#ffffff]" />
        </p>
        <LivingPet pet={pref.buddy} pose={finished ? 'medal' : 'read'} dance={dance} label={`${B.name} the ${B.animal} ${finished ? 'wearing a medal' : 'reading a book'}`}
          className="pointer-events-none absolute bottom-0 right-0 h-[215px] w-[200px] lg:left-1/2 lg:right-auto lg:h-[345px] lg:w-[320px] lg:-translate-x-1/2" />
        {/* 2 Jan 2027: a tap on the pet, or on Home, opens its house (migration_221). Clothes are inside. */}
        {house && <button type="button" aria-hidden="true" tabIndex={-1} onClick={() => setShop(true)} className="absolute bottom-0 right-0 h-[190px] w-[190px] cursor-pointer lg:left-1/2 lg:right-auto lg:h-[320px] lg:w-[250px] lg:-translate-x-1/2" />}
        {(house || clothes) && <button type="button" onClick={() => setShop(true)} className="focus-ring absolute bottom-4 left-4 h-11 rounded-[14px] bg-[#ffffff] px-4 text-[14px] font-extrabold text-[#4a2b3c] shadow-sm">{house ? 'Home' : 'Clothes'}</button>}
      </div>

      <div className="min-w-0 p-4 sm:px-6 sm:py-5">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <h2 id="todo-h" className="font-brand text-[20px] font-semibold text-brass">To do with {B.name}</h2>
          {must.length > 0 && (must.length <= 7 ? (
            <span className="flex" role="img" aria-label={`${done} of ${must.length} must-do tasks done`}>
              {must.map((t, i) => <img key={t.key} src={`${PIC}/${treat}.webp`} alt="" className={`h-8 w-8 ${i < done ? '' : 'opacity-35 grayscale'}`} />)}
            </span>
          ) : (
            <span className="flex items-center gap-1.5 text-[15px] font-extrabold tabular-nums"><img src={`${PIC}/${treat}.webp`} alt="" className="h-8 w-8" />{done} of {must.length}</span>
          ))}
        </div>
        {must.length > 0 && (
          <p className="mt-0.5 flex flex-wrap items-center gap-1 text-[14px] text-paper-dim">
            {list.reward.got ? <>{won ? 'You earned' : 'You earned today’s'} <CoinAmount value={`${list.reward.coins} IkroCoins`} />{won ? ' for finishing your list!' : '.'}</>
              : finished ? 'Every must-do task is done.' : <>Finish every must-do task to earn <CoinAmount value={`${list.reward.coins} IkroCoins`} /></>}
          </p>
        )}

        {PARTS.map(([key, label]) => {
          const mine = shown.filter((t) => t.part === key)
          return mine.length ? (
            <div key={key} className="mt-3">
              <h3 className="text-[14px] font-bold text-mist">{label}</h3>
              <ul>{mine.map((t) => <Row key={t.key} t={t} today={today} onOpen={open} onTick={tick} onDelete={remove} />)}</ul>
            </div>
          ) : null
        })}
        {rows.length > SHORT && <button type="button" onClick={() => setAll((v) => !v)} className="focus-ring mt-1 block h-11 rounded-[12px] text-[14px] font-extrabold text-brass">{all ? 'Show fewer' : `Show all ${rows.length} tasks`}</button>}

        <button type="button" onClick={() => { setNote(null); setPicking(true) }} className="focus-ring mt-3 block h-11 rounded-[14px] bg-saffron px-5 text-[15px] font-extrabold text-onsaffron max-sm:w-full">Add a task from the Practice Bank</button>
        <p className={`mt-2 text-[13px] ${note?.bad ? 'font-semibold text-urgent' : 'text-mist'}`} role="status">
          {note ? note.text : 'Your own tasks tick themselves when you finish. Your teacher can see them.'}
          {note?.undo && <button type="button" onClick={() => act(() => putBack(note.undo))} className="focus-ring ml-2 rounded-[8px] font-extrabold text-brass">Undo</button>}
        </p>
      </div>
      {shop && (house ? <PetHouse pet={pref.buddy} name={B.name} onRename={(n) => setPref((p) => ({ ...(p || {}), pet_name: n }))} onClose={closeShop} /> : <PetShop pet={pref.buddy} name={B.name} onClose={closeShop} />)}
      {picking && <BankPicker today={today} onAdd={add} onClose={() => setPicking(false)} />}
      {play && <BankPlayer item={play} studentId={studentId} onClose={() => { setPlay(null); load() }} />}
    </section>
  )
}
