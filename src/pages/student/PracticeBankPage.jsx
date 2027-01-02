import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { BOXES, GRAMMAR_CATS, TYPE_ORDER, cleanTitle, kindBlurb, kindName, levelOf, loadBank, markOpened, shownTitle } from '../../lib/practiceBank'
import { createPortal } from 'react-dom'
import BankPlayer from '../../components/practice/BankPlayer'
import SpeakingTask from '../../components/speaking/SpeakingTask'
import SpeakingSpinner from '../../components/practice/SpeakingSpinner'
import WritingPractice from '../../components/practice/WritingPractice'
import { sourceId } from '../../lib/practiceAi'
import { supabase } from '../../lib/supabaseClient'
import RankingPage, { RankCard, useGymMy } from '../../components/practice/Ranking'
import BackButton from '../../components/BackButton'

/*
 * PRACTICE BANK (29 Dec 2026, Mavluda's Practice Bank pack, Commands P2 to P6).
 * Home with six boxes -> a box (its sections) -> a list of pages (filters, level, done) -> the page.
 * Designs: design_screenshots 03/04 (home), 05/12/13 (Reading), 06, 07/11 (Writing), 08, 09, 10.
 * Done comes only from saved results (practice_my_results), never from a button.
 * Teacher mode (30 Dec, Jasur): the same boxes and lists for the teacher's Practice Bank, with Preview,
 * Give as homework and how many students tried each page in place of the student's Start button.
 */
const Teach = createContext(null)

const TONE = {
  reading: { card: 'bg-reading-tint border-reading/25', text: 'text-reading', bar: 'bg-reading', band: 'bg-[linear-gradient(120deg,#0d5953,#13807c_55%,#1f9f99)]' },
  listening: { card: 'bg-listening-tint border-listening/25', text: 'text-listening', bar: 'bg-listening', band: 'bg-[linear-gradient(120deg,#16356a,#1f4e8c_55%,#2d6cc0)]' },
  writing: { card: 'bg-writing-tint border-writing/25', text: 'text-writing', bar: 'bg-writing', band: 'bg-[linear-gradient(120deg,#6e3f0b,#9a5b12_55%,#c98a2c)]' },
  speaking: { card: 'bg-speaking-tint border-speaking/25', text: 'text-speaking', bar: 'bg-speaking', band: 'bg-[linear-gradient(120deg,#4a2a70,#6a3f99_55%,#8a5fc0)]' },
  amber: { card: 'bg-[color-mix(in_srgb,var(--color-saffron)_22%,var(--color-panel))] border-amber/25', text: 'text-amber', bar: 'bg-amber', band: 'bg-[linear-gradient(120deg,#7a4a0a,#9a5b12_50%,#c9962c)]' },
  brass: { card: 'bg-[color-mix(in_srgb,var(--color-brass)_13%,var(--color-panel))] border-brass/25', text: 'text-brass', bar: 'bg-brass', band: 'registan-band' },
}

function Icon({ name, className = 'h-5 w-5' }) {
  const p = { fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' }
  const d = {
    book: <path {...p} d="M12 6.5C10.5 5 8 4.5 4 4.5v13c4 0 6.5.5 8 2 1.5-1.5 4-2 8-2v-13c-4 0-6.5.5-8 2zm0 0v13" />,
    ear: <path {...p} d="M4 15v-3a8 8 0 0 1 16 0v3M4 15h3v5H5a1 1 0 0 1-1-1zm16 0h-3v5h2a1 1 0 0 0 1-1z" />,
    pen: <path {...p} d="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4" />,
    mic: <path {...p} d="M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5 11a7 7 0 0 0 14 0M12 18v3" />,
    note: <path {...p} d="M6 3h12v18H6zM9 8h6M9 12h6M9 16h3" />,
    lines: <path {...p} d="M5 7h14M5 12h10M5 17h14" />,
    clip: <path {...p} d="M8 4h8v3H8zM6 5.5H5v15h14v-15h-1M9 12h6M9 16h4" />,
    q: <path {...p} d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6V14M12 17.5v.1" />,
    chart: <path {...p} d="M5 4v16h15M9 16v-4M13 16V9M17 16v-6" />,
    play: <path {...p} d="M8 5v14l11-7z" />,
    spin: <path {...p} d="M20 12a8 8 0 1 1-2.3-5.6M20 4v4h-4" />,
    search: <path {...p} d="M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4" />,
    arrow: <path {...p} d="M5 12h14M13 6l6 6-6 6" />,
    check: <path {...p} d="M5 12.5l4.5 4.5L19 7.5" />,
    refresh: <path {...p} d="M20 11a8 8 0 0 0-14.5-4.5L4 8M4 4v4h4M4 13a8 8 0 0 0 14.5 4.5L20 16M20 20v-4h-4" />,
  }[name]
  return <svg viewBox="0 0 24 24" className={className} aria-hidden="true">{d}</svg>
}

function Band({ tone, back, onBack, title, sub, progress, right }) {
  return (
    // With a search box (right) the band lets its result list hang over the boxes below it.
    <section className={`${tone ? TONE[tone].band : 'registan-band'} ${right ? 'relative z-30 overflow-visible!' : ''} rounded-[28px] px-5 pb-6 pt-5 text-white sm:px-8 sm:pb-8`}>
      {onBack && <BackButton onDark onClick={onBack}>{back}</BackButton>}
      <div className="mt-1 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          {!onBack && <p className="text-[12.5px] font-extrabold uppercase tracking-wide text-white/80">Mr.Ikromov's IELTS</p>}
          <h1 className="mt-1 font-brand text-[28px] font-semibold leading-tight text-white sm:text-[36px]">{title}</h1>
          <p className="mt-2 max-w-[640px] text-[15px] font-semibold text-white/90 sm:text-[16px]">{sub}</p>
        </div>
        {progress && (
          <div className="w-full max-w-[300px] rounded-[18px] bg-black/20 px-5 py-4">
            <div className="flex items-baseline justify-between gap-3 text-[14px] font-extrabold"><span>{progress.label || 'Your progress'}</span><b className="font-brand text-[20px] font-semibold">{progress.done} / {progress.total}</b></div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/25"><div className="h-full rounded-full bg-saffron" style={{ width: `${Math.round((progress.done / Math.max(1, progress.total)) * 100)}%` }} /></div>
          </div>
        )}
        {right}
      </div>
    </section>
  )
}

function Progress({ done, total, tone, cta = 'Open box →', soon }) {
  const t = TONE[tone]
  if (total === null) return <div className="mt-auto pt-4 text-right text-[13.5px] font-extrabold"><span className={t.text}>Start →</span></div>
  return (
    <div className="mt-auto pt-4">
      <div className="h-2 overflow-hidden rounded-full bg-panel/80"><div className={`h-full rounded-full ${t.bar}`} style={{ width: `${soon ? 0 : Math.max(done ? 3 : 0, Math.round((done / Math.max(1, total)) * 100))}%` }} /></div>
      <div className="mt-2 flex items-center justify-between text-[13.5px] font-extrabold">
        <span>{soon ? 'Coming next' : `${done} of ${total} done`}</span>
        <span className={t.text}>{soon || cta}</span>
      </div>
    </div>
  )
}

function GroupCard({ tone, icon, count, unit, title, blurb, done, total, soon, onOpen }) {
  const t = TONE[tone]
  return (
    <button type="button" onClick={soon ? undefined : onOpen} disabled={!!soon}
      className={`focus-ring flex min-h-[200px] flex-col rounded-[20px] border p-5 text-left transition ${soon ? 'border-dashed border-line bg-panel/60' : `${t.card} hover:-translate-y-0.5 hover:shadow-md`}`}>
      <div className="flex items-start justify-between gap-3">
        <span className={`grid h-12 w-12 place-items-center rounded-[14px] bg-panel ${t.text}`}><Icon name={icon} /></span>
        <span className="text-right"><b className={`block font-brand text-[30px] font-semibold leading-none ${t.text}`}>{soon ? (count ?? '') : count}</b><span className={`text-[12.5px] font-extrabold ${t.text}`}>{unit}</span></span>
      </div>
      <b className="mt-3 text-[18px] leading-snug">{title}</b>
      {blurb && <p className="mt-1 text-[14px] font-semibold text-mist">{blurb}</p>}
      <Progress done={done} total={total} tone={tone} soon={soon} />
    </button>
  )
}

/* ---------------- Home (design 03 / 04) ---------------- */
function Home({ bank, openBox, openItem, my, openRanking }) {
  const teacher = useContext(Teach)
  const [q, setQ] = useState('')
  const hits = useMemo(() => {
    const s = q.trim().toLowerCase()
    if (s.length < 2) return []
    // Students never see a Writing topic before they start it.
    return bank.items.filter((i) => (teacher || i.box !== 'writing' || !/^t[12]:/.test(i.kind || '')) && (i.title || '').toLowerCase().includes(s)).slice(0, 12)
  }, [q, bank.items, teacher])
  const last = !teacher && bank.last && bank.items.find((i) => i.id === bank.last.id)
  return (
    <div className="flex flex-col gap-5 pb-16">
      <Band title="Practice Bank" sub={teacher ? 'The same six boxes your students see. Open a page to preview it with its answers, or give it to a group as homework.' : 'Six boxes. Open the one you need. Inside every box the practice is split again, so you always know what to do next.'}
        right={
          <div className="relative w-full max-w-[380px]">
            <label className="flex h-12 items-center gap-2 rounded-[14px] bg-panel px-4 text-paper">
              <Icon name="search" className="h-5 w-5 text-mist" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search a test, lesson or passage" className="h-full w-full bg-transparent text-[15px] font-semibold outline-none placeholder:text-mist" aria-label="Search the Practice Bank" />
            </label>
            {hits.length > 0 && (
              <ul className="absolute inset-x-0 top-14 z-20 max-h-[360px] overflow-auto rounded-[14px] border border-line bg-panel p-1.5 text-paper shadow-lg">
                {hits.map((i) => (
                  <li key={i.id}><button type="button" onClick={() => { setQ(''); openItem(i) }} className="focus-ring w-full rounded-xl px-3 py-2 text-left hover:bg-panel-2">
                    <b className="block truncate text-[14px]">{shownTitle(i)}</b><span className="text-[12px] font-semibold capitalize text-mist">{i.box} · {kindName(i.kind)}</span>
                  </button></li>
                ))}
              </ul>
            )}
          </div>
        } />
      {!teacher && <RankCard my={my} onOpen={openRanking} />}
      {last && (
        <section className="flex flex-wrap items-center gap-4 rounded-[20px] border border-line bg-panel px-5 py-4">
          <span className="grid h-11 w-11 place-items-center rounded-[12px] bg-panel-2 text-brass"><Icon name="arrow" /></span>
          <div className="min-w-0 flex-1"><p className="text-[12px] font-extrabold uppercase tracking-wide text-mist">Pick up where you stopped</p><b className="line-clamp-2 block text-[16px] leading-snug">{last.box === 'writing' && /^t[12]:/.test(last.kind || '') ? `Writing, ${kindName(last.kind)}` : shownTitle(last).toLowerCase().startsWith(last.box) ? shownTitle(last) : `${BOXES.find((b) => b.key === last.box)?.label} · ${shownTitle(last)}`}</b></div>
          <button type="button" onClick={() => openItem(last)} className="focus-ring h-11 rounded-[14px] bg-saffron px-5 text-[15px] font-extrabold text-onsaffron max-sm:w-full">Continue</button>
        </section>
      )}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {BOXES.map((b) => {
          const mine = bank.items.filter((i) => i.box === b.key)
          const done = mine.filter((i) => bank.results[i.id]).length
          const t = TONE[b.tone]
          return (
            <button key={b.key} type="button" onClick={() => openBox(b.key)} className={`focus-ring flex flex-col rounded-[20px] border p-5 text-left transition hover:-translate-y-0.5 hover:shadow-md ${t.card}`}>
              <div className="flex items-start justify-between">
                <span className={`grid h-14 w-14 place-items-center rounded-[16px] bg-panel ${t.text}`}><Icon name={b.icon} className="h-6 w-6" /></span>
                <span className="text-right"><b className={`block font-brand text-[38px] font-semibold leading-none ${t.text}`}>{mine.length}</b><span className={`text-[13px] font-extrabold ${t.text}`}>{b.unit}</span></span>
              </div>
              <b className="mt-3 font-brand text-[22px] font-semibold">{b.label}</b>
              {/* 30 Dec (Jasur): a picture on the box face instead of a list of what is inside. */}
              <BoxArt kind={b.key} className={`mt-3 ${t.text}`} />
              <Progress done={done} total={mine.length} tone={b.tone} />
            </button>
          )
        })}
      </div>
      {!teacher && <Stars stars={bank.stars} />}
    </div>
  )
}
// A small drawing for each box, in the box's own colour (currentColor). Decorative only.
function BoxArt({ kind, className = '' }) {
  const S = { fill: 'none', stroke: 'currentColor', strokeWidth: 3, strokeLinecap: 'round', strokeLinejoin: 'round' }
  const soft = { fill: 'currentColor', opacity: 0.14 }
  const art = {
    listening: (
      <>
        <circle cx="160" cy="62" r="46" {...soft} />
        <path d="M128 70v-10a32 32 0 0 1 64 0v10" {...S} />
        <rect x="118" y="66" width="18" height="30" rx="8" fill="currentColor" />
        <rect x="184" y="66" width="18" height="30" rx="8" fill="currentColor" />
        <path d="M222 50q10 12 0 24M236 42q18 20 0 40M98 50q-10 12 0 24M84 42q-18 20 0 40" {...S} opacity="0.6" />
      </>
    ),
    reading: (
      <>
        <circle cx="160" cy="62" r="46" {...soft} />
        <path d="M160 40q-24-12-52-6v58q28-6 52 6q24-12 52-6V34q-28-6-52 6z" {...S} />
        <path d="M160 40v58" {...S} />
        <path d="M120 50h26M120 62h26M120 74h20M174 50h26M174 62h26M174 74h20" {...S} strokeWidth="2.5" opacity="0.55" />
      </>
    ),
    writing: (
      <>
        <circle cx="160" cy="62" r="46" {...soft} />
        <rect x="118" y="28" width="62" height="74" rx="8" {...S} />
        <path d="M130 46h38M130 58h38M130 70h26" {...S} strokeWidth="2.5" opacity="0.55" />
        <path d="M214 34l12 12-40 40-16 4 4-16z" fill="currentColor" />
        <path d="M150 92q12-8 22 0" {...S} strokeWidth="2.5" />
      </>
    ),
    speaking: (
      <>
        <circle cx="160" cy="62" r="46" {...soft} />
        <rect x="146" y="26" width="28" height="48" rx="14" fill="currentColor" />
        <path d="M132 62a28 28 0 0 0 56 0M160 90v12M146 102h28" {...S} />
        <path d="M206 48q8 14 0 28M220 40q16 22 0 44" {...S} opacity="0.6" />
        <path d="M96 40h34a8 8 0 0 1 8 8v8a8 8 0 0 1-8 8h-20l-10 8v-8h-4a8 8 0 0 1-8-8v-8a8 8 0 0 1 8-8z" {...S} strokeWidth="2.5" opacity="0.7" />
      </>
    ),
    grammar: (
      <>
        <circle cx="160" cy="62" r="46" {...soft} />
        <rect x="104" y="72" width="40" height="26" rx="6" fill="currentColor" />
        <rect x="148" y="72" width="40" height="26" rx="6" {...S} />
        <rect x="126" y="42" width="40" height="26" rx="6" {...S} />
        <rect x="170" y="42" width="40" height="26" rx="6" fill="currentColor" opacity="0.55" />
        <rect x="148" y="12" width="40" height="26" rx="6" fill="currentColor" />
      </>
    ),
    vocabulary: (
      <>
        <circle cx="160" cy="62" r="46" {...soft} />
        <rect x="112" y="30" width="62" height="44" rx="8" transform="rotate(-10 143 52)" {...S} />
        <rect x="146" y="42" width="62" height="44" rx="8" transform="rotate(8 177 64)" fill="currentColor" />
        <path d="M164 58h30M164 70h20" stroke="white" strokeWidth="3" strokeLinecap="round" transform="rotate(8 177 64)" opacity="0.85" />
        <path d="M222 30l4 8 8 4-8 4-4 8-4-8-8-4 8-4z" fill="currentColor" opacity="0.7" />
      </>
    ),
  }[kind]
  return (
    <div aria-hidden="true" className={`flex h-[124px] items-center justify-center rounded-[14px] bg-panel/70 ${className}`}>
      <svg viewBox="60 4 200 112" className="h-full w-auto max-w-full">{art}</svg>
    </div>
  )
}

function Stars({ stars }) {
  if (!stars) return null
  return (
    <p className="rounded-[16px] border border-line bg-panel px-4 py-3 text-[14px] font-semibold text-mist">
      <b className="text-paper">AI stars today: {stars.left} of {stars.limit}.</b> Each AI check of a Writing task or a Speaking part costs one star. They come back every day at midnight.
    </p>
  )
}

const psgNo = (i) => /^Passage (\d)/.exec(cleanTitle(i.title))?.[1] || null

/* ---------------- A box (designs 05 to 10) ---------------- */
function Box({ bank, box, onBack, openList, psgPick, setPsgPick, openMock }) {
  const teacher = useContext(Teach)
  const b = BOXES.find((x) => x.key === box)
  const mine = bank.items.filter((i) => i.box === box)
  const doneOf = (list) => list.filter((i) => bank.results[i.id]).length
  // "By passage" opens three boxes first: Passage 1, Passage 2 and Passage 3 (Jasur, 30 Dec).
  if (psgPick) {
    const all = mine.filter((i) => i.kind === 'passage')
    const nOf = (i) => psgNo(i)
    const blurbs = { 1: 'The easiest passage of a test. A good warm-up.', 2: 'Middle level: longer text, harder questions.', 3: 'The hardest one: long, academic and tricky.' }
    return (
      <div className="flex flex-col gap-6 pb-16">
        <Band tone={b.tone} back={`${b.label} box`} onBack={() => setPsgPick(false)} title="By passage" sub="Pick Passage 1, 2 or 3. Each one is a single passage with its Workshop built in." progress={{ done: doneOf(all), total: all.length }} />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {['1', '2', '3'].map((n) => {
            const list = all.filter((i) => nOf(i) === n)
            if (!list.length) return null
            return <GroupCard key={n} tone={b.tone} icon="book" count={list.length} unit="passages" title={`Passage ${n}`} blurb={blurbs[n]} done={doneOf(list)} total={list.length} onOpen={() => openList({ box, title: `Passage ${n}`, kinds: ['passage'], psg: n })} />
          })}
        </div>
      </div>
    )
  }
  return (
    <div className="flex flex-col gap-6 pb-16">
      <Band tone={b.tone} back="Practice Bank" onBack={onBack} title={b.label} sub={b.sub} progress={{ done: doneOf(mine), total: mine.length }} />
      {b.sections.map((s) => {
        const groups = s.byKind
          ? [...new Set(mine.filter((i) => i.kind.startsWith(s.byKind)).map((i) => kindName(i.kind)))].map((label) => ({ key: label, label, unit: s.unit, icon: s.icon, blurb: kindBlurb(mine.find((i) => kindName(i.kind) === label).kind), match: (x) => x.startsWith(s.byKind) && kindName(x) === label, graphs: s.graphs }))
            .sort((x, y) => ((TYPE_ORDER.indexOf(x.label) + 1) || 99) - ((TYPE_ORDER.indexOf(y.label) + 1) || 99))
          : s.groups
        return (
          <section key={s.title} className="flex flex-col gap-3">
            <h2 className="flex flex-wrap items-baseline gap-3"><span className="font-brand text-[20px] font-semibold">{s.title}</span><span className="text-[14px] font-semibold text-mist">{s.note}</span></h2>
            <div className={`grid grid-cols-1 gap-4 sm:grid-cols-2 ${s.byKind ? 'lg:grid-cols-4' : 'lg:grid-cols-3'}`}>
              {groups.map((g) => {
                const list = g.match ? mine.filter((i) => g.match(i.kind)) : []
                if (g.key === 'passage' && !list.length) return null // single passages kept for homework only (migration_186)
                if (g.mock && teacher) return null // the timed mock is the student's own sitting
                return <GroupCard key={g.key} tone={b.tone} icon={g.icon} count={g.soon || g.mock || g.spinner ? (g.minutes || '') : list.length} unit={g.mock ? 'minutes' : g.unit} title={g.label} blurb={g.blurb}
                  done={doneOf(list)} total={g.mock || g.spinner ? null : list.length} soon={g.soon}
                  onOpen={() => (g.spinner ? openMock('spinner') : g.mock ? openMock(box) : g.jump ? document.getElementById(`sec-${g.jump}`)?.scrollIntoView({ behavior: 'smooth' }) : g.key === 'passage' && box === 'reading' ? setPsgPick(true) : openList({ box, title: g.label, kinds: list.map((i) => i.kind), graphs: g.graphs, categories: g.categories }))} />
              })}
            </div>
            {s.id && <span id={`sec-${s.id}`} />}
          </section>
        )
      })}
      {(box === 'writing' || box === 'speaking') && <Stars stars={bank.stars} />}
    </div>
  )
}

// A small drawing of the Task 1 graph type (design 11), read from the title's "(Line graph)" etc.
function GraphThumb({ title = '', kind = '', done }) {
  const s = `${title} ${kind}`.toLowerCase()
  const type = /map|plan/.test(s) ? 'Map' : /process|diagram|cycle|stages/.test(s) ? 'Process' : /table/.test(s) ? 'Table' : /pie/.test(s) ? 'Pie chart' : /mixed/.test(s) ? 'Mixed' : /bar|column/.test(s) ? 'Bar chart' : 'Line graph'
  const c = ['#8a4f0f', '#c98a2c', '#13807c', '#2456b0']
  const art = {
    'Line graph': <><path d="M10 52V8M10 52h100" stroke="currentColor" strokeOpacity=".35" fill="none" /><path d="M14 40l18-14 16 10 18-20 16 14 22-12" stroke={c[3]} strokeWidth="2.5" fill="none" /><path d="M14 30l18 12 16-6 18 4 16-16 22 10" stroke={c[0]} strokeWidth="2.5" fill="none" /><path d="M14 46l18-6 16-10 18 8 16 4 22-14" stroke={c[2]} strokeWidth="2.5" fill="none" /></>,
    'Bar chart': <><path d="M10 52h100" stroke="currentColor" strokeOpacity=".35" />{[34, 22, 40, 16, 28, 44].map((h, n) => <rect key={n} x={16 + n * 15} y={52 - h} width="10" height={h} fill={c[n % 2]} />)}</>,
    Mixed: <><path d="M10 52h100" stroke="currentColor" strokeOpacity=".35" />{[26, 38, 20, 34, 18].map((h, n) => <rect key={n} x={18 + n * 18} y={52 - h} width="11" height={h} fill={c[1]} />)}<path d="M22 30l18 10 18-18 18 16 18-12" stroke={c[0]} strokeWidth="2.5" fill="none" /></>,
    Table: <><rect x="18" y="8" width="84" height="44" fill="none" stroke={c[0]} strokeWidth="2" /><rect x="18" y="8" width="84" height="9" fill={c[1]} />{[26, 35, 44].map((y) => <path key={y} d={`M18 ${y}h84`} stroke={c[0]} strokeOpacity=".5" />)}{[39, 60, 81].map((x) => <path key={x} d={`M${x} 8v44`} stroke={c[0]} strokeOpacity=".5" />)}</>,
    'Pie chart': <><circle cx="60" cy="30" r="22" fill={c[1]} /><path d="M60 30V8a22 22 0 0 1 21 28z" fill={c[0]} /><path d="M60 30l21 6a22 22 0 0 1-30 14z" fill={c[2]} /></>,
    Map: <><rect x="12" y="8" width="44" height="44" fill="none" stroke="currentColor" strokeOpacity=".35" /><rect x="64" y="8" width="44" height="44" fill="none" stroke="currentColor" strokeOpacity=".35" /><rect x="18" y="14" width="16" height="12" fill={c[2]} /><rect x="18" y="34" width="20" height="12" fill={c[3]} /><rect x="70" y="14" width="26" height="12" fill={c[1]} /><ellipse cx="86" cy="40" rx="11" ry="7" fill="#7cc6a4" /></>,
    Process: <>{[0, 1, 2, 3].map((n) => <rect key={n} x={10 + n * 27} y="20" width="18" height="18" fill={c[n % 2]} />)}{[0, 1, 2].map((n) => <path key={n} d={`M${29 + n * 27} 29h7`} stroke="currentColor" strokeOpacity=".5" />)}</>,
  }[type]
  return (
    <div className="relative h-[92px] rounded-[12px] bg-[color-mix(in_srgb,var(--color-saffron)_10%,var(--color-panel))] text-paper">
      <span className="absolute left-2.5 top-2 text-[11px] font-extrabold text-writing">{type}</span>
      <span className={`absolute right-2 top-1.5 rounded-lg px-2 py-0.5 text-[11px] font-extrabold ${done ? 'bg-writing text-white' : 'bg-reading-tint text-reading'}`}>{done || 'New'}</span>
      <svg viewBox="0 0 120 60" className="absolute inset-x-3 bottom-1 h-[64px] w-[calc(100%-24px)]" preserveAspectRatio="xMidYMid meet" aria-hidden="true">{art}</svg>
    </div>
  )
}

/* ---------------- Full writing mock (30 Dec, Jasur) ----------------
 * One Task 1 graph and one Task 2 question the student has not done, one 60-minute clock.
 * Each task opens in the normal Writing screen (same lock: once its sample shows, the essay is frozen),
 * gets its own AI band, and the mock band is (Task 1 + 2 x Task 2) / 3, like the real test.
 * The pick and the clock are kept on this device, so leaving and coming back keeps the same mock.
 */
const MOCK_MIN = 60
const mockKey = (sid) => `mri-wmock:${sid || 'me'}`
const readMock = (sid) => {
  try { return JSON.parse(localStorage.getItem(mockKey(sid)) || 'null') } catch { return null }
}
const sampleSeen = (url) => {
  try { return Boolean(localStorage.getItem(`mri-sample-seen:${sourceId(url)}`)) } catch { return false }
}
const roundBand = (x) => Math.round(x * 2) / 2

function pickMock(bank) {
  const fresh = (pre) => bank.items.filter((i) => i.box === 'writing' && i.kind.startsWith(pre) && !bank.results[i.id] && !sampleSeen(i.url))
  const any = (list) => list[Math.floor(Math.random() * list.length)]
  const t1 = any(fresh('t1:')), t2 = any(fresh('t2:'))
  return t1 && t2 ? { t1: t1.id, t2: t2.id, startedAt: Date.now() } : null
}

function WritingMock({ bank, studentId, onBack }) {
  const t = TONE.writing
  const [mock, setMock] = useState(() => readMock(studentId))
  const [open, setOpen] = useState(null) // 't1' | 't2'
  const [bands, setBands] = useState({})
  const [now, setNow] = useState(Date.now())
  const items = mock ? { t1: bank.items.find((i) => i.id === mock.t1), t2: bank.items.find((i) => i.id === mock.t2) } : {}
  const save = (m) => { setMock(m); try { m ? localStorage.setItem(mockKey(studentId), JSON.stringify(m)) : localStorage.removeItem(mockKey(studentId)) } catch { /* private mode */ } }
  useEffect(() => { const id = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(id) }, [])
  const urls = mock && items.t1 && items.t2 ? [items.t1.url, items.t2.url] : null
  const loadBands = useCallback(() => {
    if (!urls) return
    supabase.from('practice_ai_checks').select('source, band, status').in('source', urls.map(sourceId)).eq('status', 'done').eq('student_id', studentId)
      .then(({ data }) => setBands(Object.fromEntries((data || []).map((r) => [r.source, Number(r.band)]))))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [urls?.[0], urls?.[1]])
  useEffect(() => { loadBands() }, [loadBands])

  const left = mock ? Math.max(0, mock.startedAt + MOCK_MIN * 60000 - now) : MOCK_MIN * 60000
  const clock = `${Math.floor(left / 60000)}:${String(Math.floor((left % 60000) / 1000)).padStart(2, '0')}`
  const b1 = items.t1 ? bands[sourceId(items.t1.url)] : undefined
  const b2 = items.t2 ? bands[sourceId(items.t2.url)] : undefined
  const overall = b1 != null && b2 != null ? roundBand((b1 + 2 * b2) / 3) : null

  if (open && items[open]) {
    const i = items[open]
    return <WritingPractice url={i.url} title={shownTitle(i)} kicker={`Full writing mock · ${open === 't1' ? 'Task 1' : 'Task 2'} · ${left ? `${clock} left` : 'time is up'}`} onClose={() => { setOpen(null); loadBands() }} />
  }

  if (!mock || !items.t1 || !items.t2) {
    const can = Boolean(pickMock(bank))
    return (
      <div className="flex flex-col gap-5 pb-16">
        <Band tone="writing" back="Writing box" onBack={onBack} title="Full writing mock" sub="Task 1 and Task 2 in one sitting, 60 minutes, like the real test. You get a graph and an essay question you have not done yet." />
        <section className="flex flex-col gap-3 rounded-[20px] border border-line bg-panel p-5">
          <b className="text-[17px]">How it works</b>
          <ul className="flex list-disc flex-col gap-1.5 pl-5 text-[15px] font-semibold text-mist">
            <li>The clock starts when you press Start and runs for 60 minutes, even if you leave the page.</li>
            <li>Spend about 20 minutes on Task 1 (at least 150 words) and 40 minutes on Task 2 (at least 250 words).</li>
            <li>After you submit a task you see its sample answer, and your essay is locked.</li>
            <li>Press Check with AI right after you submit a task, before you leave it. Each check costs one star.</li>
            <li>Your mock band counts Task 2 twice, like the real test.</li>
          </ul>
          {can
            ? <button type="button" onClick={() => save(pickMock(bank))} className="focus-ring mt-1 h-12 self-start rounded-[14px] bg-saffron px-6 text-[16px] font-extrabold text-onsaffron max-sm:w-full">Start the 60-minute mock</button>
            : <p className="text-[15px] font-bold text-coral">You have done every Task 1 or Task 2 in the bank. Ask your teacher for a new one.</p>}
        </section>
        <Stars stars={bank.stars} />
      </div>
    )
  }

  const card = (key, i, band, mins, words) => (
    <div className={`flex flex-col gap-3 rounded-[20px] border p-5 ${band != null ? t.card : 'border-line bg-panel'}`}>
      <p className={`text-[12px] font-extrabold uppercase tracking-wide ${t.text}`}>{key === 't1' ? 'Task 1' : 'Task 2'} · about {mins} minutes · {words}+ words</p>
      <b className="text-[16px] leading-snug">{shownTitle(i).replace(/^T\d+:\s*/, '').replace(/\s*\([^)]*\)\s*$/, '')}</b>
      <p className="text-[14px] font-semibold text-mist">{band != null ? `AI band ${band.toFixed(1)}` : sampleSeen(i.url) ? 'Handed in without an AI check, so this task has no band.' : 'Not handed in yet.'}</p>
      <button type="button" onClick={() => setOpen(key)} className={`focus-ring h-11 self-start rounded-[14px] px-5 text-[15px] font-extrabold max-sm:w-full ${band != null ? `border-2 border-current bg-panel ${t.text}` : `${t.bar} text-panel`}`}>
        {band != null || sampleSeen(i.url) ? 'Open again' : `Write ${key === 't1' ? 'Task 1' : 'Task 2'}`}
      </button>
    </div>
  )
  return (
    <div className="flex flex-col gap-5 pb-16">
      <Band tone="writing" back="Writing box" onBack={onBack} title="Full writing mock" sub="Write both tasks before the clock runs out. Task 2 counts twice in your mock band."
        right={<div className="rounded-[18px] bg-black/20 px-5 py-4 text-right"><p className="text-[13px] font-extrabold">{left ? 'Time left' : 'Time is up'}</p><b className="font-brand text-[34px] font-semibold tabular-nums">{left ? clock : '0:00'}</b></div>} />
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {card('t1', items.t1, b1, 20, 150)}
        {card('t2', items.t2, b2, 40, 250)}
      </div>
      {overall != null && (
        <section className={`flex flex-wrap items-center gap-4 rounded-[20px] border p-5 ${t.card}`}>
          <b className={`font-brand text-[44px] font-semibold leading-none ${t.text}`}>{overall.toFixed(1)}</b>
          <div className="min-w-0 flex-1"><b className="block text-[17px]">Your writing mock band</b><span className="text-[14px] font-semibold text-mist">Task 1 {b1.toFixed(1)} and Task 2 {b2.toFixed(1)}, with Task 2 counted twice.</span></div>
        </section>
      )}
      <button type="button" onClick={() => { if (overall != null || window.confirm('Leave this mock and start a new one later? Tasks you handed in stay done.')) save(null) }} className="focus-ring h-11 self-start rounded-[14px] border border-line bg-panel px-5 text-[14px] font-extrabold text-mist">
        {overall != null ? 'Finish, and start a new mock next time' : 'Give up this mock'}
      </button>
      <Stars stars={bank.stars} />
    </div>
  )
}

/* ---------------- Full speaking mock (30 Dec, Jasur) ----------------
 * A full test the student has not done: the examiner reads every question (nothing written), Part 1 is
 * borrowed from the Part 1 bank when the topic has none, and the three parts are marked by the AI for
 * one star each, joined into one band. It saves to the same page as the topic, so it is ticked off there.
 */
function SpeakingMock({ bank, studentId, onBack }) {
  const [item, setItem] = useState(null)
  const [seed, setSeed] = useState('')
  const fresh = bank.items.filter((i) => i.box === 'speaking' && i.kind === 'full' && !bank.results[i.id])
  const left = bank.stars?.left
  const enough = left == null || left >= 3
  const start = () => {
    const i = fresh[Math.floor(Math.random() * fresh.length)]
    markOpened(i.id)
    setSeed(`${studentId || 'me'}:${Date.now()}`)
    setItem(i)
  }
  if (item) {
    return createPortal(
      <SpeakingTask task={{ id: `bank-${item.id}`, html_url: item.url, title: 'Full speaking mock' }} studentId={studentId} onClose={onBack}
        bank={{ source: `practice/speaking/${item.id}`, mock: seed }} />,
      document.body,
    )
  }
  return (
    <div className="flex flex-col gap-5 pb-16">
      <Band tone="speaking" back="Speaking box" onBack={onBack} title="Full speaking mock" sub="Parts 1, 2 and 3 in one sitting, about 14 minutes, like the real test. You get a test you have not done yet." />
      <section className="flex flex-col gap-3 rounded-[20px] border border-line bg-panel p-5">
        <b className="text-[17px]">How it works</b>
        <ul className="flex list-disc flex-col gap-1.5 pl-5 text-[15px] font-semibold text-mist">
          <li>The examiner reads every question out loud. The questions are not written, so you only hear them, like the real test.</li>
          <li>Find a quiet place and allow the microphone. Your answer is recorded as soon as the question ends.</li>
          <li>Part 2 gives you one minute to make notes, then you speak for up to two minutes.</li>
          <li>When you finish, the AI marks each part and gives you one band for the whole test. This costs three stars, one for each part.</li>
        </ul>
        {!fresh.length
          ? <p className="text-[15px] font-bold text-coral">You have done every full test in the bank. Ask your teacher for a new one.</p>
          : enough
            ? <button type="button" onClick={start} className="focus-ring mt-1 h-12 self-start rounded-[14px] bg-saffron px-6 text-[16px] font-extrabold text-onsaffron max-sm:w-full">Start the speaking mock</button>
            : <p className="text-[15px] font-bold text-coral">The mock needs three stars and you have {left} left today. Your stars come back at midnight.</p>}
      </section>
      <Stars stars={bank.stars} />
    </div>
  )
}
/* ---------------- A list of pages (designs 11, 12, 13) ---------------- */
function List({ bank, list, onBack, openItem }) {
  const teacher = useContext(Teach)
  const b = BOXES.find((x) => x.key === list.box)
  const t = TONE[b.tone]
  const kinds = new Set(list.kinds)
  const all = bank.items.filter((i) => i.box === list.box && kinds.has(i.kind))
  const [show, setShow] = useState('all')
  const [level, setLevel] = useState('any')
  const [type, setType] = useState('any')
  const [cat, setCat] = useState('all')
  const [psg, setPsg] = useState(list.psg || 'all')
  const psgOf = psgNo
  const psgs = list.psg ? [] : [...new Set(all.map(psgOf).filter(Boolean))].sort()
  const typeKinds = [...new Set(all.map((i) => kindName(i.kind)))].sort((x, y) => ((TYPE_ORDER.indexOf(x) + 1) || 99) - ((TYPE_ORDER.indexOf(y) + 1) || 99))
  const numOf = (i) => Number(/(\d+)/.exec((i.url || '').split('/').pop() || '')?.[1] || i.position || 0)
  const shown = all.filter((i) => {
    const done = !!bank.results[i.id]
    if (show === 'done' && !done) return false
    if (show === 'todo' && done) return false
    if (level !== 'any' && levelOf(bank.levels[i.id]) !== level) return false
    if (type !== 'any' && kindName(i.kind) !== type) return false
    if (psg !== 'all' && psgOf(i) !== psg) return false
    if (cat !== 'all') { const nums = GRAMMAR_CATS.find(([c]) => c === cat)?.[1] || []; if (!nums.includes(numOf(i))) return false }
    return true
  })
  const done = all.filter((i) => bank.results[i.id]).length
  const pickNew = () => {
    const left = all.filter((i) => !bank.results[i.id] && (type === 'any' || kindName(i.kind) === type))
    if (!left.length) return
    openItem(left[Math.floor(Math.random() * left.length)])
  }
  const chip = (on) => `focus-ring h-9 rounded-[12px] px-3 text-[13.5px] font-extrabold sm:h-10 sm:px-4 sm:text-[14px] ${on ? 'bg-paper text-panel' : 'border border-line bg-panel hover:bg-panel-2'}`
  const isWriting = list.box === 'writing' && list.graphs
  const isT1 = isWriting && all.some((i) => i.kind.startsWith('t1:'))
  return (
    <div className="flex flex-col gap-5 pb-16">
      <Band tone={b.tone} back={`${b.label} box`} onBack={onBack} title={list.title}
        sub={teacher ? `${all.length} ${b.unit}. Preview any page with its answers, or give it to a group as homework.` : isWriting ? (isT1 ? 'Every try gives you a graph you have not done. Graphs you finished are marked, so you can see what is left.' : 'Every try gives you a question you have not done, with a model answer after you submit.') : `${all.length} ${b.unit}. Pick one, do it, and it is ticked off when you finish.`}
        progress={teacher ? null : { done, total: all.length, label: isWriting ? (isT1 ? 'Graphs done' : 'Questions done') : 'Your progress' }} />
      {isWriting && (
        <section className="flex flex-wrap items-center justify-between gap-4 rounded-[20px] border border-line bg-panel px-5 py-4">
          <div><p className="text-[12px] font-extrabold uppercase tracking-wide text-mist">Never the same {isT1 ? 'graph' : 'question'} twice</p><b className="text-[16px]">Tap the button and we pick {isT1 ? 'a graph' : 'a question'} you have not done yet.</b></div>
          <button type="button" onClick={pickNew} disabled={done >= all.length} className="focus-ring inline-flex h-11 items-center gap-2 rounded-[14px] bg-saffron px-5 text-[15px] font-extrabold text-onsaffron disabled:opacity-50"><Icon name="refresh" /> Give me a new {isT1 ? 'graph' : 'question'}</button>
        </section>
      )}
      <div className="flex flex-wrap items-center gap-2">
        {[['all', 'All'], ['todo', 'Not done yet'], ['done', 'Done']].map(([k, l]) => <button key={k} type="button" onClick={() => setShow(k)} className={chip(show === k)}>{l}</button>)}
        {typeKinds.length > 1 && <span className="mx-1 h-6 w-px bg-line" aria-hidden="true" />}
        {typeKinds.length > 1 && [['any', 'Any type'], ...typeKinds.map((k) => [k, k])].map(([k, l]) => <button key={k} type="button" onClick={() => setType(k)} className={chip(type === k)}>{l}</button>)}
        <span className="ml-auto text-[13px] font-semibold text-mist">{shown.length} shown</span>
      </div>
      {/* Levels come from how students score on each page, so they only appear once enough people have tried it. */}
      {!isWriting && list.box !== 'speaking' && all.some((i) => levelOf(bank.levels[i.id])) && (
        <div className="flex flex-wrap items-center gap-2"><span className="text-[13px] font-extrabold text-mist">Level</span>
          {['any', 'Easy', 'Medium', 'Hard'].map((k) => <button key={k} type="button" onClick={() => setLevel(k)} className={chip(level === k)}>{k === 'any' ? 'Any' : k}</button>)}
        </div>
      )}
      {psgs.length > 1 && (
        <div className="flex flex-wrap items-center gap-2"><span className="text-[13px] font-extrabold text-mist">Passage</span>
          {[['all', 'All'], ...psgs.map((p) => [p, `Passage ${p}`])].map(([k, l]) => <button key={k} type="button" onClick={() => setPsg(k)} className={chip(psg === k)}>{l}</button>)}
        </div>
      )}
      {list.categories && (
        <div className="flex flex-wrap gap-2">{[['all', 'All 30'], ...GRAMMAR_CATS.map(([c]) => [c, c])].map(([k, l]) => <button key={k} type="button" onClick={() => setCat(k)} className={chip(cat === k)}>{l}</button>)}</div>
      )}
      <div className={`grid grid-cols-1 gap-3 ${isWriting ? 'sm:grid-cols-2 lg:grid-cols-4' : 'lg:grid-cols-2'}`}>
        {shown.map((i, n) => {
          const r = bank.results[i.id]
          const lv = levelOf(bank.levels[i.id])
          const score = r ? (isWriting || i.url?.startsWith('speaking:') ? `${(Math.round((r.best_pct / 100) * 9 * 2) / 2).toFixed(1)}` : `${r.best_pct}%`) : null
          return (
            <div key={i.id} className={`flex gap-x-4 gap-y-3 rounded-[18px] border p-4 ${isWriting ? 'flex-col' : 'flex-wrap items-center sm:flex-nowrap'} ${r ? t.card : 'border-line bg-panel'}`}>
              {isWriting && isT1 && <GraphThumb title={i.title} kind={i.kind} done={r ? `Done · ${score}` : null} />}
              {!isWriting && <b className={`w-10 shrink-0 text-center font-brand text-[22px] font-semibold ${t.text}`}>{String(n + 1).padStart(2, '0')}</b>}
              <div className="min-w-0 flex-1">
                {isWriting && <p className={`text-[12px] font-extrabold ${t.text}`}>{kindName(i.kind)}</p>}
                <b className="block text-[15px] leading-snug">{isWriting && !teacher && !r ? (isT1 ? `Graph ${numOf(i) || n + 1}` : `Question ${numOf(i) || n + 1}`) : shownTitle(i).replace(/^Passage \d\s*[:·-]\s*/, '').replace(isT1 ? /\s*\([^)]*\)\s*$/ : /$^/, '')}</b>
                <div className="mt-1.5 flex flex-wrap gap-1.5 text-[12px] font-extrabold">
                  {psgOf(i) && <span className={`rounded-lg px-2 py-0.5 ${t.text} bg-[color-mix(in_srgb,currentColor_12%,transparent)]`}>Passage {psgOf(i)}</span>}
                  {lv && <span className={`rounded-lg px-2 py-0.5 ${lv === 'Easy' ? 'bg-reading-tint text-reading' : lv === 'Medium' ? 'bg-writing-tint text-writing' : 'bg-urgent-tint text-coral'}`}>{lv}</span>}
                  {r && !(isWriting && isT1) && <span className={`rounded-lg px-2 py-0.5 ${t.text} bg-panel`}>Done · {score}</span>}
                  {r && r.tries > 1 && <span className="rounded-lg bg-panel px-2 py-0.5 text-mist">{r.tries} tries</span>}
                </div>
              </div>
              {teacher ? (
                <div className="flex shrink-0 flex-wrap items-center gap-2 max-sm:w-full">
                  <span className="text-[12px] font-extrabold text-mist">
                    {teacher.stats?.[i.url]?.tries ? `${teacher.stats[i.url].tries} tries · ${Math.round(teacher.stats[i.url].avg ?? 0)}% avg` : 'Not tried yet'}
                    {teacher.given?.[i.url]?.size ? ` · given to ${teacher.given[i.url].size} ${teacher.given[i.url].size === 1 ? 'group' : 'groups'}` : ''}
                  </span>
                  <button type="button" onClick={() => teacher.onPreview(i)} className={`focus-ring h-10 rounded-[12px] border-2 border-current bg-panel px-4 text-[14px] font-extrabold ${t.text}`}>Preview</button>
                  <button type="button" onClick={() => teacher.onAssign([i])} className={`focus-ring h-10 rounded-[12px] px-4 text-[14px] font-extrabold ${t.bar} text-panel`}>Give as homework</button>
                </div>
              ) : (
                <button type="button" onClick={() => openItem(i)} className={`focus-ring h-10 shrink-0 rounded-[12px] px-4 text-[14px] font-extrabold max-sm:w-full ${r ? `border-2 border-current bg-panel ${t.text}` : `${t.bar} text-panel`}`}>
                  {r ? (list.box === 'reading' && i.kind === 'passage' ? 'Read again' : 'Try again') : list.box === 'reading' && i.kind === 'passage' ? 'Start passage' : isWriting ? (isT1 ? 'Start graph' : 'Start question') : 'Start'}
                </button>
              )}
            </div>
          )
        })}
      </div>
      {!shown.length && <p className="rounded-[16px] border border-line bg-panel p-5 text-[15px] font-semibold text-mist">Nothing here with these filters.</p>}
    </div>
  )
}

export default function PracticeBankPage({ studentId, teacher = null }) {
  return (
    <Teach.Provider value={teacher}>
      <BankPages studentId={studentId} teacher={teacher} />
    </Teach.Provider>
  )
}

function BankPages({ studentId, teacher }) {
  const [bank, setBank] = useState(null)
  const [err, setErr] = useState('')
  const [box, setBox] = useState(null)
  const [list, setList] = useState(null)
  const [psgPick, setPsgPick] = useState(false)
  const [item, setItem] = useState(null)
  const [ranking, setRanking] = useState(false)
  const [mock, setMock] = useState(false)
  const [tick, setTick] = useState(0)
  const my = useGymMy(studentId, tick)
  const load = useCallback(() => loadBank().then(setBank, (e) => setErr(e.message)), [])
  useEffect(() => { load() }, [load])
  useEffect(() => { window.scrollTo?.({ top: 0 }) }, [box, list, psgPick, mock])

  const openItem = (i) => (teacher ? teacher.onPreview(i) : (markOpened(i.id), setItem(i)))
  if (err) return <p className="rounded-[16px] bg-urgent-tint p-4 text-sm font-semibold">The Practice Bank could not load: {err}</p>
  if (!bank) return <p className="text-sm font-semibold text-mist">Loading the Practice Bank…</p>
  if (item) return <BankPlayer item={item} studentId={studentId} onClose={() => { setItem(null); load(); setTick((n) => n + 1) }} />
  if (ranking) return <RankingPage my={my} onBack={() => setRanking(false)} />
  if (mock === 'spinner') return (
    <div className="flex flex-col gap-5 pb-16">
      <Band tone="speaking" back="Speaking box" onBack={() => setMock(false)} title="Speaking spinner" sub="Spin for a question you have not had yet, then answer it on the clock, like the real test." />
      <SpeakingSpinner board={Boolean(teacher)} owner={teacher ? 'teacher' : studentId} />
    </div>
  )
  if (mock === 'speaking') return <SpeakingMock bank={bank} studentId={studentId} onBack={() => { setMock(false); load(); setTick((n) => n + 1) }} />
  if (mock) return <WritingMock bank={bank} studentId={studentId} onBack={() => { setMock(false); load(); setTick((n) => n + 1) }} />
  if (list) return <List bank={bank} list={list} onBack={() => setList(null)} openItem={openItem} />
  if (box) return <Box bank={bank} box={box} onBack={() => { setBox(null); setPsgPick(false) }} openList={setList} psgPick={psgPick} setPsgPick={setPsgPick} openMock={(bx) => setMock(bx === 'speaking' || bx === 'spinner' ? bx : 'writing')} />
  return <Home bank={bank} my={my} openRanking={() => setRanking(true)} openBox={setBox} openItem={(i) => { if (!teacher) setBox(i.box); openItem(i) }} />
}
