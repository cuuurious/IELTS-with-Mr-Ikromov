import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabaseClient'
import { isTestToneSupported, playTestTone } from '../../lib/testTone'
import TestInfoVideo from '../exam/TestInfoVideo'
import Icon from '../Icon'
import { SkillIcon } from '../SkillArt'

/*
 * The steps around a full mock, before and between its parts (2 January
 * 2027): the device check, the page before each part, and the short messages
 * (paused, cancelled, finished). They wear the look of the mock pages; the
 * Listening, Reading and Writing screens themselves keep the real-test look.
 */

const PARTS = {
  listening: {
    label: 'Listening',
    time: '30 min',
    on: 'bg-listening-tint text-listening',
    facts: [['30', 'minutes'], ['4', 'parts'], ['40', 'questions']],
    rules: ['You hear each recording only once.', 'You get time to read the questions first.', 'Answer while you listen.'],
  },
  reading: {
    label: 'Reading',
    time: '60 min',
    on: 'bg-reading-tint text-reading',
    facts: [['60', 'minutes'], ['3', 'passages'], ['40', 'questions']],
    rules: ['Read the instructions for each group of questions.', 'Answer every question.', 'There is no extra time to copy your answers.'],
  },
  writing: {
    label: 'Writing',
    time: '60 min',
    on: 'bg-writing-tint text-writing',
    facts: [['60', 'minutes'], ['150', 'words, Task 1'], ['250', 'words, Task 2']],
    rules: ['Spend about 20 minutes on Task 1.', 'Write both tasks.', 'You cannot go back to Listening or Reading.'],
  },
}
const ORDER = ['listening', 'reading', 'writing']
const MAIN = 'focus-ring inline-flex min-h-[52px] w-full items-center justify-center rounded-[14px] bg-saffron px-7 text-[16px] font-extrabold text-[#17213a] transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-45 sm:w-auto'
const SIDE = 'focus-ring inline-flex h-12 items-center justify-center rounded-[14px] border border-line px-3 text-[15px] font-extrabold text-paper hover:border-brass'

/* Where the student is: the check, then the parts this sitting includes. */
function Path({ sections, stage, check }) {
  const parts = ORDER.filter((k) => !sections?.length || sections.includes(k))
  const steps = [['check', 'Check'], ...parts.map((k) => [k, PARTS[k].label])]
  const at = check ? 0 : steps.findIndex(([k]) => k === stage)
  return (
    <ol className="mt-5 flex gap-2" aria-label="Steps">
      {steps.map(([k, label], i) => (
        <li key={k} className="min-w-0 flex-1" aria-current={i === at ? 'step' : undefined}>
          <span className={`block h-1.5 rounded-full ${i <= at ? 'bg-saffron' : 'bg-white/25'}`} />
          <span className={`mt-2 block truncate text-[13px] font-bold sm:text-sm ${i === at ? 'text-onband' : 'text-onband-dim'}`}>{label}</span>
        </li>
      ))}
    </ol>
  )
}

function Frame({ setTitle, title, sections, stage, check, children, action }) {
  return (
    <section className="mx-auto max-w-[920px] overflow-clip rounded-[24px] border border-line bg-panel text-paper sm:my-6">
      <div className="registan-band p-5 sm:p-7">
        <p className="text-sm font-bold text-[#ffe0a3]">{setTitle}</p>
        <h1 className="mt-1 font-brand text-[24px] font-semibold leading-tight text-onband sm:text-[32px]">{title}</h1>
        <Path sections={sections} stage={stage} check={check} />
      </div>
      <div className="flex flex-col gap-4 p-4 sm:p-7">{children}</div>
      <div className="sticky bottom-0 flex flex-col gap-3 border-t border-line bg-panel p-4 sm:flex-row sm:items-center sm:justify-end sm:px-7 sm:py-5">{action}</div>
    </section>
  )
}

/*
 * Booked mocks only: there is no break, and the server starts the clock of a
 * part 10 minutes after the exam opens (Listening) or 3 minutes after the last
 * part was handed in. Same rule as _mock_part_start() in migration 210.
 */
function StartLimit({ attempt }) {
  const { stage, started_at: startedAt, updated_at: updatedAt, listening_attempt_id: listeningId, reading_attempt_id: readingId } = attempt
  const [limit, setLimit] = useState(null) // { at, skew } in ms
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    let cancelled = false
    const before = stage === 'reading' ? listeningId : stage === 'writing' ? readingId : null
    const load = async () => {
      const t0 = Date.now()
      const [{ data: clock }, { data: last }] = await Promise.all([
        supabase.rpc('server_now'),
        before ? supabase.from('mock_attempts').select('submitted_at').eq('id', before).maybeSingle() : Promise.resolve({ data: null }),
      ])
      const from = new Date(stage === 'listening' ? startedAt : last?.submitted_at || updatedAt || startedAt).getTime()
      const server = new Date(clock).getTime()
      // Without the server's own time a clock could mislead, so only the text stays.
      if (cancelled || !clock || Number.isNaN(server) || Number.isNaN(from)) return
      setNow(Date.now())
      setLimit({ at: from + (stage === 'listening' ? 10 : 3) * 60000, skew: server - (t0 + Date.now()) / 2 })
    }
    load().catch(() => {})
    const tick = setInterval(() => setNow(Date.now()), 1000)
    return () => {
      cancelled = true
      clearInterval(tick)
    }
  }, [stage, startedAt, updatedAt, listeningId, readingId])

  const left = limit ? Math.max(0, Math.ceil((limit.at - now - limit.skew) / 1000)) : null
  const label = PARTS[stage].label
  return (
    <div className="flex items-center gap-4 rounded-[18px] bg-coral/12 p-4 text-coral">
      <div className="min-w-0 flex-1">
        <p className="text-[15px] font-extrabold leading-snug">{stage === 'listening' ? 'NO BREAKS BETWEEN LISTENING, READING AND WRITING' : 'THERE IS NO BREAK NOW'}</p>
        <p className="mt-1 text-sm font-semibold">
          {left === 0 ? `Start now. Your ${label} time is already running.` : `Start within ${stage === 'listening' ? 10 : 3} minutes, or you lose ${label} time.`}
        </p>
      </div>
      {left !== null && (
        <p className="shrink-0 font-brand text-[26px] font-semibold tabular-nums" role="timer" aria-live="off">
          {Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}
        </p>
      )}
    </div>
  )
}

function CheckCard({ icon, title, note, state, good, children }) {
  return (
    <div className="flex flex-col gap-4 rounded-[20px] border border-line p-4 sm:p-5">
      <div className="flex items-center gap-3.5">
        <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-[14px] ${good ? 'bg-group2-tint text-group2' : good === false ? 'bg-coral/12 text-coral' : 'bg-brass/12 text-brass'}`}>
          <Icon name={icon} className="h-6 w-6" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="font-brand text-[17px] font-semibold text-paper">{title}</h2>
          <p className="mt-0.5 text-sm font-semibold text-mist">{note}</p>
        </div>
        {state && (
          <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-[13px] font-extrabold ${good ? 'bg-group2-tint text-group2' : 'bg-coral/12 text-coral'}`}>
            {good && <Icon name="check" className="h-4 w-4" />}
            {state}
          </span>
        )}
      </div>
      {children}
    </div>
  )
}

/*
 * Once per sitting, before Listening. The connection line only warns
 * (navigator.onLine is a hint); the sound has to be confirmed, because a muted
 * phone would otherwise show up only when the recording is already playing.
 */
export function DeviceCheck({ setTitle, sections, attempt, noBreaks, onContinue }) {
  const [online, setOnline] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine))
  const [tone, setTone] = useState('idle') // idle | playing | asked | again
  const [heard, setHeard] = useState(false)
  const supported = isTestToneSupported()

  useEffect(() => {
    const up = () => setOnline(true)
    const down = () => setOnline(false)
    window.addEventListener('online', up)
    window.addEventListener('offline', down)
    return () => {
      window.removeEventListener('online', up)
      window.removeEventListener('offline', down)
    }
  }, [])

  const play = async (next) => {
    setTone('playing')
    await playTestTone()
    setTone(next)
  }
  const ready = heard || !supported

  return (
    <Frame
      setTitle={setTitle}
      title="Check your device"
      sections={sections}
      check
      action={
        <>
          {!ready && <p className="text-center text-sm font-semibold text-mist sm:mr-auto sm:text-left">Check the sound to go on.</p>}
          <button type="button" onClick={onContinue} disabled={!ready} className={MAIN}>Continue</button>
        </>
      }
    >
      {noBreaks && <StartLimit attempt={attempt} />}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 md:items-start">
        <CheckCard
          icon="speaker"
          title="Sound"
          note={heard ? 'You are ready to listen.' : 'The recording plays only once.'}
          state={heard ? 'Works' : ''}
          good={heard || undefined}
        >
          {!supported ? (
            <p className="text-sm font-semibold text-mist">This browser cannot play the test sound. Turn your volume up before you start.</p>
          ) : heard ? null : tone === 'asked' || tone === 'again' ? (
            <div>
              <p className="text-[15px] font-bold text-paper">Did you hear it?</p>
              {tone === 'again' && <p className="mt-1 text-sm font-semibold text-mist">If not, turn the volume up, turn silent mode off and check your headphones.</p>}
              <div className="mt-3 grid grid-cols-2 gap-2.5">
                <button type="button" onClick={() => setHeard(true)} className="focus-ring h-12 rounded-[14px] bg-brass text-[15px] font-extrabold text-onbrass">Yes</button>
                <button type="button" onClick={() => play('again')} className={SIDE}>Play again</button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => play('asked')}
              disabled={tone === 'playing'}
              className="focus-ring flex h-12 items-center justify-center gap-2.5 rounded-[14px] bg-brass text-[15px] font-extrabold text-onbrass"
            >
              <Icon name={tone === 'playing' ? 'speaker' : 'play'} className={`h-5 w-5 ${tone === 'playing' ? 'motion-safe:animate-pulse' : ''}`} />
              {tone === 'playing' ? 'Playing' : 'Play the test sound'}
            </button>
          )}
        </CheckCard>

        <CheckCard
          icon="wifi"
          title="Internet"
          note={online ? 'Stay online until the end.' : 'Check your Wi-Fi or mobile data before you start.'}
          state={online ? 'Connected' : 'Offline'}
          good={online}
        />
      </div>

      <div className="grid auto-cols-fr grid-flow-col gap-2 sm:gap-2.5">
        {ORDER.filter((k) => !sections?.length || sections.includes(k)).map((k) => (
          <div key={k} className={`flex flex-col items-center gap-1 rounded-[16px] px-1.5 py-3 text-center sm:flex-row sm:gap-3 sm:px-4 sm:py-3.5 sm:text-left ${PARTS[k].on}`}>
            <SkillIcon skill={k} className="h-5 w-5 shrink-0" />
            <span className="text-[15px] font-extrabold sm:flex-1">{PARTS[k].label}</span>
            <span className="text-[13px] font-bold sm:text-sm">{PARTS[k].time}</span>
          </div>
        ))}
      </div>
    </Frame>
  )
}

/* Before each part: the official video, the numbers, the rules, then confirm and start. */
export function PartGate({ setTitle, sections, attempt, noBreaks, error, confirmed, onConfirm, starting, onStart }) {
  const { stage } = attempt
  const part = PARTS[stage]
  return (
    <Frame
      setTitle={setTitle}
      title={part.label}
      sections={sections}
      stage={stage}
      action={
        <>
          <label className="flex cursor-pointer items-center gap-3 text-[15px] font-bold text-paper sm:mr-auto">
            <input type="checkbox" checked={confirmed} disabled={starting} onChange={(e) => onConfirm(e.target.checked)} className="focus-ring !h-6 !w-6 shrink-0 accent-[var(--color-brass)]" />
            I understand the instructions
          </label>
          <button type="button" onClick={onStart} disabled={!confirmed || starting} className={MAIN}>{starting ? 'Opening' : `Start ${part.label}`}</button>
        </>
      }
    >
      {error && <p role="alert" className="rounded-[16px] bg-coral/12 px-4 py-3 text-sm font-bold text-coral">{error}</p>}
      {noBreaks && <StartLimit key={stage} attempt={attempt} />}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <div className="min-w-0 self-start"><TestInfoVideo key={stage} module={stage} /></div>
        <div className="flex flex-col gap-4">
          <dl className="grid grid-cols-3 gap-2">
            {part.facts.map(([n, l]) => (
              <div key={l} className={`flex flex-col-reverse justify-end rounded-[16px] px-1.5 py-3 text-center ${part.on}`}>
                <dt className="mt-1 text-[13px] font-bold leading-tight">{l}</dt>
                <dd className="font-brand text-[22px] font-semibold leading-none">{n}</dd>
              </div>
            ))}
          </dl>
          <ul className="flex flex-col gap-2.5">
            {part.rules.map((r) => (
              <li key={r} className="flex gap-2.5 text-[15px] font-semibold leading-snug text-paper">
                <Icon name="check" className="mt-0.5 h-4.5 w-4.5 shrink-0 text-brass" />
                {r}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </Frame>
  )
}

/* One short message in the same look: paused, cancelled, finished. */
export function ExamMessage({ setTitle, title, children, action, onAction }) {
  return (
    <section className="mx-auto max-w-[620px] overflow-hidden rounded-[24px] border border-line bg-panel text-paper sm:my-10">
      <div className="registan-band p-5 sm:p-7">
        {setTitle && <p className="text-sm font-bold text-[#ffe0a3]">{setTitle}</p>}
        <h1 className="mt-1 font-brand text-[22px] font-semibold leading-tight text-onband sm:text-[28px]">{title}</h1>
      </div>
      <div className="flex flex-col gap-5 p-5 sm:p-7">
        <p className="text-[16px] font-semibold leading-relaxed text-paper">{children}</p>
        <button type="button" onClick={onAction} className={`${MAIN} sm:self-start`}>{action}</button>
      </div>
    </section>
  )
}
