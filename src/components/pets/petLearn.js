import { supabase } from '../../lib/supabaseClient'
import { estimateBandFromPercent, formatBand } from '../../lib/ieltsBands'

/*
 * LEARNING WITH THE PET (3 Jan 2027): what the pet's house reads for the word
 * snack, the mistake monster and the exam coach. Only the student's own rows,
 * no new tables, and it never gives IkroCoins. Word answers move the word in
 * My Words exactly as practice there does (review_student_word).
 */
const plain = (v) => String(v || '').replace(/&#0?39;|&apos;|&rsquo;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim()
const rows = async (query) => {
  const { data, error } = await query
  if (error) throw new Error(error.message)
  return data || []
}

// The words that have waited longest for a review come first.
async function words(userId) {
  const list = await rows(
    supabase.from('student_words').select('id, word, uzbek_translation, definition, due_at').eq('user_id', userId)
      .order('due_at', { ascending: true, nullsFirst: true }).limit(40)
  )
  const seen = new Set()
  return list
    .map((w) => ({ id: w.id, word: plain(w.word), uz: plain(w.uzbek_translation || w.definition).slice(0, 90), due: !w.due_at || new Date(w.due_at) <= new Date() }))
    .filter((w) => w.word && w.uz && !seen.has(w.word.toLowerCase()) && seen.add(w.word.toLowerCase()))
}

// A word that is not due yet is only played with, so its place in My Words does not change.
const answer = (w, ok) => { if (w.due) supabase.rpc('review_student_word', { p_word_id: w.id, p_correct: ok }).then(() => {}, () => {}) }

async function mistakes(userId) {
  const list = await rows(
    supabase.from('mistake_pages').select('url, title, skill, question_type, wrong').eq('user_id', userId)
      .order('updated_at', { ascending: false }).limit(200)
  )
  return list.filter((p) => p.wrong?.length).map((p) => ({ ...p, left: p.wrong.length }))
}

// The last two released results of each skill: the biggest rise of the last 45 days.
async function higherBand(userId) {
  const [full, writing, speaking] = await Promise.all([
    rows(supabase.from('full_mock_attempts').select('listening_attempt_id, reading_attempt_id').eq('student_id', userId).order('started_at', { ascending: false }).limit(8)),
    rows(supabase.from('writing_mock_attempts').select('id, examiner_band, released_at').eq('student_id', userId).not('released_at', 'is', null).not('examiner_band', 'is', null).order('released_at', { ascending: false }).limit(2)),
    rows(supabase.from('mock_speaking_slots').select('id, examiner_band, released_at').eq('student_id', userId).not('released_at', 'is', null).not('examiner_band', 'is', null).order('released_at', { ascending: false }).limit(2)),
  ])
  const ids = full.flatMap((f) => [f.listening_attempt_id, f.reading_attempt_id]).filter(Boolean)
  const tests = ids.length ? await rows(supabase.from('mock_attempts').select('id, band, score, max_score, released_at').eq('user_id', userId).in('id', ids).not('released_at', 'is', null)) : []
  const byId = Object.fromEntries(tests.map((t) => [t.id, { ...t, examiner_band: t.band ?? (t.max_score ? estimateBandFromPercent(Math.round((t.score / t.max_score) * 100)) : null) }]))
  const pair = (key) => full.map((f) => byId[f[key]]).filter((t) => t?.examiner_band != null).slice(0, 2)
  return Object.entries({ Listening: pair('listening_attempt_id'), Reading: pair('reading_attempt_id'), Writing: writing, Speaking: speaking })
    .filter(([, [now, before]]) => before && Number(now.examiner_band) > Number(before.examiner_band) && Date.now() - new Date(now.released_at) < 45 * 864e5)
    .map(([skill, [now, before]]) => ({ id: now.id, skill, from: formatBand(before.examiner_band), to: formatBand(now.examiner_band), rise: now.examiner_band - before.examiner_band }))
    .sort((a, b) => b.rise - a.rise)[0] || null
}

async function mock(userId) {
  const [book, due, up] = await Promise.all([
    supabase.from('mock_bookings').select('exam_time_id').eq('student_id', userId).in('status', ['awaiting_payment', 'confirmed']).limit(1),
    supabase.rpc('my_mock_due'),
    higherBand(userId).catch(() => null),
  ])
  const id = book.data?.[0]?.exam_time_id
  const time = id ? await supabase.from('mock_exam_times').select('starts_at').eq('id', id).maybeSingle() : null
  return { at: time?.data?.starts_at || null, due: typeof due.data === 'string' ? due.data : null, up }
}

export const petLearn = (userId) => ({ words: () => words(userId), answer, mistakes: () => mistakes(userId), mock: () => mock(userId) })
