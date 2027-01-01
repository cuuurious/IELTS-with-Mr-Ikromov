import { supabase } from './supabaseClient'

/*
 * INTENSIVE IELTS — points, leaderboard, badges, flags, stars and letters (2026-12-19, migration_149).
 * Everything is counted in the database. This file only asks for it and holds the words for it.
 */

// The starting values. The teacher's own values (pcourse_courses.rules) replace them.
export const DEFAULT_RULES = {
  language_box: 10,
  finish: 25,
  on_time: 15,
  streak_day: 5,
  streak_max: 30,
  band_x: 11,
  coins_finish: 30,
  coins_box: 5,
  board_on: true,
  final: false,
  groups_off: [],
  groups_anon: [],
}

export const REASON = {
  reading: 'Reading, first try',
  listening: 'Listening, first try',
  writing: 'Writing band',
  speaking: 'Speaking band',
  language_box: 'Language Box finished',
  finish: 'Lesson finished',
  on_time: 'Finished on the day it opened',
  streak: 'Days in a row',
  day_off: 'Day off changed in the calendar',
  manual: 'From the teacher',
}

export const BADGES = {
  first_step: ['First step', 'Finished the first lesson'],
  streak3: ['3 days in a row', 'A lesson on 3 working days in a row'],
  streak7: ['7 days in a row', 'A lesson on 7 working days in a row'],
  perfect: ['Perfect score', '40 of 40 on a first try'],
  writing7: ['Writing 7+', 'Band 7 or higher in Writing'],
  speaking7: ['Speaking 7+', 'Band 7 or higher in Speaking'],
  finished: ['Course finished', 'All 20 lessons'],
}

export const FLAG_REASON = {
  too_fast: 'Too fast',
  same_wrong: 'Same wrong answers',
  large_paste: 'Large paste',
  copied_essay: 'Similar essay',
  many_devices: 'Many devices',
  paste_tries: 'Tried to paste',
  text_jumps: 'Text not typed',
  left_page: 'Left the test',
  restarted: 'Started again',
  ai_writing: 'Looks like AI',
  ai_speaking: 'Sounds read out',
}
export function flagText(f, name) {
  const d = f.detail || {}
  if (f.reason === 'too_fast') return `Handed in after ${d.minutes} min${d.score != null ? ` with ${d.score} of 40` : ''}.`
  if (f.reason === 'same_wrong') return `${d.same} wrong answers are the same as ${name}’s (${d.wrong} wrong answers).`
  if (f.reason === 'large_paste') return `${d.letters} letters were pasted into the essay.`
  if (f.reason === 'copied_essay') return `${d.percent}% of the phrases are also in ${name}’s essay.`
  if (f.reason === 'many_devices') return `Work came from ${d.devices} devices in 7 days.`
  if (f.reason === 'paste_tries') return `Tried to paste text into the essay ${d.tries} times (pasting is blocked).`
  if (f.reason === 'text_jumps') return `${d.chunks} pieces of text (${d.letters || 'many'} letters) appeared at once instead of being typed.`
  if (f.reason === 'left_page') return `Left the test ${d.times || 0} time${Number(d.times) === 1 ? '' : 's'}, away for ${Math.round(Number(d.seconds || 0) / 60 * 10) / 10} min.`
  if (f.reason === 'restarted') return `Started the Speaking test ${d.starts} times, so the questions were heard before.`
  if (f.reason === 'ai_writing' || f.reason === 'ai_speaking') return `The AI marker (${d.confidence} confidence): ${d.signs || 'no details'}`
  return ''
}

export async function loadBoard(scope = 'all', group = null) {
  const { data, error } = await supabase.rpc('pcourse_board', { p_scope: scope, p_group: group }).then((r) => r, (e) => ({ error: e }))
  if (error) throw new Error(error.message || 'The leaderboard could not be loaded.')
  return data
}

/** Points, streak, badges, stars and letters of the signed-in student. null before migration_149 is run. */
export async function loadRewards() {
  const { data, error } = await supabase.rpc('pcourse_my_rewards').then((r) => r, (e) => ({ error: e }))
  return error ? null : data
}

export const letterSeen = (key) => supabase.rpc('pcourse_letter_seen', { p_key: key }).then(() => {}, () => {})

/** Quotes are doubled, and a name that starts like a formula cannot run in Excel. */
export function downloadCsv(name, lines) {
  const safe = (v) => `"${String(v ?? '').replace(/^([=+\-@])/, "'$1").replace(/"/g, '""')}"`
  const url = URL.createObjectURL(new Blob(['\ufeff' + lines.map((l) => l.map(safe).join(',')).join('\r\n')], { type: 'text/csv' }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 5000)
}

/** Reads every row of a query, 1000 at a time (the server never returns more at once). `make` builds the query. */
export async function readAll(make) {
  const out = []
  for (let from = 0; from < 50000; from += 1000) {
    const { data, error } = await make().range(from, from + 999)
    if (error) return { data: out, error }
    out.push(...(data || []))
    if (!data || data.length < 1000) break
  }
  return { data: out, error: null }
}
