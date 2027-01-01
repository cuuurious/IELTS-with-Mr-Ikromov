import { useEffect, useRef, useState } from 'react'
import { supabase } from '../../lib/supabaseClient'
import { classDeckHtml, openClassDeck } from '../../lib/classDeck'
import { courseState } from '../../lib/fcourse'

/*
 * LESSONS ON THE CLASS SCREEN (30 Dec 2026, Jasur). The group's road through the 36 Foundation lessons, and a
 * small card for each lesson of the month with its two decks (class and Workbook). Teacher only: students can
 * never read the decks (storage rule on names starting "deck").
 */
export const deckPath = (n, kind) => `lesson-${String(n).padStart(2, '0')}/deck-${kind}.pptx`
export const deckName = (n, kind) => `IELTS Foundation ${kind === 'class' ? '' : 'Workbook '}Month ${Math.ceil(n / 12)} Lesson ${n}.pptx`

// Decks open inside the site in Microsoft's free PowerPoint viewer (Jasur chose this 30 Dec 2026). The viewer
// fetches the deck through a private link that stops working after 15 minutes.
export async function deckViewerUrl(n, kind) {
  const { data, error } = await supabase.storage.from('fcourse').createSignedUrl(deckPath(n, kind), 900)
  if (error || !data?.signedUrl) throw new Error(error?.message || 'try again')
  return `https://view.officeapps.live.com/op/embed.aspx?src=${encodeURIComponent(data.signedUrl)}`
}

// The full-screen deck window. Esc or Close shuts it; Download keeps the old way for PowerPoint itself.
export function DeckViewer({ deck, onClose }) {
  const [full, setFull] = useState(false)
  const box = useRef(null)
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape' && !document.fullscreenElement) onClose() }
    const onFs = () => setFull(Boolean(document.fullscreenElement))
    document.addEventListener('keydown', onKey)
    document.addEventListener('fullscreenchange', onFs)
    return () => { document.removeEventListener('keydown', onKey); document.removeEventListener('fullscreenchange', onFs) }
  }, [onClose])
  const toggleFull = () => (document.fullscreenElement ? document.exitFullscreen() : box.current?.requestFullscreen?.())
  return (
    <div ref={box} role="dialog" aria-modal="true" aria-label={deck.title} className="fixed inset-0 z-[80] flex flex-col bg-[#0f1a33]">
      {!full && (
        <div className="flex shrink-0 items-center gap-2 px-4 py-2.5 text-white">
          <b className="min-w-0 flex-1 truncate text-[16px]">{deck.title}</b>
          <button type="button" onClick={toggleFull} className="focus-ring h-10 rounded-[12px] bg-saffron px-4 text-[14px] font-extrabold text-onsaffron">Full screen</button>
          <button type="button" onClick={() => openDeck(deck.n, deck.kind).catch(() => {})} className="focus-ring h-10 rounded-[12px] border-2 border-white/40 px-4 text-[14px] font-extrabold text-white hover:bg-white/10">Download</button>
          <button type="button" onClick={onClose} className="focus-ring h-10 rounded-[12px] bg-white/10 px-4 text-[14px] font-extrabold text-white hover:bg-white/20">Close</button>
        </div>
      )}
      <iframe title={deck.title} src={deck.url} className="min-h-0 w-full flex-1 border-0 bg-black" allowFullScreen />
      {full && <button type="button" onClick={toggleFull} className="focus-ring absolute right-3 top-3 rounded-[10px] bg-black/50 px-3 py-1.5 text-[13px] font-bold text-white opacity-40 hover:opacity-100">Exit full screen</button>}
    </div>
  )
}

// Download a deck to open it in PowerPoint itself.
export async function openDeck(n, kind) {
  const name = deckName(n, kind)
  const { data, error } = await supabase.storage.from('fcourse').createSignedUrl(deckPath(n, kind), 900, { download: name })
  if (error || !data?.signedUrl) throw new Error(error?.message || 'try again')
  const a = document.createElement('a')
  a.href = data.signedUrl
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  return `Lesson ${n} (${kind === 'class' ? 'class' : 'Workbook'}) is downloading. Open it in PowerPoint and press F5.`
}

const monthOf = (n) => Math.min(3, Math.ceil(n / 12))

function Road({ now, pick, onPick }) {
  return (
    <div className="overflow-x-auto rounded-[20px] bg-[linear-gradient(120deg,#1b3f86,#2456b0_55%,#1d8f9c)] px-5 pb-4 pt-6 text-white">
      <div className="relative min-w-[640px]">
        <div className="absolute left-3 right-3 top-[15px] h-[5px] rounded-full bg-white/25" aria-hidden="true" />
        {now > 1 && <div className="absolute left-3 top-[15px] h-[5px] rounded-full bg-saffron" style={{ width: `calc((100% - 24px) * ${(Math.min(now, 36) - 1) / 35})` }} aria-hidden="true" />}
        <ol className="relative flex justify-between">
          {Array.from({ length: 36 }, (_, i) => i + 1).map((n) => {
            const done = now && n < now, here = n === now, sel = n === pick
            return (
              <li key={n} className="flex w-6 flex-col items-center">
                <button type="button" onClick={() => onPick(n)} aria-label={`Lesson ${n}${here ? ', today' : ''}`} aria-pressed={sel}
                  className={`focus-ring flex items-center justify-center rounded-full font-extrabold transition-transform ${here ? 'h-[34px] w-[34px] bg-saffron text-[13px] text-onsaffron' : `h-6 w-6 text-[10px] ${done ? 'bg-white text-brass' : 'border-2 border-white/60 bg-transparent text-white'}`} ${sel && !here ? 'scale-125 ring-2 ring-saffron' : ''}`}>
                  {n % 6 === 0 || n === 1 || here || sel ? n : ''}
                </button>
              </li>
            )
          })}
        </ol>
        <div className="relative mt-3 h-5 text-[13px] font-bold text-white/80">
          {[1, 13, 25].map((n, i) => (
            <span key={n} className="absolute flex items-center gap-1.5 whitespace-nowrap" style={{ left: `calc(12px + (100% - 24px) * ${(n - 1) / 35} - 6px)` }}>
              <i className="h-3 w-[3px] rounded-full bg-white/60" aria-hidden="true" />Month {i + 1}
            </span>
          ))}
        </div>
      </div>
    </div>
  )
}

/*
 * The lesson's real first slide in the big box (Jasur, 1 Jan 2027: "make the first slide of the lesson in that big
 * square"). The deck runs in a sandboxed frame with its own origin: it cannot read the site's storage, so it always
 * shows slide 1, and it cannot be clicked. The whole box is one button that opens the deck.
 */
function DeckCover({ n, onOpen, busy, children }) {
  const [url, setUrl] = useState('')
  const [shown, setShown] = useState(false)
  useEffect(() => {
    let off = false
    let made = ''
    setUrl('')
    setShown(false)
    classDeckHtml(n).then(
      (html) => {
        if (off) return
        // Hide the deck's own bars in the small picture.
        const quiet = '<style>#bar,#nav,#sws{display:none!important}</style>'
        made = URL.createObjectURL(new Blob([html.replace(/<\/head>/i, `${quiet}</head>`)], { type: 'text/html;charset=utf-8' }))
        setUrl(made)
      },
      () => {}
    )
    return () => {
      off = true
      if (made) URL.revokeObjectURL(made)
    }
  }, [n])
  return (
    <button type="button" onClick={onOpen} disabled={busy} aria-label={`Open the lesson ${n} class deck`}
      className="focus-ring group relative block aspect-video w-full overflow-hidden rounded-[28px] bg-[#13244d] text-left text-white shadow-[0_18px_40px_rgba(19,36,77,.28)]">
      {children}
      {url && (
        <iframe key={url} src={url} title={`Lesson ${n}, first slide`} sandbox="allow-scripts" tabIndex={-1} aria-hidden="true" onLoad={() => setShown(true)}
          className={`pointer-events-none absolute inset-0 h-full w-full border-0 transition-opacity duration-500 ${shown ? 'opacity-100' : 'opacity-0'}`} />
      )}
      <span className="pointer-events-none absolute inset-0 rounded-[28px] ring-0 ring-saffron transition-[box-shadow] group-hover:ring-4" aria-hidden="true" />
      <span className="pointer-events-none absolute bottom-4 right-4 rounded-[12px] bg-[#13244d]/85 px-4 py-2 text-[15px] font-extrabold text-white opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
        {busy ? 'Opening…' : 'Press to show it to the class'}
      </span>
    </button>
  )
}

export default function LessonDecks({ groupId }) {
  const [now, setNow] = useState(null) // the group's lesson today, 0 when its course has not started
  const [pick, setPick] = useState(1)
  const [have, setHave] = useState(null)
  const [busy, setBusy] = useState('')
  const [msg, setMsg] = useState('')
  const month = monthOf(pick)

  useEffect(() => {
    if (!groupId) return
    let off = false
    setNow(null)
    courseState(groupId).then((st) => {
      if (off) return
      const n = st?.started_at || st?.lesson_now ? Number(st.lesson_now) || 1 : 0
      setNow(n)
      setPick(n || 1)
    }, () => !off && (setNow(0), setPick(1)))
    return () => { off = true }
  }, [groupId])

  useEffect(() => {
    let off = false
    setHave(null)
    const lessons = Array.from({ length: 12 }, (_, i) => (month - 1) * 12 + i + 1)
    Promise.all(lessons.map((n) => supabase.storage.from('fcourse').list(`lesson-${String(n).padStart(2, '0')}`, { limit: 100 }).then(({ data }) => [n, data || []], () => [n, []])))
      .then((all) => {
        if (off) return
        const h = {}
        all.forEach(([n, files]) => files.forEach((f) => { const m = /^deck-(class|workbook)\.(pptx|html)$/.exec(f.name); if (m) { h[`${n}:${m[1]}`] = true; if (m[2] === 'html') h[`${n}:classhtml`] = true } }))
        setHave(h)
      })
    return () => { off = true }
  }, [month])

  const [viewer, setViewer] = useState(null)
  const open = async (n, kind) => {
    setBusy(`${n}:${kind}`); setMsg('')
    if (kind === 'class' && have?.[`${n}:classhtml`]) { // the HTML class screen opens inside the site (keys F, W, M work there)
      const r = await openClassDeck(n)
      setMsg(r.ok ? '' : `Could not open lesson ${n}: ${r.message}`)
      setBusy('')
      return
    }
    try { setViewer({ n, kind, url: await deckViewerUrl(n, kind), title: `Lesson ${n}, ${kind === 'class' ? 'class deck' : 'Workbook deck'}` }) } catch (e) { setMsg(`Could not open lesson ${n}: ${e.message}`) }
    setBusy('')
  }

  const status = (n) => (!now ? '' : n === now ? 'Today' : n < now ? 'Done' : `In ${n - now} lesson${n - now === 1 ? '' : 's'}`)
  const lessons = Array.from({ length: 12 }, (_, i) => (month - 1) * 12 + i + 1)
  const deckBtn = (n, kind, text, main) => (have && !have[`${n}:${kind}`]
    ? <span className={`flex items-center justify-center rounded-[14px] border border-dashed font-bold ${main ? 'h-12 border-white/40 px-4 text-[14px] text-white/70' : 'h-12 border-white/30 px-4 text-[14px] text-white/60'}`}>{text} is not uploaded</span>
    : <button type="button" disabled={!have || Boolean(busy)} onClick={() => open(n, kind)}
        className={`focus-ring h-12 rounded-[14px] px-5 text-[16px] font-extrabold disabled:opacity-60 ${main ? 'bg-saffron text-onsaffron' : 'border-2 border-white/70 text-white hover:bg-white/10'}`}>
        {busy === `${n}:${kind}` ? 'Opening…' : `Show the ${text.toLowerCase()}`}
      </button>)

  return (
    <div className="flex flex-col gap-5">
      <Road now={now} pick={pick} onPick={setPick} />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        {/* The chosen lesson as the first slide of its deck, the way the class will see it on the board. */}
        <section aria-label={`Lesson ${pick}`} className="flex flex-col gap-4">
          {have?.[`${pick}:classhtml`] ? (
            <DeckCover n={pick} onOpen={() => open(pick, 'class')} busy={Boolean(busy)}>
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_85%_15%,rgba(29,143,156,.55),transparent_45%),radial-gradient(circle_at_10%_100%,rgba(36,86,176,.9),transparent_55%)]" aria-hidden="true" />
            <svg className="absolute bottom-0 left-0 w-full text-white/10" viewBox="0 0 400 60" preserveAspectRatio="none" aria-hidden="true"><path d="M0 60 L0 38 Q60 10 120 30 T240 26 T400 18 L400 60 Z" fill="currentColor" /></svg>
            <div className="relative flex h-full flex-col justify-between p-6 sm:p-9">
              <div className="flex items-start justify-between gap-4">
                <span className="text-[15px] font-bold text-white/80">IELTS Foundation, month {month}</span>
                {status(pick) && <span className={`rounded-[10px] px-3 py-1 text-[14px] font-extrabold ${pick === now ? 'bg-saffron text-onsaffron' : 'bg-white/15 text-white'}`}>{status(pick)}</span>}
              </div>
              <div>
                <p className="text-[18px] font-bold text-white/75">Lesson</p>
                <b className="block font-brand text-[clamp(64px,11vw,132px)] font-semibold leading-[0.9] tracking-tight">{pick}</b>
                <p className="mt-2 text-[15px] font-semibold text-white/70">of 36</p>
              </div>
            </div>
            </DeckCover>
          ) : (
            <div className="relative aspect-video w-full overflow-hidden rounded-[28px] bg-[#13244d] text-white shadow-[0_18px_40px_rgba(19,36,77,.28)]">
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_85%_15%,rgba(29,143,156,.55),transparent_45%),radial-gradient(circle_at_10%_100%,rgba(36,86,176,.9),transparent_55%)]" aria-hidden="true" />
            <svg className="absolute bottom-0 left-0 w-full text-white/10" viewBox="0 0 400 60" preserveAspectRatio="none" aria-hidden="true"><path d="M0 60 L0 38 Q60 10 120 30 T240 26 T400 18 L400 60 Z" fill="currentColor" /></svg>
            <div className="relative flex h-full flex-col justify-between p-6 sm:p-9">
              <div className="flex items-start justify-between gap-4">
                <span className="text-[15px] font-bold text-white/80">IELTS Foundation, month {month}</span>
                {status(pick) && <span className={`rounded-[10px] px-3 py-1 text-[14px] font-extrabold ${pick === now ? 'bg-saffron text-onsaffron' : 'bg-white/15 text-white'}`}>{status(pick)}</span>}
              </div>
              <div>
                <p className="text-[18px] font-bold text-white/75">Lesson</p>
                <b className="block font-brand text-[clamp(64px,11vw,132px)] font-semibold leading-[0.9] tracking-tight">{pick}</b>
                <p className="mt-2 text-[15px] font-semibold text-white/70">of 36</p>
              </div>
            </div>
            </div>
          )}
          <div className="flex flex-wrap gap-3 rounded-[20px] bg-[#13244d] p-3">
            {deckBtn(pick, 'class', 'Class deck', true)}
          </div>
          {msg && <p className="text-[14px] font-extrabold text-paper">{msg}</p>}
        </section>

        {/* The month as a timeline: the lessons really are a sequence, so they read top to bottom. */}
        <section aria-label="This month" className="flex flex-col rounded-[20px] border border-line bg-panel p-4">
          <div className="mb-3 flex gap-1 rounded-[14px] bg-panel-2 p-1" role="tablist" aria-label="Month">
            {[1, 2, 3].map((m) => (
              <button key={m} type="button" role="tab" aria-selected={month === m} onClick={() => setPick(now && monthOf(now) === m ? now : (m - 1) * 12 + 1)}
                className={`focus-ring h-9 flex-1 rounded-[10px] text-[14px] font-extrabold ${month === m ? 'bg-brass text-onbrass' : 'text-paper-dim hover:text-paper'}`}>Month {m}</button>
            ))}
          </div>
          <ol className="relative flex flex-col">
            <span className="absolute bottom-4 left-[15px] top-4 w-[3px] rounded-full bg-line" aria-hidden="true" />
            {lessons.map((n) => {
              const here = n === now, done = now && n < now, sel = n === pick
              return (
                <li key={n}>
                  <button type="button" onClick={() => setPick(n)} aria-current={sel ? 'true' : undefined}
                    className={`focus-ring relative flex w-full items-center gap-3 rounded-[12px] py-2 pl-0 pr-2 text-left ${sel ? 'bg-panel-2' : 'hover:bg-panel-2'}`}>
                    <span className={`relative z-10 flex h-[33px] w-[33px] shrink-0 items-center justify-center rounded-full text-[13px] font-extrabold ${here ? 'bg-saffron text-onsaffron' : done ? 'bg-brass text-onbrass' : 'border-2 border-line bg-panel text-paper-dim'}`}>{n}</span>
                    <span className={`flex-1 text-[15px] font-extrabold ${done && !sel ? 'text-paper-dim' : 'text-paper'}`}>Lesson {n}</span>
                    <span className={`text-[13px] font-bold ${here ? 'text-saffron' : done ? 'text-reading' : 'text-mist'}`}>{status(n)}</span>
                  </button>
                </li>
              )
            })}
          </ol>
        </section>
      </div>
      <p className="text-[14px] font-semibold text-mist">
        {now == null ? 'Finding where this group is…' : now ? `This group is on lesson ${now} today. Press any lesson on the road or in the list to open its decks.` : 'This group has not started the Foundation course yet. Press any lesson to open its decks.'}
      </p>
      {viewer && <DeckViewer deck={viewer} onClose={() => setViewer(null)} />}
    </div>
  )
}
