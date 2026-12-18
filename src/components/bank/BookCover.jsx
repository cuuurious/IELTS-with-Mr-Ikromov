import { useState } from 'react'
import { difficultyOf, peekPage, shortTitle } from '../../lib/pageBank'
import { qtypeLabel } from '../../lib/questionTypes'

/*
 * Shared look for the Practice Bank and the page picker (2026-11-05):
 * book-cover cards for each set, and one page row with its marks
 * (given to the group, easy / medium / hard) and a quick peek at the
 * passage's first lines.
 */

// Fixed deep shades (the theme's skill colours turn pastel in dark mode).
export const COVER = {
  reading: { shades: ['#13807c', '#0e6a73', '#1b7f62', '#176a8a'] },
  listening: { shades: ['#1f4e8c', '#2a5fa8', '#1d6a9a', '#38428f'] },
  writing: { shades: ['#9a5b12', '#b8641a', '#8a4d1f', '#a8702a'] },
  speaking: { shades: ['#6a3f99', '#7b4bb0', '#5a3685', '#83509e'] },
  workshop: { shades: ['#2f7d4f', '#3a8a5a', '#276b45', '#3f7f3a'] }, // Grammar
}
export const skillShade = (skill, i = 0) => {
  const c = COVER[skill] || COVER.reading
  return c.shades[i % c.shades.length]
}

const CODES = {
  tfng: 'T / F / NG',
  ynng: 'Y / N / NG',
  matching_headings: 'Headings',
  note_completion: 'Notes',
  mcq_multi: 'Choose 2–3',
  mcq_single: 'A  B  C  D',
  flow_chart: 'Flow-chart',
  matching_features: 'Features',
  sentence_completion: 'Sentences',
  matching_sentence_endings: 'Endings',
  short_answer: 'Short answers',
  summary_completion: 'Summary',
  table_completion: 'Table',
  matching_info: 'Which para?',
}

// Big short name on a cover: "Part 2", "T / F / NG", "Summary + list".
export function coverCode(name, types) {
  if (/^Speaking Tests · Full/.test(name)) return 'Full test'
  if (/^Speaking Topics · Parts 2 & 3/.test(name)) return 'Parts 2+3'
  const part = /Part\s*(\d)/i.exec(name)
  if (part) return `Part ${part[1]}`
  if (/word list/i.test(name)) return 'Summary + list'
  if (/^Writing Task 1/.test(name)) {
    const t1 = { 'change charts': 'Change', 'comparative graphs': 'Compare', 'mixed graphs': 'Mixed', maps: 'Maps', processes: 'Process' }[name.split(' · ').pop().toLowerCase()]
    if (t1) return t1
  }
  const essay = { 'agree or disagree': 'Agree?', 'discuss both views': 'Both views', 'positive or negative': '+ or −', 'advantages & disadvantages': 'Pros & cons', 'problems & solutions': 'Problems', 'two-part questions': 'Two-part' }[name.split(' · ').pop().toLowerCase()]
  if (essay) return essay
  const list = [...(types || [])]
  if (list.length === 1 && CODES[list[0]]) return CODES[list[0]]
  const tail = name.split(' · ').pop()
  return tail.length > 14 ? tail.split(/\s+/).map((w) => w[0]).join('').slice(0, 4).toUpperCase() : tail
}

// Grammar books (2026-11-18): the cover shows "Lessons 1–7", the line under it the theme.
const GRAMMAR_PARTS = {
  'Lessons 1–7': 'Tenses and verb forms',
  'Lessons 8–14': 'Modals, passive, conditionals and wishes',
  'Lessons 15–20': 'Clauses, reported speech and emphasis',
  'Lessons 21–30': 'Nouns, articles, adjectives, prepositions and review',
}

// Vocabulary books (2026-11-23): 20 units each, two covers per book.
const VOCAB_PARTS = {
  'Units 1–10': 'Growing up to Reaching for the skies',
  'Units 11–20': 'Design and innovation to The arts',
}
const VOCAB_ADV_PARTS = {
  'Units 1–10': 'Human nature to Rocket science',
  'Units 11–20': 'Progress to A matter of taste',
}

// "Thematic Reading · Note Completion" → { book, short }; listening parts
// get "Questions 11–20" underneath.
export function splitSet(name) {
  const cut = name.indexOf(' · ')
  const book = cut > 0 ? name.slice(0, cut) : ''
  const short = cut > 0 ? name.slice(cut + 3) : name
  const part = /Part\s*(\d)/i.exec(name)
  if (book === 'Full Reading Tests') return { book, short, subtitle: '3 passages · 40 questions · 60 min' }
  if (book === 'Intensive IELTS') return { book, short, subtitle: '40 questions · checked on the site' }
  if (book === 'Full Listening Tests') return { book, short, subtitle: '4 parts · 40 questions · 30 min' }
  if (book === 'Speaking Tests') {
    const sp = { 'Full tests': 'Parts 1, 2 and 3 · 11–14 min', 'Part 1': 'Familiar topics · 4–5 min', 'Part 2': 'Cue card · 3–4 min', 'Part 3': 'Discussion · 4–5 min' }[short]
    return { book, short, subtitle: sp || short }
  }
  if (book === 'Speaking Topics') {
    const sp = { 'Parts 2 & 3': 'Cue card + discussion · 8–9 min', 'Part 1': 'Familiar topics · 4–5 min', 'Part 2': 'Cue card · 3–4 min', 'Part 3': 'Discussion · 4–5 min' }[short]
    return { book, short, subtitle: sp || short }
  }
  if (book === 'Grammar') return { book, short, subtitle: GRAMMAR_PARTS[short] || short }
  if (book === 'Vocabulary for IELTS') return { book, short, subtitle: VOCAB_PARTS[short] || short }
  if (book === 'Vocabulary for IELTS Advanced') return { book, short, subtitle: VOCAB_ADV_PARTS[short] || short }
  if (book === 'Shadowing Studio') return { book, short, subtitle: 'Film, TV and speech clips · record and compare' }
  if (book === 'Task 1 Lessons') return { book, short, subtitle: 'Charts, maps and processes, step by step' }
  if (book === 'Task 2 Lessons') return { book, short, subtitle: 'Essay types, planning, introductions and more' }
  if (book === 'Writing Task 1') return { book, short, subtitle: `${short} · 20 min · 150 words` }
  return { book, short, subtitle: part ? `Questions ${(part[1] - 1) * 10 + 1}–${part[1] * 10}` : short }
}

export function BookCoverCard({ name, types, count, skill, index, onClick, unit, footer, compact = false }) {
  const { subtitle } = splitSet(name)
  if (!unit && skill === 'writing') unit = /^Task [12] Lessons/.test(name) ? 'lessons' : /^Writing Task 1/.test(name) ? 'reports' : 'essays'
  if (!unit && skill === 'workshop') unit = /^Vocabulary/.test(name) ? 'units' : 'lessons'
  if (!unit && /^Shadowing Studio/.test(name)) unit = 'videos'
  if (!unit && (/^Full (Reading|Listening) Tests/.test(name) || skill === 'speaking')) unit = 'tests'
  return (
    <button
      type="button"
      onClick={onClick}
      className="focus-ring flex flex-col overflow-hidden rounded-[20px] border border-line bg-panel text-left transition hover:-translate-y-0.5 hover:shadow-md"
    >
      <span className={`relative flex items-end overflow-hidden px-4 ${compact ? 'h-[64px] pb-2.5' : 'h-[92px] pb-3'}`} style={{ backgroundColor: skillShade(skill, index) }}>
        <span aria-hidden="true" className="absolute inset-y-0 left-0 w-2 bg-black/15" />
        <span aria-hidden="true" className={`absolute -right-3 font-brand font-semibold leading-none text-white/10 ${compact ? '-top-3 text-[60px]' : '-top-5 text-[84px]'}`}>{count}</span>
        <span className={`relative font-brand font-semibold leading-none text-white ${compact ? 'text-[18px]' : 'text-[22px]'}`}>{coverCode(name, types)}</span>
      </span>
      <span className={`flex flex-1 flex-col gap-1.5 ${compact ? 'px-3.5 py-3' : 'p-4'}`}>
        <span className={`font-extrabold leading-snug text-paper ${compact ? 'text-[13px]' : 'text-[15px]'}`}>{subtitle}</span>
        <span className="mt-auto flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] font-bold text-mist">
          <span>
            {count} {(() => {
              const u = unit || (skill === 'listening' ? 'tests' : 'pages')
              return count === 1 ? u.replace(/s$/, '') : u
            })()}
          </span>
          {footer}
        </span>
      </span>
    </button>
  )
}

/*
 * One page in a list. `checked`/`onToggle` for picking; `given` is a list
 * of { key, label, cls } badges; `stat` the page's { tries, avg }.
 */
export function PageRow({ page, checked, onToggle, given = [], stat, showType = false, actions = null, onReport = null }) {
  const [peek, setPeek] = useState(null) // null | 'loading' | { title, sub, text }
  const diff = difficultyOf(stat)
  const togglePeek = async (e) => {
    e.preventDefault()
    e.stopPropagation()
    if (peek) return setPeek(null)
    setPeek('loading')
    setPeek((await peekPage(page.url)) || { title: '', sub: '', text: 'Could not open this page.' })
  }
  return (
    <li className={`min-w-0 rounded-[14px] ${checked ? 'bg-brass/10 ring-1 ring-brass/50' : 'bg-panel'}`}>
      <label className="flex cursor-pointer items-center gap-3 px-3 py-2">
        {onToggle && <input type="checkbox" checked={checked} onChange={onToggle} className="h-4 w-4 shrink-0 accent-brass" aria-label={`Select ${page.title}`} />}
        <span className="w-8 shrink-0 text-[13px] font-extrabold text-mist">{page.position ?? ''}</span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-extrabold text-paper">{shortTitle(page.title)}</span>
          {showType && page.question_type && <span className="block truncate text-[11px] font-bold text-mist">{qtypeLabel(page.question_type)} · {splitSet(page.collection || '').book}</span>}
          {!showType && page.topic && <span className="block truncate text-[11px] font-bold text-mist">{page.topic}</span>}
        </span>
        {stat?.favs > 0 && (
          <span className="shrink-0 text-[11px] font-extrabold text-amber" title={`${stat.favs} student${stat.favs === 1 ? '' : 's'} starred it`}>
            ★ {stat.favs}
          </span>
        )}
        {diff && (
          <span className={`shrink-0 rounded-lg px-1.5 py-0.5 text-[11px] font-extrabold ${diff.cls}`} title={`${stat.tries} first tries · average ${stat.avg}%`}>
            {diff.label}
          </span>
        )}
        {given.length > 0 && (
          <span className="flex shrink-0 gap-1">
            {given.slice(0, 4).map((g) => (
              <span key={g.key} className={`grid h-6 min-w-6 place-items-center rounded-lg px-1 text-[11px] font-extrabold ${g.cls}`} title={g.title}>
                {g.label}
              </span>
            ))}
          </span>
        )}
        <button
          type="button"
          onClick={togglePeek}
          aria-expanded={Boolean(peek)}
          className="focus-ring shrink-0 rounded-[10px] px-2 py-1 text-[12px] font-extrabold text-mist hover:bg-panel-2 hover:text-paper"
          title="See the first lines"
        >
          {peek ? 'Hide' : 'Peek'}
        </button>
        {onReport && stat?.tries > 0 && (
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault()
              e.stopPropagation()
              onReport(page)
            }}
            className="focus-ring shrink-0 rounded-[10px] px-2 py-1 text-[12px] font-extrabold text-paper-dim hover:bg-panel-2 hover:text-paper"
            title={`${stat.tries} first tries`}
          >
            Report
          </button>
        )}
        {actions}
      </label>
      {peek && (
        <div className="border-t border-line px-4 py-3 text-[13px] leading-relaxed text-paper-dim">
          {peek === 'loading' ? (
            'Opening…'
          ) : (
            <>
              {peek.title && <p className="font-extrabold text-paper">{peek.title}</p>}
              {peek.sub && <p className="text-xs italic text-mist">{peek.sub}</p>}
              {peek.img && <img src={peek.img} alt="" className="mt-2 max-h-[220px] w-auto max-w-full rounded-[12px] border border-line bg-white" />}
              <p className="mt-1">{peek.text}{peek.text?.length >= 260 ? '…' : ''}</p>
            </>
          )}
        </div>
      )}
    </li>
  )
}
