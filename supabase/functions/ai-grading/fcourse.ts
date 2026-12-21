import { scriptAcc } from './fcourse_trs.ts'
// deno-lint-ignore-file no-explicit-any
/*
 * FOUNDATION COURSE marking (2026-12-20, migration_153). ONE new action for ai-grading:
 *
 *   action: 'fcourse_mark', attemptId
 *     Marks one PENDING attempt that the student handed in through fcourse_submit_ai():
 *       - Workbook Essay        : text, marked like a Writing Task 2 (band; pass 6.0)
 *       - Speaking (both pages) : recordings in the private bucket 'fcourse-rec' (band; pass 6.0)
 *       - Ideas article talk    : one recording (band, no pass mark)
 *       - Translation           : English sentences translated into Uzbek or Russian, against both models (meaning %, pass 71%)
 *     The question, the model answers and the marking guide come from the server (fcourse_keys, grading_criteria),
 *     never from the page. The result is written by fcourse_set_ai_result (service role), which also decides pass,
 *     points and whether the part is finished. A failed attempt shows only the score and the AI's comments:
 *     never a model answer. After a translation pass the per-sentence marks and the model answers are returned.
 *   One AI call per attempt: a marked attempt is returned as it is; a pending attempt older than 3 minutes
 *   that has no result may be marked again.
 *
 * Nothing else in ai-grading changes. It is plugged in with 3 lines (see the hand-over notes).
 */

// the same split as fcourse_part_mode in migration_153: Essay (Workbook write), Speaking, Ideas talk (class art), Translation
export function partMode(kind: string, part: string): string | null {
  if (part === 'write') return kind === 'workbook' ? 'ai_band' : null
  if (part === 'art') return kind === 'class' ? 'ai_free' : null
  if (part === 'speak') return 'ai_band'
  if (part === 'translation') return 'ai_pct'
  if (part === 'script') return 'ai_pct'   // script writing: same scoring code as the page (fcourse_trs.ts)
  return null
}

const roundHalf = (n: number) => Math.max(0, Math.min(9, Math.round(Number(n) * 2) / 2))

const TRANSLATION_SCHEMA = {
  type: 'object',
  properties: {
    overall_pct: { type: 'number' },
    items: {
      type: 'array',
      items: {
        type: 'object',
        properties: { id: { type: 'string' }, pct: { type: 'number' }, note: { type: 'string' } },
        required: ['id', 'pct', 'note'],
        additionalProperties: false,
      },
    },
    summary: { type: 'string' },
  },
  required: ['overall_pct', 'items', 'summary'],
  additionalProperties: false,
}

export function buildTranslationPrompt(items: Array<{ id: string; src: string; model: string; modelRu?: string; student: string }>): string {
  return [
    'You mark a translation exercise. An Uzbek learner of English reads ENGLISH sentences and translates them into Uzbek (Latin or Cyrillic letters) or into Russian.',
    'For every sentence below you get the English source, a model translation in Uzbek, usually a model in Russian, and the STUDENT translation.',
    'The student may use either language. Compare the meaning with the English source; the models only help you. Never lower the mark because the student chose Uzbek or Russian, or because the script is Latin or Cyrillic.',
    'A sentence that is still in English, or that only copies the source, gets 0.',
    'Give each sentence a percentage for MEANING: 100 = the same meaning as the English source (different but correct wording is fine),',
    '70 = most of the meaning but one important part wrong or missing, 40 = only part of the meaning, 0 = empty or wrong.',
    'Grammar and spelling mistakes that do not change the meaning lower the percentage by 5 to 10 points at most.',
    'overall_pct = the average of the sentence percentages. note = one short sentence in simple English saying what is missing or wrong (empty if perfect).',
    'summary: 1 or 2 plain sentences.',
    '',
    ...items.map((it) => `[${it.id}] English source: ${it.src}\nModel (Uzbek): ${it.model}${it.modelRu ? `\nModel (Russian): ${it.modelRu}` : ''}\nStudent: ${it.student || '(empty)'}`),
  ].join('\n\n')
}

export async function handleFcourse(ctx: any): Promise<any | null> {
  const { action, payload, admin, caller, callerIsTeacher, openaiKey, deps, jsonResponse } = ctx
  if (action !== 'fcourse_mark') return null
  const id = String(payload?.attemptId || '')
  if (!/^[0-9a-f-]{36}$/i.test(id)) return jsonResponse({ error: 'Bad attempt.' }, 400)

  const { data: row, error: rowError } = await admin
    .from('fcourse_attempts')
    .select('id, student_id, lesson, kind, part, status, answers, is_first, practice, passed, band, pct, detail, created_at')
    .eq('id', id)
    .maybeSingle()
  if (rowError) throw rowError
  if (!row) return jsonResponse({ error: 'Attempt not found.' }, 404)
  if (!callerIsTeacher && row.student_id !== caller.id) return jsonResponse({ error: 'Not allowed to mark this.' }, 403)

  const mode = partMode(row.kind, row.part)
  if (!mode) return jsonResponse({ error: 'This part is not marked by AI.' }, 400)

  if (row.status === 'marked' && !callerIsTeacher) {
    // the student waited for this result, or sent the same work twice: give the points too, or the page would show 0
    const { data: pt } = await admin.from('fcourse_points').select('points').eq('student_id', row.student_id).eq('lesson', row.lesson).eq('kind', row.kind).eq('part', row.part).maybeSingle()
    return jsonResponse({ result: { ...present(row.part, mode, row), points: row.passed ? Number(pt?.points) || 0 : 0 } })
  }
  if (row.status === 'pending' && row.detail?.started_at && Date.now() - Date.parse(row.detail.started_at) < 180000 && !callerIsTeacher) {
    return jsonResponse({ result: { status: 'processing' } })
  }
  // practice attempts (after a pass) are not marked: no points, no AI cost
  if (row.practice && !callerIsTeacher) {
    await admin.from('fcourse_attempts').update({ status: 'marked', passed: null, detail: { ...(row.detail || {}), skipped: 'practice' }, marked_at: new Date().toISOString() }).eq('id', row.id)
    return jsonResponse({ result: { status: 'practice' } })
  }
  await admin.from('fcourse_attempts').update({ detail: { ...(row.detail || {}), started_at: new Date().toISOString() } }).eq('id', row.id)

  try {
    const { data: keyRow } = await admin.from('fcourse_keys').select('keys').eq('lesson', row.lesson).eq('kind', row.kind).eq('part', row.part).maybeSingle()
    const keys = keyRow?.keys || {}
    let band: number | null = null
    let pct: number | null = null
    let detail: any = {}

    if (row.part === 'script') {
      const sitems = Array.isArray(keys.items) ? keys.items : []
      const typed = String(row.answers?.text || '')
      if (!sitems.length) throw new Error('The script of this lesson is not uploaded yet.')
      const r = scriptAcc(sitems, typed)
      pct = Math.round(r.acc * 10000) / 100
      detail = { words: r.words, typed: r.typed }
    } else if (row.part === 'translation') {
      const items = Object.entries(keys.items || {}).map(([k, v]: [string, any]) => ({
        id: k,
        src: String(v.src || '').slice(0, 600),
        model: String(Array.isArray(v.a) ? v.a[0] : v.model || '').slice(0, 600),
        modelRu: String(Array.isArray(v.a) ? v.a[1] || '' : '').slice(0, 600),
        student: String(row.answers?.[k] || '').slice(0, 600),
      }))
      if (!items.length) throw new Error('The translation key of this lesson is not uploaded yet.')
      const evaluation = await deps.callOpenAiResponses(openaiKey, {
        model: deps.TEXT_MODEL,
        input: [{ role: 'user', content: [{ type: 'input_text', text: buildTranslationPrompt(items) }] }],
        text: { format: { type: 'json_schema', name: 'translation_check', strict: true, schema: TRANSLATION_SCHEMA } },
      })
      const result = deps.parseJsonLoose(deps.extractOutputText(evaluation))
      const per = new Map((result.items || []).map((x: any) => [String(x.id), Math.max(0, Math.min(100, Number(x.pct) || 0))]))
      // the server works the overall % out itself from the sentence marks (an empty answer is 0)
      const marks = items.map((it) => (it.student.trim() ? Number(per.get(it.id) ?? 0) : 0))
      pct = Math.round((marks.reduce((a, b) => a + b, 0) / marks.length) * 100) / 100
      detail = {
        items: items.map((it, i) => ({ id: it.id, pct: marks[i], note: (result.items || []).find((x: any) => String(x.id) === it.id)?.note || '', model: row.answers?._lang === 'ru' && it.modelRu ? it.modelRu : it.model })),
        summary: result.summary || '',
      }
    } else if (row.part === 'write') {
      const essay = String(row.answers?.text || '').trim()
      const words = essay ? essay.split(/\s+/).length : 0
      const { data: criteria } = await admin.from('grading_criteria').select('criteria_text').eq('skill', 'writing').maybeSingle()
      if (words === 0) {
        band = 0
        detail = { words, summary: 'No essay was written in the time.', criteria: [], strengths: [], improvements: ['Write at least 250 words in 50 minutes.'] }
      } else {
        const evaluation = await deps.callOpenAiResponses(openaiKey, {
          model: deps.TEXT_MODEL,
          input: [
            {
              role: 'user',
              content: [
                {
                  type: 'input_text',
                  text: deps.buildWritingTaskPrompt(criteria?.criteria_text?.trim() || deps.DEFAULT_WRITING_CRITERIA, {
                    task: 'task2',
                    question: String(keys.q || '').slice(0, 3000),
                    taskType: String(keys.type || '').slice(0, 120),
                    sample: '', // no model answer is ever used or shown
                    essay,
                    words,
                    hasImage: false,
                  }),
                },
              ],
            },
          ],
          text: { format: { type: 'json_schema', name: 'writing_task_evaluation', strict: true, schema: deps.WRITING_TASK_SCHEMA } },
        })
        const result = deps.parseJsonLoose(deps.extractOutputText(evaluation))
        band = roundHalf(result.overall_band)
        detail = { words, ...result, overall_band: band }
      }
    } else {
      // speak and art: recordings in the private bucket, each in the student's own folder
      const clips = (Array.isArray(row.answers?.clips) ? row.answers.clips : []).slice(0, 30)
      const own = `${row.student_id}/`
      const answers: any[] = []
      for (const c of clips) {
        const path = String(c?.path || '')
        if (!path.startsWith(own) || path.includes('..')) continue
        answers.push({ key: String(c.key || path), part: c.part || (row.part === 'art' ? 'Talk' : '1'), q: String(c.q || '').slice(0, 400), secs: c.secs, path })
      }
      if (!answers.length) throw new Error('No recordings to mark.')
      const transcripts: any[] = []
      const problems: string[] = []
      for (let i = 0; i < answers.length; i += 5) {
        const chunk = answers.slice(i, i + 5)
        const texts = await Promise.all(
          chunk.map(async (a) => {
            const { data: signed, error } = await admin.storage.from('fcourse-rec').createSignedUrl(a.path, 600)
            if (error || !signed?.signedUrl) throw new Error('A recording could not be read.')
            return deps.transcribeAudio(openaiKey, signed.signedUrl, `answer-${i}`).catch((err: any) => {
              problems.push(String(err?.message || err))
              return ''
            })
          })
        )
        chunk.forEach((a, j) => transcripts.push({ key: a.key, text: String(texts[j] || '').trim() }))
      }
      if (!transcripts.some((t) => t.text)) {
        if (/credit|quota|billing|insufficient/i.test(problems.join(' '))) throw new Error('AI marking is paused: the OpenAI account has no credits left. (The recordings are fine.)')
        throw new Error(problems.length ? `The recordings could not be sent for marking: ${problems[0].slice(0, 200)}` : 'No speech was heard in the recordings. Check the microphone and try again.')
      }
      const { data: criteria } = await admin.from('grading_criteria').select('criteria_text').eq('skill', 'speaking').maybeSingle()
      const evaluation = await deps.callOpenAiResponses(openaiKey, {
        model: deps.TEXT_MODEL,
        input: [
          {
            role: 'user',
            content: [
              {
                type: 'input_text',
                text: deps.buildSpeakingTaskPrompt(criteria?.criteria_text?.trim() || deps.DEFAULT_SPEAKING_CRITERIA, { part: row.part === 'art' ? 'part2' : 'full' }, answers, transcripts),
              },
            ],
          },
        ],
        text: { format: { type: 'json_schema', name: 'speaking_task_evaluation', strict: true, schema: deps.SPEAKING_TASK_SCHEMA } },
      })
      const result = deps.parseJsonLoose(deps.extractOutputText(evaluation))
      band = roundHalf(result.overall_band)
      detail = { transcripts, ...result, overall_band: band }
    }

    const { data: saved, error } = await admin.rpc('fcourse_set_ai_result', { p_attempt: row.id, p_band: band, p_pct: pct, p_detail: detail, p_spelling: null })
    if (error) throw error
    return jsonResponse({ result: { status: 'done', ...saved, ...visible(row.part, mode, saved, detail) } })
  } catch (err: any) {
    const message = err?.message || 'Marking failed.'
    // a Supabase call has no .catch() of its own: without try/catch this line itself failed and the attempt stayed "pending"
    try {
      await admin.rpc('fcourse_mark_failed_check', { p_attempt: row.id, p_error: message })
    } catch { /* the student can still send it again */ }
    return jsonResponse({ error: message }, 500)
  }
}

// what the student may see of a finished attempt
function visible(part: string, mode: string, saved: any, detail: any) {
  if (part === 'script') return {}
  if (part === 'translation') {
    // not passed: the percentage only (no summary, no hints about which sentences were weak). Passed: the per-sentence marks and the model answers too.
    return saved?.passed ? { items: detail.items, summary: detail.summary } : {}
  }
  const { transcripts, answers, ...rest } = detail || {}
  return { feedback: rest, transcripts: part === 'speak' || part === 'art' ? transcripts : undefined, answers: answers }
}
function present(part: string, mode: string, row: any) {
  return { status: row.status === 'marked' ? 'done' : row.status, passed: row.passed, band: row.band, pct: row.pct, ...visible(part, mode, row, row.detail || {}) }
}
