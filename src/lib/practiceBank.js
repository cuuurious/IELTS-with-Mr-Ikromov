import { supabase } from './supabaseClient'
import { REPEATED_PAGES } from './pageBank'

/*
 * PRACTICE BANK (29 Dec 2026, Mavluda's Practice Bank pack, migration_175).
 * Six boxes after login. The items are the bank's own pages (materials rows), read through the
 * practice_items view; "done" comes from practice_my_results() (a saved result for the page or a
 * finished AI check), never from a button.
 */

export const BOXES = [
  {
    key: 'reading', label: 'Reading', unit: 'pages', tone: 'reading', icon: 'book',
    blurb: 'Full tests, single passages, or one question type at a time.',
    sub: 'Three ways in. Do a whole test, one passage, or train the one question type that costs you marks.',
    sections: [
      { title: 'Practice', note: 'Real exam style', groups: [
        { key: 'full', label: 'Full practice', unit: 'tests', icon: 'clip', blurb: 'Three passages, 40 questions, 60 minutes, like the real test.', match: (k) => k === 'full' },
        { key: 'passage', label: 'By passage', unit: 'passages', icon: 'book', blurb: 'One passage at a time, with its Workshop built in. Passage 1, 2 or 3.', match: (k) => k === 'passage' },
        { key: 'type', label: 'By question type', unit: 'pages', icon: 'q', blurb: '14 question types. Train only the one you lose marks on.', match: (k) => k.startsWith('type:'), jump: 'types' },
      ] },
      { id: 'types', title: 'By question type', note: 'Pick the type you lose marks on', byKind: 'type:', unit: 'pages', icon: 'q' },
    ],
  },
  {
    key: 'listening', label: 'Listening', unit: 'tests', tone: 'listening', icon: 'ear',
    blurb: 'Full tests and part-by-part practice, with the script after you finish.',
    sub: 'Whole tests or one part at a time. The audio plays once, like the exam, and the script opens when you finish.',
    sections: [
      { title: 'Practice', note: 'Real exam style', groups: [
        { key: 'full', label: 'Full tests', unit: 'tests', icon: 'ear', blurb: 'All four parts, 40 questions, about 30 minutes.', match: (k) => k === 'full' },
        { key: 'part1', label: 'Part 1', unit: 'tests', icon: 'ear', blurb: 'A conversation about everyday life. Notes and forms.', match: (k) => k === 'part1' },
        { key: 'part2', label: 'Part 2', unit: 'tests', icon: 'ear', blurb: 'One speaker about a place or an event. Maps and choices.', match: (k) => k === 'part2' },
        { key: 'part3', label: 'Part 3', unit: 'tests', icon: 'ear', blurb: 'Students and a tutor talk about a study task.', match: (k) => k === 'part3' },
        { key: 'part4', label: 'Part 4', unit: 'tests', icon: 'ear', blurb: 'A short academic lecture. Note completion.', match: (k) => k === 'part4' },
      ] },
    ],
  },
  {
    key: 'writing', label: 'Writing', unit: 'pages', tone: 'writing', icon: 'pen',
    blurb: 'Learn the method, practise on a graph you have not done, then sit a mock.',
    sub: 'Learn the method first, then practise on a graph or essay question you have not done yet, then sit a full mock.',
    sections: [
      { title: 'Practice', note: 'Every try shows a question you have not done', groups: [
        { key: 'mock', label: 'Full writing mock', unit: 'mock tests', icon: 'clip', blurb: 'A Task 1 and a Task 2 you have not done, one 60-minute clock, an AI band for each and one mock band.', mock: true, minutes: '60' },
        { key: 't1', label: 'Task 1 practice', unit: 'graphs', icon: 'chart', blurb: 'A new graph each time. The ones you did are marked, so you never repeat by accident.', match: (k) => k.startsWith('t1:'), graphs: true },
        { key: 't2', label: 'Task 2 practice', unit: 'questions', icon: 'pen', blurb: 'A new essay question each time, with a model answer after you submit.', match: (k) => k.startsWith('t2:'), graphs: true },
      ] },
      { title: 'Task 1 by type', note: 'Five kinds of Task 1', byKind: 't1:', unit: 'graphs', icon: 'chart', graphs: true },
      { title: 'Task 2 by type', note: 'Six kinds of essay question', byKind: 't2:', unit: 'questions', icon: 'pen', graphs: true },
      { title: 'Learn the method', note: 'Lessons before practice', groups: [
        { key: 't1lesson', label: 'Task 1 lessons', unit: 'lessons', icon: 'chart', blurb: 'Charts, tables, maps and processes. Sentence patterns, then a full report.', match: (k) => k === 't1lesson' },
        { key: 't2lesson', label: 'Task 2 lessons', unit: 'lessons', icon: 'pen', blurb: 'Opinion, discussion, problem-solution and two-part essays with models.', match: (k) => k === 't2lesson' },
        { key: 'lab', label: 'Sentence Lab', unit: 'drills', icon: 'lines', blurb: 'Short drills: linking words, paragraphs and sentence upgrades.', match: (k) => k === 'lab' },
      ] },
    ],
  },
  {
    key: 'speaking', label: 'Speaking', unit: 'topics and tests', tone: 'speaking', icon: 'mic',
    blurb: 'Parts, full tests, the speaking spinner and the Shadowing lab.',
    sub: 'Practise one part or a whole test, then shadow real speakers. Each AI check costs one of your daily stars.',
    sections: [
      { title: 'By part', note: 'One part at a time', groups: [
        { key: 'part1', label: 'Part 1', unit: 'topics', icon: 'mic', blurb: 'Short questions about you, your home and your life.', match: (k) => k === 'part1' },
        { key: 'part2', label: 'Part 2', unit: 'cue cards', icon: 'mic', blurb: 'Talk for one to two minutes about a cue card.', match: (k) => k === 'part2' },
        { key: 'part3', label: 'Part 3', unit: 'topics', icon: 'mic', blurb: 'Discuss bigger ideas with reasons and examples.', match: (k) => k === 'part3' },
      ] },
      { title: 'More', note: 'Whole tests and extra practice', groups: [
        { key: 'smock', label: 'Full speaking mock', unit: 'minutes', icon: 'clip', blurb: 'The examiner reads every question. Parts 1, 2 and 3 you have not done, one AI band for the whole test.', mock: true, minutes: '14' },
        { key: 'full', label: 'Full speaking tests', unit: 'tests', icon: 'clip', blurb: 'Parts 1, 2 and 3 in one sitting, like the real test.', match: (k) => k === 'full' },
        { key: 'spinner', label: 'Speaking spinner', unit: '', icon: 'spin', blurb: 'Spin for a random Part 1, 2 or 3 question and answer it on the clock.', spinner: true },
        { key: 'shadowing', label: 'Shadowing lab', unit: 'lessons', icon: 'play', blurb: 'Watch, listen and repeat after real speakers.', match: (k) => k === 'shadowing' },
      ] },
    ],
  },
  {
    key: 'vocabulary', label: 'Vocabulary', unit: 'units', tone: 'amber', icon: 'note',
    blurb: 'Topic words by unit, advanced words and collocations.',
    sub: 'Topic words unit by unit, then advanced words. A unit is done when you finish every exercise.',
    sections: [
      { title: 'Units', note: 'In order, or jump to a topic', groups: [
        { key: 'ielts', label: 'Vocabulary for IELTS', unit: 'units', icon: 'note', blurb: 'Twenty topic units with exercises.', match: (k) => k === 'ielts' },
        { key: 'advanced', label: 'Advanced vocabulary', unit: 'units', icon: 'note', blurb: 'Twenty units of higher-level words.', match: (k) => k === 'advanced' },
        { key: 'colloc', label: 'Collocations in 10 minutes', unit: '', icon: 'lines', blurb: 'Short daily collocation drills.', soon: 'Soon' },
        { key: 'inuse', label: 'Vocabulary in Use', unit: '', icon: 'book', blurb: 'Units from Vocabulary in Use.', soon: 'Soon' },
      ] },
    ],
  },
  {
    key: 'grammar', label: 'Grammar', unit: 'lessons', tone: 'brass', icon: 'lines',
    blurb: 'Tenses to inversion. Do them in order, or jump to your weak point.',
    sub: 'Thirty lessons from tenses to review. A lesson is done when you finish every exercise.',
    sections: [
      { title: 'Lessons', note: 'Do them in order, or pick a category', groups: [
        { key: 'lesson', label: 'Lesson 1 to 30', unit: 'lessons', icon: 'lines', blurb: 'Tenses, modals, passive, conditionals, clauses and more.', match: (k) => k === 'lesson', categories: true },
        { key: 'review', label: 'Exercises and review', unit: '', icon: 'clip', blurb: 'Mixed exercises across all lessons.', soon: 'Soon' },
      ] },
    ],
  },
]

// Grammar categories by lesson number (design 10).
export const GRAMMAR_CATS = [
  ['Tenses', [1, 2, 3, 4]],
  ['Verb forms', [5, 6, 7]],
  ['Modals', [8, 9, 10]],
  ['Passive and conditionals', [11, 12, 13, 14]],
  ['Clauses and reported speech', [15, 16, 17, 18, 19, 20]],
  ['Nouns, articles and pronouns', [21, 22, 26, 27]],
  ['Words and sentences', [23, 24, 25, 28, 29, 30]],
]

// Nice names for the kinds stored as 'type:…', 't1:…', 't2:…'.
const TYPE_NAMES = {
  'Which Paragraph': 'Which paragraph (matching information)',
  'Sentence Endings': 'Matching sentence endings',
  'Choose Two / Three Answers': 'Choose two or three answers',
  'Short Answer': 'Short answer questions',
  'Summary Completion (no list)': 'Summary completion',
  'Summary Completion (word list)': 'Summary completion',
  'Advantages & disadvantages': 'Advantages and disadvantages',
  'Problems & solutions': 'Problems and solutions',
}
const sentenceCase = (s) => (/ \/ /.test(s) ? s : s.charAt(0) + s.slice(1).toLowerCase())
export const kindName = (kind) => {
  const raw = kind.includes(':') ? kind.split(':').slice(1).join(':') : kind
  return sentenceCase(TYPE_NAMES[raw] || raw)
}
// Order of the cards in each "by type" section (designs 05 and 07).
export const TYPE_ORDER = [
  'True / False / Not Given', 'Yes / No / Not Given', 'Matching headings', 'Which paragraph (matching information)', 'Matching features',
  'Matching sentence endings', 'Multiple choice', 'Choose two or three answers', 'Note completion', 'Sentence completion', 'Summary completion',
  'Short answer questions', 'Table completion', 'Flow-chart completion',
  'Change charts', 'Comparative graphs', 'Mixed graphs', 'Maps', 'Processes',
  'Agree or disagree', 'Discuss both views', 'Positive or negative', 'Problems and solutions', 'Two-part questions', 'Advantages and disadvantages',
]
const TYPE_BLURB = {
  'Change charts': 'Line graphs and charts that change over time.',
  'Comparative graphs': 'Bar charts, tables and graphs that compare.',
  'Mixed graphs': 'Two charts in one task.',
  Maps: 'Two maps or plans: what changed.',
  Processes: 'Process diagrams, step by step.',
  'Agree or disagree': 'Give your opinion and support it.',
  'Discuss both views': 'Both views, then your own.',
  'Positive or negative': 'Is this development good or bad?',
  'Problems & solutions': 'Causes, effects and ways to fix.',
  'Problems and solutions': 'Causes, effects and ways to fix.',
  'Advantages and disadvantages': 'Weigh both sides.',
  'Two-part questions': 'Two questions, two answers.',
  'Advantages & disadvantages': 'Weigh both sides.',
}
export const kindBlurb = (kind) => TYPE_BLURB[kind.split(':').slice(1).join(':')] || TYPE_BLURB[kindName(kind)] || ''

export async function loadBank() {
  const items = []
  for (let from = 0; from < 5000; from += 1000) {
    const { data, error } = await supabase.from('practice_items').select('id, url, title, question_type, collection, position, box, kind')
      .order('collection').order('position').range(from, from + 999)
    if (error) throw error
    items.push(...(data || []).filter((i) => !REPEATED_PAGES.has(i.url))) // Jasur 29 Dec: hide one of each repeated Listening pair
    if (!data || data.length < 1000) break
  }
  const [res, lev, home] = await Promise.all([
    supabase.rpc('practice_my_results'),
    supabase.rpc('practice_levels'),
    supabase.rpc('practice_home'),
  ])
  if (res.error) throw res.error
  items.sort((a, b) => a.collection.localeCompare(b.collection) || (a.position ?? 0) - (b.position ?? 0))
  const results = Object.fromEntries((res.data || []).map((r) => [r.material_id, r]))
  const levels = Object.fromEntries((lev.data || []).map((r) => [r.material_id, r]))
  return { items, results, levels, last: home.data?.last || null, stars: home.data?.stars || null }
}

export const markOpened = (id) => supabase.rpc('practice_open', { p_material: id }).then(() => {}, () => {})

export function levelOf(stat) {
  if (!stat || stat.tries < 3) return null
  if (stat.avg_pct >= 75) return 'Easy'
  if (stat.avg_pct >= 55) return 'Medium'
  return 'Hard'
}

// Short title without the book prefix ("Passage 1 · 3: …" stays readable).
export const cleanTitle = (t = '') => String(t).replace(/^(mr\.?\s*ikromov'?s ielts|ielts with mr\.? ikromov)\s*[·—–-]\s*/i, '').trim()
/** Full Reading tests never show their passage names (Jasur, 30 Dec): "Test 7: A · B · C" becomes "Reading Test 7". */
export const shownTitle = (i) => { const c = cleanTitle(i?.title); const m = i?.box === 'reading' && i?.kind === 'full' && /^Test\s*(\d+)/i.exec(c); return m ? `Reading Test ${m[1]}` : c }
