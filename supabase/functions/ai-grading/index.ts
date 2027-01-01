import { createClient } from 'npm:@supabase/supabase-js@2'
import { handleFcourse } from './fcourse.ts'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods':
    'POST, OPTIONS',
}

/*
 * ai-grading — one function, two actions.
 *
 *   action: "extract_criteria"
 *     Teacher-only. Reads a rubric PDF the teacher just uploaded to the
 *     "grading-criteria" storage bucket, asks OpenAI to pull the actual
 *     criteria text out of it, and saves that text (skill: "writing" or
 *     "speaking") so every future evaluation can quote it directly.
 *
 *   action: "evaluate"
 *     Evaluates one submission — by reading the essay photos/files
 *     (standard writing homework), by reading the typed essay text
 *     straight off the submission (Writing Mock Test homework), or by
 *     transcribing the three speaking recordings and grading the
 *     transcript (speaking) — strictly against whichever criteria
 *     text is on file for that skill, and writes the result onto the
 *     submissions row (ai_status / ai_result / ai_error).
 *     Speaking still gets a numeric band, overall and per criterion.
 *     Writing does NOT — by request, it's feedback-only: descriptive
 *     per-criterion comments plus personalized grammar/collocation
 *     tips, with no score attached. Both skills use the same uploaded
 *     rubric/descriptors either way; only whether a number comes out
 *     the other end differs.
 *     Callable by the student who owns the submission (this is what
 *     happens automatically right after they submit) or by the
 *     teacher (a manual "Re-run AI" button).
 *
 * Deploy with: npx supabase functions deploy ai-grading
 * Needs one secret this project doesn't already have:
 *   npx supabase secrets set OPENAI_API_KEY=sk-...
 * (SUPABASE_URL / SUPABASE_ANON_KEY / SUPABASE_SERVICE_ROLE_KEY are
 * already provided automatically to every Edge Function.)
 */

const OPENAI_RESPONSES_URL = 'https://api.openai.com/v1/responses'
const OPENAI_TRANSCRIBE_URL = 'https://api.openai.com/v1/audio/transcriptions'

// OpenAI renames/replaces its models every so often. Rather than
// hard-code a name that might stop working in a year, both are read
// from optional secrets first, falling back to what's current as of
// this being written (gpt-5.6-terra for text+vision grading and
// reading the criteria PDF; gpt-transcribe for speech-to-text). If
// OpenAI ever retires one of these, there's no need to edit this file
// or redeploy — just set the secret to whatever the new model is
// called:
//   npx supabase secrets set OPENAI_TEXT_MODEL=<new model name>
//   npx supabase secrets set OPENAI_TRANSCRIBE_MODEL=<new model name>
const TEXT_MODEL = Deno.env.get('OPENAI_TEXT_MODEL') || 'gpt-5.6-terra'
const TRANSCRIBE_MODEL =
  Deno.env.get('OPENAI_TRANSCRIBE_MODEL') || 'gpt-transcribe'

// A single "language tip" — used for both grammar_structures and
// useful_collocations below. Deliberately more than just a string:
// the point of this feature is tips that are actually usable, not a
// generic list, so each one carries a worked example (ideally built
// from the student's own topic/wording) and a one-line reason it
// matters for THIS submission.
const LANGUAGE_TIP_SCHEMA = {
  type: 'object',
  properties: {
    tip: { type: 'string' },
    example: { type: 'string' },
    why: { type: 'string' },
  },
  required: ['tip', 'example', 'why'],
  additionalProperties: false,
}

// Writing gets an overall band and a band for each IELTS criterion,
// while retaining all of the detailed feedback and language tips.
const WRITING_EVALUATION_SCHEMA = {
  type: 'object',
  properties: {
    overall_band: { type: 'number' },
    criteria: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          band: { type: 'number' },
          comment: { type: 'string' },
        },
        required: ['name', 'band', 'comment'],
        additionalProperties: false,
      },
    },
    strengths: { type: 'array', items: { type: 'string' } },
    improvements: { type: 'array', items: { type: 'string' } },
    grammar_structures: { type: 'array', items: LANGUAGE_TIP_SCHEMA },
    useful_collocations: { type: 'array', items: LANGUAGE_TIP_SCHEMA },
    summary: { type: 'string' },
  },
  required: [
    'overall_band',
    'criteria',
    'strengths',
    'improvements',
    'grammar_structures',
    'useful_collocations',
    'summary',
  ],
  additionalProperties: false,
}

// Speaking keeps bands, and now also gets the two tip arrays.
const SPEAKING_EVALUATION_SCHEMA = {
  type: 'object',
  properties: {
    overall_band: { type: 'number' },
    criteria: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          band: { type: 'number' },
          comment: { type: 'string' },
        },
        required: ['name', 'band', 'comment'],
        additionalProperties: false,
      },
    },
    strengths: { type: 'array', items: { type: 'string' } },
    improvements: { type: 'array', items: { type: 'string' } },
    grammar_structures: { type: 'array', items: LANGUAGE_TIP_SCHEMA },
    useful_collocations: { type: 'array', items: LANGUAGE_TIP_SCHEMA },
    summary: { type: 'string' },
  },
  required: [
    'overall_band',
    'criteria',
    'strengths',
    'improvements',
    'grammar_structures',
    'useful_collocations',
    'summary',
  ],
  additionalProperties: false,
}

/*
 * ------------------------------------------------------------------
 * SPEAKING TESTS (2026-11-05)
 * ------------------------------------------------------------------
 */
const OPENAI_SPEECH_URL = 'https://api.openai.com/v1/audio/speech'
// Voice for the examiner. Both can be changed without editing code:
//   npx supabase secrets set OPENAI_TTS_MODEL=<model>  OPENAI_TTS_VOICE=<voice>
const TTS_MODEL = Deno.env.get('OPENAI_TTS_MODEL') || 'gpt-4o-mini-tts'
const TTS_VOICE = Deno.env.get('OPENAI_TTS_VOICE') || 'sage'
const TTS_STYLE =
  'You are a friendly, professional IELTS Speaking examiner from the UK, talking face to face with one candidate. Speak with a natural, warm British accent at a calm, clear, unhurried pace, with natural pauses and the rising or falling intonation a real person uses for questions. Sound like a real person in a quiet room, not an announcer, a narrator or a robot.'

// Lines every test uses (the same text is in src/lib/speaking.js).
const SPEAKING_FIXED_LINES = [
  'Good afternoon. This is the speaking test. Let’s begin.',
  'Now, in this first part, I’d like to ask you some questions about yourself.',
  'Now I’m going to give you a topic, and I’d like you to talk about it for one to two minutes. Before you talk, you’ll have one minute to think about what you’re going to say, and you can make some notes if you wish. Here’s your topic.',
  'All right? Remember, you have one to two minutes for this, so don’t worry if I stop you. I’ll tell you when the time is up. Can you start speaking now, please?',
  'Thank you.',
  'We’ve been talking about your topic, and now I’d like to discuss with you one or two more general questions related to this.',
  'Thank you. That is the end of the speaking test.',
]

async function sha256Hex(text) {
  const bytes = new TextEncoder().encode(text)
  const hash = await crypto.subtle.digest('SHA-256', bytes)
  return Array.from(new Uint8Array(hash))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}

async function makeSpeech(apiKey, text, model) {
  const body = { model, voice: TTS_VOICE, input: text, response_format: 'mp3' }
  if (!/^tts-1/.test(model)) body.instructions = TTS_STYLE
  const res = await fetch(OPENAI_SPEECH_URL, {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  if (!res.ok) {
    const json = await res.json().catch(() => ({}))
    throw new Error(json?.error?.message || `Voice failed (${res.status}).`)
  }
  return new Uint8Array(await res.arrayBuffer())
}

async function speakingVoiceUrl(admin, supabaseUrl, apiKey, text) {
  const key = await sha256Hex(`${TTS_MODEL}|${TTS_VOICE}|${TTS_STYLE}|${text}`)
  const path = `${key.slice(0, 2)}/${key}.mp3`
  const publicUrl = admin.storage.from('speaking-voice').getPublicUrl(path).data.publicUrl

  const head = await fetch(publicUrl, { method: 'HEAD' }).catch(() => null)
  if (head && head.ok) return publicUrl

  let audio
  try {
    audio = await makeSpeech(apiKey, text, TTS_MODEL)
  } catch (err) {
    // An older account or a renamed model: fall back to the HD voice.
    if (TTS_MODEL === 'tts-1-hd') throw err
    audio = await makeSpeech(apiKey, text, 'tts-1-hd')
  }

  const { error } = await admin.storage
    .from('speaking-voice')
    .upload(path, audio, { contentType: 'audio/mpeg', upsert: true, cacheControl: '31536000' })
  if (error) throw error

  return publicUrl
}

// Used only until a teacher uploads the speaking criteria.
const DEFAULT_SPEAKING_CRITERIA = [
  'IELTS Speaking band descriptors (summary). Four criteria, each 0–9 with half bands allowed in the overall score:',
  'Fluency and Coherence: speaks at length without noticeable effort or loss of coherence; hesitation is content-related; uses a range of connectives and discourse markers; develops topics fully and appropriately.',
  'Lexical Resource: wide, precise and flexible vocabulary; idiomatic language used naturally; paraphrases effectively; few inappropriate word choices.',
  'Grammatical Range and Accuracy: full range of structures used naturally and appropriately; complex structures; majority of sentences error-free; only occasional slips.',
  'Pronunciation: uses a full range of pronunciation features; sustains flexible use; easy to understand throughout; L1 accent has minimal effect.',
  'Band 9 = expert, 8 = very good with rare errors, 7 = good with some errors and some loss of flexibility, 6 = competent with noticeable errors and some hesitation, 5 = limited range, frequent errors and pauses, 4 = basic.',
  'The overall Speaking band is the average of the four criteria, rounded to the nearest half band (.25 rounds up to .5, .75 rounds up to the next whole band).',
].join('\n')

const SAY_BETTER_SCHEMA = {
  type: 'object',
  properties: {
    key: { type: 'string' },
    original: { type: 'string' },
    better: { type: 'string' },
    why: { type: 'string' },
  },
  required: ['key', 'original', 'better', 'why'],
  additionalProperties: false,
}

const SPEAKING_TASK_SCHEMA = {
  type: 'object',
  properties: {
    overall_band: { type: 'number' },
    criteria: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          band: { type: 'number' },
          comment: { type: 'string' },
        },
        required: ['name', 'band', 'comment'],
        additionalProperties: false,
      },
    },
    summary: { type: 'string' },
    strengths: { type: 'array', items: { type: 'string' } },
    improvements: { type: 'array', items: { type: 'string' } },
    answers: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          key: { type: 'string' },
          comment: { type: 'string' },
          better: { type: 'string' },
        },
        required: ['key', 'comment', 'better'],
        additionalProperties: false,
      },
    },
    say_it_better: { type: 'array', items: SAY_BETTER_SCHEMA },
    exercises: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          instructions: { type: 'string' },
          items: { type: 'array', items: { type: 'string' } },
        },
        required: ['title', 'instructions', 'items'],
        additionalProperties: false,
      },
    },
    grammar_structures: { type: 'array', items: LANGUAGE_TIP_SCHEMA },
    useful_collocations: { type: 'array', items: LANGUAGE_TIP_SCHEMA },
  },
  required: [
    'overall_band',
    'criteria',
    'summary',
    'strengths',
    'improvements',
    'answers',
    'say_it_better',
    'exercises',
    'grammar_structures',
    'useful_collocations',
  ],
  additionalProperties: false,
}

function buildSpeakingTaskPrompt(criteriaText, speaking, answers, transcripts) {
  const byKey = Object.fromEntries(transcripts.map((t) => [t.key, t.text]))
  const partName = { full: 'the full test (Parts 1, 2 and 3)', part1: 'Part 1 only', part2: 'Part 2 only (with the rounding-off question)', part3: 'Part 3 only' }[speaking?.part] || 'the test'
  const lines = answers.map((a) => {
    const secs = Number(a.secs) ? ` (spoke for ${Math.round(Number(a.secs))} seconds)` : ''
    return [`[${a.key}] Part ${a.part} — Examiner: ${a.q}`, `Candidate${secs}: ${byKey[a.key] || '(no speech heard)'}`].join('\n')
  })
  return [
    "You are an experienced, kind but honest IELTS Speaking examiner. A student has just done an IELTS Speaking practice test on their phone or computer, answering a recorded examiner. Mark it and coach them.",
    '',
    "Grade STRICTLY according to the grading criteria below and use its own criterion names (normally Fluency and Coherence, Lexical Resource, Grammatical Range and Accuracy, Pronunciation).",
    '',
    '=== GRADING CRITERIA ===',
    criteriaText,
    '=== END OF GRADING CRITERIA ===',
    '',
    `The student did ${partName}. Each answer below is an automatic transcript, so small transcription errors are possible: do not penalise likely transcription artefacts. Pronunciation cannot be judged reliably from a transcript: estimate it from the evidence (clear words captured, self-corrections, very short or broken answers) and say plainly in that comment that it is an estimate. Answer length matters: Part 1 answers should be 2–4 sentences, Part 2 should last 1–2 minutes, Part 3 answers should be developed with reasons and examples. Very short answers and "(no speech heard)" lower Fluency and Coherence.`,
    '',
    lines.join('\n\n'),
    '',
    SCORING_DISCIPLINE,
    '',
    'Write for an Uzbek learner of English at about B1–C1 level: short, clear sentences, no jargon.',
    'criteria: one item per criterion, each comment quoting the student’s own words as evidence.',
    'summary: 2–3 sentences, the main message.',
    'strengths and improvements: 2–4 each, specific to this student.',
    'answers: one item for EVERY answer above, using its [key]. comment = one or two sentences on that answer. better = a natural Band 8 version of THE STUDENT’S OWN answer (keep their ideas and details, improve language and development), the right length for the part (Part 1: 2–4 sentences; Part 2: about 150–200 words; Part 3: 3–5 sentences).',
    'say_it_better: 4 to 6 items. original = a short sentence or phrase the student really said (quoted exactly from the transcript), better = how a Band 8 speaker would say the same idea (one sentence, easy to say aloud), why = what changed, in a few words. key = the answer it came from.',
    'exercises: 2 or 3 short speaking exercises aimed at this student’s weakest criterion (for example: answer 3 new questions using a structure; extend 3 short answers with a reason and an example; replace 5 basic words with better ones). Each has a title, one-line instructions and 3–5 concrete items (questions or prompts to say aloud).',
    LANGUAGE_TIPS_INSTRUCTION,
  ].join('\n')
}

// Writing Task 1 / Task 2 pages (2026-11-05). Used only until a teacher
// uploads the writing criteria.
const DEFAULT_WRITING_CRITERIA = [
  'IELTS Writing band descriptors (summary). Four criteria, each 0–9:',
  'Task Achievement (Task 1) / Task Response (Task 2): Task 1 — a clear overview of the main trends or stages, key features selected and accurately reported with data, no personal opinion. Task 2 — all parts of the question answered, a clear position throughout, main ideas extended and supported.',
  'Coherence and Cohesion: logical organisation, clear paragraphing, a range of cohesive devices used naturally, clear referencing.',
  'Lexical Resource: a wide range of vocabulary used precisely and naturally, less common items, collocation, few errors in word choice and spelling.',
  'Grammatical Range and Accuracy: a wide range of structures, the majority of sentences error-free, good control of punctuation.',
  'Task 1 needs at least 150 words, Task 2 at least 250: under-length answers are penalised in Task Achievement / Task Response. Task 2 counts twice as much as Task 1 in the overall Writing band.',
  'The band for a task is the average of the four criteria, rounded down to the nearest half band in practice for borderline cases.',
].join('\n')

const WRITING_TASK_SCHEMA = {
  type: 'object',
  properties: {
    overall_band: { type: 'number' },
    criteria: {
      type: 'array',
      items: {
        type: 'object',
        properties: { name: { type: 'string' }, band: { type: 'number' }, comment: { type: 'string' } },
        required: ['name', 'band', 'comment'],
        additionalProperties: false,
      },
    },
    summary: { type: 'string' },
    strengths: { type: 'array', items: { type: 'string' } },
    improvements: { type: 'array', items: { type: 'string' } },
    corrections: {
      type: 'array',
      items: {
        type: 'object',
        properties: { original: { type: 'string' }, better: { type: 'string' }, why: { type: 'string' } },
        required: ['original', 'better', 'why'],
        additionalProperties: false,
      },
    },
    better_version: { type: 'string' },
    exercises: {
      type: 'array',
      items: {
        type: 'object',
        properties: { title: { type: 'string' }, instructions: { type: 'string' }, items: { type: 'array', items: { type: 'string' } } },
        required: ['title', 'instructions', 'items'],
        additionalProperties: false,
      },
    },
    grammar_structures: { type: 'array', items: LANGUAGE_TIP_SCHEMA },
    useful_collocations: { type: 'array', items: LANGUAGE_TIP_SCHEMA },
  },
  required: ['overall_band', 'criteria', 'summary', 'strengths', 'improvements', 'corrections', 'better_version', 'exercises', 'grammar_structures', 'useful_collocations'],
  additionalProperties: false,
}

/*
 * 2027-01-01 (Jasur: students use AI in Writing and Speaking). For the Intensive course and the Practice Bank the
 * marker also gives a private note for the teacher: does this look written by AI / read from a script? The note is
 * taken out of the student's feedback and saved where only teachers see it. It never changes the band.
 */
const INTEGRITY_SCHEMA = {
  type: 'object',
  properties: {
    suspicious: { type: 'boolean' },
    confidence: { type: 'string', enum: ['low', 'medium', 'high'] },
    signs: { type: 'string' },
  },
  required: ['suspicious', 'confidence', 'signs'],
  additionalProperties: false,
}
const withIntegrity = (schema) => ({ ...schema, properties: { ...schema.properties, integrity: INTEGRITY_SCHEMA }, required: [...schema.required, 'integrity'] })
const WRITING_INTEGRITY_NOTE = [
  '',
  'integrity (for the teacher only, the student never sees it, and it must NOT change any band): was this text probably produced by an AI tool such as ChatGPT rather than written by the student?',
  'Strong signs, especially together: polished band 8-9 language with no learner errors at all from a student at this level; typical AI phrasing ("In today\u2019s fast-paced world", "delve into", "a myriad of", "plays a pivotal role", "In conclusion, while ... it is crucial to"); a perfectly even template where every paragraph has the same shape; generic ideas with no personal or local detail; American and British spelling mixed; formatting left from a chatbot (headings, bold, bullet points, "Title:").',
  'Many honest learners write well. Set suspicious true only when several strong signs come together, and never because the essay is simply good. confidence: how sure you are. signs: one or two short sentences naming the signs you saw, quoting the text (empty when suspicious is false).',
].join('\n')
const SPEAKING_INTEGRITY_NOTE = [
  '',
  'integrity (for the teacher only, the student never sees it, and it must NOT change any band): do the answers sound read aloud from a prepared or AI-written script rather than spoken on the spot?',
  'Strong signs, especially together: written-style language (long complex sentences, "Furthermore", "In conclusion", "a myriad of", "plays a pivotal role") in Part 1 or Part 3 answers; perfectly organised answers with no hesitation, fillers, restarts or self-corrections at all; vocabulary far above the grammar the student controls elsewhere; every answer the same polished shape. The transcript tool removes some fillers, so a clean transcript alone is not enough.',
  'Set suspicious true only when several strong signs come together. confidence: how sure you are. signs: one or two short sentences naming the signs, quoting the transcript (empty when suspicious is false).',
].join('\n')
// The note, taken out of the result (so it is not sent to the student or saved in their feedback).
function takeIntegrity(result) {
  const it = result?.integrity
  if (result) delete result.integrity
  if (!it || typeof it !== 'object') return null
  const confidence = ['low', 'medium', 'high'].includes(it.confidence) ? it.confidence : 'low'
  return { suspicious: Boolean(it.suspicious) && confidence !== 'low', confidence, signs: String(it.signs || '').slice(0, 600) }
}

function buildWritingTaskPrompt(criteriaText, { task, question, taskType, sample, essay, words, hasImage }) {
  const isT1 = task === 'task1'
  return [
    `You are an experienced, kind but honest IELTS Writing examiner. A student wrote this IELTS Writing ${isT1 ? 'Task 1 report' : 'Task 2 essay'} as homework on a timed practice page. Mark it and coach them.`,
    '',
    'Grade STRICTLY according to the grading criteria below and use its own criterion names (normally Task Achievement / Task Response, Coherence and Cohesion, Lexical Resource, Grammatical Range and Accuracy).',
    '',
    '=== GRADING CRITERIA ===',
    criteriaText,
    '=== END OF GRADING CRITERIA ===',
    '',
    isT1
      ? `=== THE TASK ===\nGraphic: ${question || '(see the image)'}${taskType ? ` (${taskType})` : ''}\nSummarise the information by selecting and reporting the main features, and make comparisons where relevant. Write at least 150 words.${hasImage ? '\nThe graphic itself is attached as an image: check every figure and feature the student reports against it.' : ''}`
      : `=== THE QUESTION ===\n${question || '(not recorded)'}${taskType ? `\nEssay type: ${taskType}` : ''}\nWrite at least 250 words.`,
    sample ? `\n=== A BAND 8 SAMPLE ANSWER (for reference only — the student need not match it; use it to see the key features / ideas) ===\n${sample}` : '',
    '',
    `=== THE STUDENT'S ${isT1 ? 'REPORT' : 'ESSAY'} (${words} words) ===`,
    essay,
    '=== END ===',
    '',
    SCORING_DISCIPLINE,
    '',
    'Write for an Uzbek learner of English at about B1–C1 level: short, clear sentences, no jargon.',
    'criteria: one item per criterion, each comment quoting the student’s own words as evidence.' + (isT1 ? ' For Task Achievement say whether there is a clear overview and which key features or figures are missing or wrong.' : ' For Task Response say whether every part of the question is answered and the position is clear.'),
    'summary: 2–3 sentences, the main message.',
    'strengths and improvements: 2–4 each, specific to this student.',
    'corrections: 5 to 8 items. original = a sentence or phrase the student really wrote (copied exactly), better = the corrected / Band 8 version, why = what changed, in a few words. Pick the mistakes and weak phrases that matter most.',
    `better_version: the student’s own ${isT1 ? 'report' : 'essay'} rewritten at Band 8 — keep their ideas, structure and details where possible, fix the language, ${isT1 ? 'add a clear overview and the key figures they missed, about 170–190 words' : 'develop the arguments properly, about 270–300 words'}. Paragraphs separated by a blank line.`,
    'exercises: 2 or 3 short exercises aimed at this student’s weakest criterion (for example: rewrite 3 of their sentences with a given structure; write an overview for the graphic; add a supporting example to a body paragraph). Each has a title, one-line instructions and 3–5 concrete items.',
    LANGUAGE_TIPS_INSTRUCTION,
  ]
    .filter(Boolean)
    .join('\n')
}

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      'Content-Type': 'application/json',
    },
  })
}

// The Responses API sometimes hands back a convenience `output_text`
// field, and always hands back the full `output` array — walk both so
// this doesn't break if OpenAI stops sending the convenience field.
function extractOutputText(payload) {
  if (typeof payload?.output_text === 'string' && payload.output_text) {
    return payload.output_text
  }

  const items = Array.isArray(payload?.output) ? payload.output : []

  for (const item of items) {
    if (item?.type === 'message' && Array.isArray(item.content)) {
      for (const part of item.content) {
        if (part?.type === 'output_text' && typeof part.text === 'string') {
          return part.text
        }
      }
    }
  }

  throw new Error('The AI did not return any text.')
}

// Structured Outputs (strict json_schema) should already guarantee
// clean JSON, but this is a safety net in case the model ever wraps
// it in a code fence or adds stray text around it.
function parseJsonLoose(text) {
  try {
    return JSON.parse(text)
  } catch {
    // fall through
  }

  const match = text.match(/\{[\s\S]*\}/)

  if (match) {
    try {
      return JSON.parse(match[0])
    } catch {
      // fall through
    }
  }

  throw new Error("Could not read the AI's response as JSON.")
}

async function callOpenAiResponses(apiKey, body) {
  const res = await fetch(OPENAI_RESPONSES_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  })

  const json = await res.json()

  if (!res.ok) {
    throw new Error(
      json?.error?.message || `OpenAI request failed (${res.status}).`
    )
  }

  return json
}

// OpenAI's transcription endpoint works out the audio codec mostly
// from the filename it's given in the multipart upload — so telling
// it every recording is "<label>.webm" (which the code used to do,
// unconditionally) breaks the moment the real file isn't webm: an
// .m4a from an iPhone's Voice Memos upload, an .mp3/.wav/.ogg upload,
// or even a live browser recording on a browser that doesn't actually
// produce webm. OpenAI sees bytes that don't match the claimed
// format and rejects them as "corrupted or unsupported" — which is
// exactly the error students were hitting. These two helpers work out
// the real extension instead of assuming one.
function extensionFromUrl(url) {
  try {
    const pathname = new URL(url).pathname
    const match = pathname.match(/\.([a-zA-Z0-9]+)$/)
    return match ? match[1].toLowerCase() : null
  } catch {
    return null
  }
}

function extensionFromContentType(contentType) {
  if (!contentType) return null

  const base = contentType.split(';')[0].trim().toLowerCase()

  const map = {
    'audio/webm': 'webm',
    'audio/mp4': 'm4a',
    'audio/x-m4a': 'm4a',
    'audio/m4a': 'm4a',
    'audio/mpeg': 'mp3',
    'audio/mp3': 'mp3',
    'audio/wav': 'wav',
    'audio/x-wav': 'wav',
    'audio/wave': 'wav',
    'audio/vnd.wave': 'wav',
    'audio/ogg': 'ogg',
    'audio/oga': 'oga',
    'audio/opus': 'opus',
    'audio/flac': 'flac',
    'audio/x-flac': 'flac',
    'audio/amr': 'amr',
    'audio/3gpp': '3gp',
    'audio/aac': 'aac',
    'audio/x-aac': 'aac',
  }

  return map[base] || null
}

async function transcribeAudio(apiKey, url, label) {
  const audioRes = await fetch(url)

  if (!audioRes.ok) {
    throw new Error(`Could not download the ${label} recording.`)
  }

  const blob = await audioRes.blob()

  // Try the storage URL's own extension first (uploaded files keep
  // their real name — .m4a, .mp3, .wav, .ogg — and recordings are
  // always saved as .webm), then the response's content-type, then
  // the blob's own reported type, and only fall back to .webm if none
  // of those say otherwise.
  const extension =
    extensionFromUrl(url) ||
    extensionFromContentType(audioRes.headers.get('content-type')) ||
    extensionFromContentType(blob.type) ||
    'webm'

  const form = new FormData()
  form.append('file', blob, `${label}.${extension}`)
  form.append('model', TRANSCRIBE_MODEL)

  const res = await fetch(OPENAI_TRANSCRIBE_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
    },
    body: form,
  })

  const json = await res.json()

  if (!res.ok) {
    throw new Error(
      json?.error?.message || `Transcribing ${label} failed (${res.status}).`
    )
  }

  return json?.text || ''
}

function bytesToBase64(bytes) {
  let binary = ''
  const chunkSize = 0x8000

  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize))
  }

  return btoa(binary)
}

// Left unguided, the model tends to form one holistic impression of
// the submission and then paste that same number into every criterion
// — which is exactly what the descriptive comments in this app were
// NOT doing (they clearly differ per criterion) while the numbers all
// came back "7". This block is shared by both prompts to force the
// scoring itself, not just the prose, to actually reflect that.
const SCORING_DISCIPLINE = [
  'Score every criterion independently. Evaluate and decide the band for each criterion using ONLY the evidence relevant to that specific criterion, one at a time — do not decide a single overall impression first and then copy it into every criterion.',
  "It is normal, and expected, for a real submission to be stronger in some criteria than others. If after honestly scoring each criterion on its own they all happen to land on the exact same number, that's fine — but treat identical scores across the board as a signal to double-check you actually evaluated each one separately rather than defaulted to a gut feeling.",
  'Use the full scale the criteria describe, including any fractional/half-band scores it allows, not just whole numbers — do not round to the nearest whole or "safe middle" value out of caution.',
  "overall_band should be a genuine aggregate of the individual criterion bands you actually gave (following the rubric's own method for combining them if it states one; otherwise average the criteria and round the way the exam type normally does) — it should not be an independently-guessed number that the criteria are then forced to match.",
].join(' ')

// Writing uses the same criterion-by-criterion scoring discipline as Speaking,
// while still returning the detailed comments and language tips that were added later.
const WRITING_DISCIPLINE = [
  'Give a numeric band for the overall writing response and a numeric band for every writing criterion in the rubric. If the rubric is standard IELTS Writing, the expected criteria are Task Achievement/Task Response, Coherence & Cohesion, Lexical Resource, and Grammatical Range & Accuracy; if the teacher uploaded a custom rubric, use its actual criterion names.',
  'Score every criterion independently. Evaluate and decide the band for each criterion using ONLY the evidence relevant to that specific criterion, one at a time — do not decide a single overall impression first and then copy it into every criterion.',
  'Use the full scoring scale described by the uploaded criteria, including half-band scores where the rubric allows them. Do not round each criterion to a whole number or default to a safe middle score.',
  'The overall_band must be a genuine aggregate of the individual criterion bands you actually gave. For standard IELTS Writing, calculate the overall Writing band from the four criterion scores using IELTS weighting/rounding; do not invent an unrelated overall number.',
  'Write each criterion comment as genuine, evidence-based feedback: quote or closely paraphrase actual sentence(s) that show the issue or strength, and explain why the evidence supports that criterion band.',
  'Evaluate every criterion the rubric lists, so nothing is silently skipped. The numeric band must appear in the band field, while the comment remains detailed and actionable.',
].join(' ')

// Shared by both writing and speaking. This is the actual ask from
// this feature: not a generic "practise more grammar" list, but a
// small, specific set of upgrades this particular student can use
// next time, grounded in what they actually wrote or said.
const LANGUAGE_TIPS_INSTRUCTION = [
  'In grammar_structures, give 3 to 6 specific grammatical structures worth this student practising next — chosen because they would concretely raise THIS submission, not generic IELTS advice that could apply to anyone. For each one: name/describe the structure in "tip" (e.g. "a mixed conditional — \'If I had studied harder, I would be in a better job now\'", or "reduced relative clauses to combine short sentences"), write one natural example sentence built from the student\'s own topic or ideas (not a textbook example unrelated to their submission) in "example", and explain in "why" what specific error or missed opportunity in their own submission this addresses.',
  'In useful_collocations, give 3 to 6 natural collocations or fixed phrases the student could use in place of the awkward, repeated, or overly literal wording they actually used. For each one: the collocation itself in "tip", a natural example sentence using it — ideally close to what the student was actually trying to say — in "example", and in "why" name the specific word or phrase from their submission it upgrades.',
  'Every tip, in both lists, must be something this specific student can point to a specific moment in their own submission and say "this is for me" — not filler that could be pasted onto any other student\'s feedback unchanged.',
].join(' ')

function buildWritingPrompt(criteriaText, comment, files = []) {
  const submissionNote =
    files.length > 0
      ? "The student's essay is attached below — either as photos/screenshots (read in order, some may be handwritten; do your best with unclear handwriting rather than refusing to grade) or as an uploaded document file (e.g. Word, PDF, or text). Read whichever form is present."
      : "The attached images are photos or screenshots of the student's actual essay, in reading order. Some may be handwritten — read carefully and do your best with unclear handwriting rather than refusing to grade."

  return [
    "You are an experienced IELTS examiner giving a student detailed, actionable feedback and an IELTS-style numeric band score for their written submission.",
    '',
    "Base your feedback STRICTLY on the grading criteria below — it may be the standard IELTS Writing band descriptors, or the teacher's own custom rubric. Follow whatever criteria it describes, and use its own criterion names in your answer.",
    '',
    '=== GRADING CRITERIA ===',
    criteriaText,
    '=== END OF GRADING CRITERIA ===',
    '',
    submissionNote,
    comment ? `\nThe student added this note for their teacher: "${comment}"` : '',
    '',
    'Give specific, constructive feedback a real examiner would write — reference actual sentences or issues where useful, not generic advice.',
    '',
    WRITING_DISCIPLINE,
    '',
    LANGUAGE_TIPS_INSTRUCTION,
  ]
    .filter(Boolean)
    .join('\n')
}

// Writing Mock Test submissions are typed directly in the app (see
// the "Writing Mock Test" homework type) instead of uploaded as
// photos/files, so they get their own prompt builder — same rubric,
// the same numeric scoring policy (WRITING_DISCIPLINE below still
// applies), just built from typed task text plus whichever task
// prompt(s) the teacher set instead of image content.
function buildWritingMockPrompt(criteriaText, comment, mockEssay, homework) {
  const sections = []

  if (
    mockEssay?.task1_text?.trim() &&
    (homework.mock_task_mode === 'task1' || homework.mock_task_mode === 'full')
  ) {
    sections.push(
      [
        '=== TASK 1 — the student\'s response ===',
        `Prompt given to the student: ${homework.mock_task1_prompt || '(not recorded)'}`,
        '',
        mockEssay.task1_text,
      ].join('\n')
    )
  }

  if (
    mockEssay?.task2_text?.trim() &&
    (homework.mock_task_mode === 'task2' || homework.mock_task_mode === 'full')
  ) {
    sections.push(
      [
        '=== TASK 2 — the student\'s response ===',
        `Prompt given to the student: ${homework.mock_task2_prompt || '(not recorded)'}`,
        '',
        mockEssay.task2_text,
      ].join('\n')
    )
  }

  const modeNote =
    homework.mock_task_mode === 'full'
      ? "The student answered both Task 1 and Task 2 back-to-back under one continuous timer, exactly as in the real exam — evaluate each task on its own terms, then give feedback that reflects both."
      : `The student answered ${homework.mock_task_mode === 'task1' ? 'Task 1' : 'Task 2'} only, as a standalone timed mock test.`

  const chartNote =
    homework.mock_task1_image_url &&
    (homework.mock_task_mode === 'task1' || homework.mock_task_mode === 'full')
      ? 'The Task 1 chart/graph/table/diagram the student was responding to is attached as an image — check whether their response actually describes what it shows.'
      : ''

  return [
    'You are an experienced IELTS examiner giving a student detailed, actionable feedback on a TIMED MOCK WRITING TEST they just completed inside the app — provide both detailed feedback and a numeric band score. The text below is exactly what the student typed, under time pressure and without the ability to paste — judge it as a real timed first-draft response, not a polished essay.',
    '',
    "Base your feedback STRICTLY on the grading criteria below — it may be the standard IELTS Writing band descriptors, or the teacher's own custom rubric. Follow whatever criteria it describes, and use its own criterion names in your answer.",
    '',
    '=== GRADING CRITERIA ===',
    criteriaText,
    '=== END OF GRADING CRITERIA ===',
    '',
    modeNote,
    chartNote,
    '',
    sections.join('\n\n'),
    comment ? `\nThe student added this note for their teacher: "${comment}"` : '',
    '',
    'Give specific, constructive feedback a real examiner would write — reference actual sentences or issues where useful, not generic advice.',
    '',
    WRITING_DISCIPLINE,
    '',
    LANGUAGE_TIPS_INSTRUCTION,
  ]
    .filter(Boolean)
    .join('\n')
}

function buildSpeakingPrompt(criteriaText, transcripts, comment) {
  return [
    "You are an experienced IELTS examiner grading a student's spoken submission.",
    '',
    "Grade STRICTLY according to the grading criteria below — it may be the standard IELTS Speaking band descriptors, or the teacher's own custom rubric. Follow whatever criteria and scoring scale it describes, and use its own criterion names in your answer.",
    '',
    '=== GRADING CRITERIA ===',
    criteriaText,
    '=== END OF GRADING CRITERIA ===',
    '',
    "Below are automatic transcripts of the student's recorded answers, Part 1 through 3. Minor transcription errors (misheard words, missing punctuation) are possible — judge fluency, coherence, vocabulary, and grammar from the words used, and do not penalize the student for likely transcription artifacts. Pronunciation specifically cannot be reliably judged from a transcript alone — score it as a considered estimate based on what the transcript suggests (clarity of the words captured, self-corrections, etc.), and say so plainly in that criterion's comment rather than presenting it as a confident, precise measurement the way the other criteria can be.",
    '',
    transcripts.join('\n\n'),
    comment ? `\nThe student added this note for their teacher: "${comment}"` : '',
    '',
    'Give specific, constructive feedback a real examiner would write.',
    '',
    SCORING_DISCIPLINE,
    '',
    LANGUAGE_TIPS_INSTRUCTION,
  ]
    .filter(Boolean)
    .join('\n')
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const authHeader = req.headers.get('Authorization')

    if (!authHeader) {
      return jsonResponse({ error: 'Missing authorization' }, 401)
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY')
    const openaiKey = Deno.env.get('OPENAI_API_KEY')

    if (!supabaseUrl || !serviceRoleKey || !anonKey) {
      throw new Error('Supabase server environment variables are missing.')
    }

    if (!openaiKey) {
      throw new Error(
        'OPENAI_API_KEY is not set for this function. Run: npx supabase secrets set OPENAI_API_KEY=sk-...'
      )
    }

    // Client representing whoever is calling this — used only to find
    // out who they are.
    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    })

    const {
      data: { user: caller },
      error: callerAuthError,
    } = await userClient.auth.getUser()

    if (callerAuthError || !caller) {
      return jsonResponse({ error: 'Unauthorized' }, 401)
    }

    // Server-side admin client. NEVER expose this key to React/browser
    // code — every actual read/write below goes through this so RLS
    // never gets in the way of the AI's own work.
    const admin = createClient(supabaseUrl, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    })

    const { data: callerProfile, error: callerProfileError } = await admin
      .from('profiles')
      .select('id, role')
      .eq('id', caller.id)
      .maybeSingle()

    if (callerProfileError) throw callerProfileError

    const callerIsTeacher = callerProfile?.role === 'teacher'

    const payload = await req.json().catch(() => ({}))
    const action = payload?.action

    /*
     * ============================================================
     * EXTRACT CRITERIA
     * ============================================================
     */

    if (action === 'extract_criteria') {
      if (!callerIsTeacher) {
        return jsonResponse(
          { error: 'Only teachers can upload grading criteria.' },
          403
        )
      }

      const skill = payload?.skill
      const storagePath = payload?.storagePath
      const fileName =
        typeof payload?.fileName === 'string' && payload.fileName
          ? payload.fileName
          : 'criteria.pdf'

      if (skill !== 'writing' && skill !== 'speaking') {
        return jsonResponse(
          { error: 'skill must be "writing" or "speaking".' },
          400
        )
      }

      if (!storagePath) {
        return jsonResponse({ error: 'storagePath is required.' }, 400)
      }

      const { data: fileBlob, error: downloadError } = await admin.storage
        .from('grading-criteria')
        .download(storagePath)

      if (downloadError || !fileBlob) {
        throw downloadError || new Error('Could not read the uploaded file.')
      }

      const bytes = new Uint8Array(await fileBlob.arrayBuffer())
      const base64 = bytesToBase64(bytes)

      const extraction = await callOpenAiResponses(openaiKey, {
        model: TEXT_MODEL,
        input: [
          {
            role: 'user',
            content: [
              {
                type: 'input_file',
                filename: fileName,
                file_data: `data:application/pdf;base64,${base64}`,
              },
              {
                type: 'input_text',
                text: 'Extract the complete grading criteria / rubric described in this document, verbatim, as plain text. Preserve every band or level, its full description, all criterion names, and any numeric scale. Do not summarize, shorten, or add commentary — output only the criteria content itself.',
              },
            ],
          },
        ],
      })

      const criteriaText = extractOutputText(extraction).trim()

      if (!criteriaText) {
        throw new Error(
          'The AI could not read any criteria text from that file.'
        )
      }

      const { error: upsertError } = await admin
        .from('grading_criteria')
        .upsert(
          {
            skill,
            file_name: fileName,
            file_path: storagePath,
            criteria_text: criteriaText,
            updated_by: caller.id,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'skill' }
        )

      if (upsertError) throw upsertError

      return jsonResponse({ criteria_text: criteriaText })
    }

    /*
     * ============================================================
     * SPEAKING TESTS (2026-11-05, migration_101)
     * ============================================================
     * speaking_voice: the examiner's lines for one set, as natural
     * speech. Each line is made once and kept in the public
     * "speaking-voice" bucket, so every student hears the same voice
     * and later plays cost nothing. Only lines that are really in the
     * set (or the standard test lines) are spoken.
     */

    if (action === 'speaking_voice') {
      const setId = payload?.setId
      const texts = Array.isArray(payload?.texts) ? payload.texts.slice(0, 60) : []

      if (!setId || !texts.length) {
        return jsonResponse({ error: 'setId and texts are required.' }, 400)
      }

      const { data: set, error: setError } = await admin
        .from('speaking_sets')
        .select('content')
        .eq('id', setId)
        .maybeSingle()

      if (setError) throw setError
      if (!set) return jsonResponse({ error: 'Speaking set not found.' }, 404)

      const haystack = JSON.stringify(set.content)
      const urls = {}

      const allowed = [...new Set(texts.map((raw) => String(raw || '').trim()))].filter(
        (text) =>
          text &&
          text.length <= 900 &&
          (haystack.includes(JSON.stringify(text).slice(1, -1)) || SPEAKING_FIXED_LINES.includes(text))
      )

      // Six at a time: a new set's ~35 lines take about 15 seconds once.
      for (let i = 0; i < allowed.length; i += 6) {
        const chunk = allowed.slice(i, i + 6)
        const got = await Promise.all(
          chunk.map((text) => speakingVoiceUrl(admin, supabaseUrl, openaiKey, text).catch(() => null))
        )
        chunk.forEach((text, j) => {
          if (got[j]) urls[text] = got[j]
        })
      }

      return jsonResponse({ urls })
    }

    /*
     * speaking_task: mark a Speaking homework attempt. The recordings
     * (one per question) are transcribed, then marked against the
     * speaking criteria with a band per criterion, a comment and a
     * better version for each answer, "Say it better" sentences and
     * short exercises. Saved on the attempt (results.ai).
     */

    if (action === 'speaking_task') {
      // A speaking mock (2026-11-05, migration_107) is marked the same way;
      // it lives in speaking_mocks instead of homework_attempts.
      const mockId = payload?.mockId
      const attemptId = mockId || payload?.attemptId

      if (!attemptId) {
        return jsonResponse({ error: 'attemptId is required.' }, 400)
      }

      const { data: attempt, error: attemptError } = await admin
        .from(mockId ? 'speaking_mocks' : 'homework_attempts')
        .select('id, user_id, results, submitted_at')
        .eq('id', attemptId)
        .maybeSingle()

      if (attemptError) throw attemptError
      if (!attempt) return jsonResponse({ error: 'Attempt not found.' }, 404)

      if (!callerIsTeacher && attempt.user_id !== caller.id) {
        return jsonResponse({ error: 'Not allowed to mark this attempt.' }, 403)
      }

      const speaking = attempt.results?.speaking
      const answers = Array.isArray(speaking?.answers)
        ? speaking.answers.filter((a) => a && a.url).slice(0, 30)
        : []

      if (!answers.length) {
        return jsonResponse({ error: 'No recordings to mark.' }, 400)
      }

      const save = async (band, ai) => {
        const { error } = mockId
          ? await admin.rpc('save_speaking_mock_feedback', { p_mock_id: mockId, p_band: band, p_ai: ai })
          : await admin.rpc('save_speaking_feedback', {
              p_attempt_id: attemptId,
              p_band: band,
              p_ai: ai,
            })
        if (error) throw error
      }

      await save(null, { status: 'processing', started_at: new Date().toISOString() })

      try {
        // Transcribe a few at a time.
        const transcripts = []
        const transcribeErrors = []
        for (let i = 0; i < answers.length; i += 5) {
          const chunk = answers.slice(i, i + 5)
          const texts = await Promise.all(
            chunk.map((a) =>
              transcribeAudio(openaiKey, a.url, `answer-${i}`).catch((err) => {
                // 2026-11-11: a failed transcription used to look exactly
                // like silence ("No speech was heard"), even when the real
                // cause was the OpenAI account running out of credits.
                transcribeErrors.push(String(err?.message || err))
                return ''
              })
            )
          )
          chunk.forEach((a, j) => transcripts.push({ key: a.key, text: (texts[j] || '').trim() }))
        }

        if (!transcripts.some((t) => t.text)) {
          const why = transcribeErrors.join(' | ')
          if (/credit|quota|billing|insufficient/i.test(why)) {
            throw new Error('AI marking is paused: the OpenAI account has no credits left. Mr Ikromov needs to top it up, then press Try again. (The recordings are fine.)')
          }
          if (/api key|incorrect api|unauthori[sz]ed|invalid_api_key/i.test(why)) {
            throw new Error('AI marking is paused: the OpenAI key is not working. Mr Ikromov needs to check it. (The recordings are fine.)')
          }
          if (transcribeErrors.length >= transcripts.length && why) {
            throw new Error(`The recordings could not be sent for marking: ${why.slice(0, 200)}`)
          }
          throw new Error('No speech was heard in the recordings. Check the microphone and try again.')
        }

        const { data: criteria } = await admin
          .from('grading_criteria')
          .select('criteria_text')
          .eq('skill', 'speaking')
          .maybeSingle()

        const criteriaText = criteria?.criteria_text?.trim() || DEFAULT_SPEAKING_CRITERIA

        const promptText = buildSpeakingTaskPrompt(criteriaText, speaking, answers, transcripts)

        const evaluation = await callOpenAiResponses(openaiKey, {
          model: TEXT_MODEL,
          input: [{ role: 'user', content: [{ type: 'input_text', text: promptText }] }],
          text: {
            format: {
              type: 'json_schema',
              name: 'speaking_task_evaluation',
              strict: true,
              schema: SPEAKING_TASK_SCHEMA,
            },
          },
        })

        const result = parseJsonLoose(extractOutputText(evaluation))
        const band = Math.max(0, Math.min(9, Math.round(Number(result.overall_band) * 2) / 2))

        const ai = {
          status: 'done',
          graded_at: new Date().toISOString(),
          transcripts,
          ...result,
          overall_band: band,
        }

        await save(Number.isFinite(band) ? band : null, ai)

        return jsonResponse({ ai })
      } catch (err) {
        const message = err?.message || 'Marking failed.'
        await save(null, { status: 'error', error: message }).catch(() => {})
        return jsonResponse({ error: message }, 500)
      }
    }

    /*
     * writing_task (2026-11-05): mark a Writing Task 1 / Task 2 page
     * handed in as homework. The essay is the text saved on the attempt;
     * the page sends its question (and, for Task 1, the graphic and the
     * book's sample answer). Saved on the attempt (results.ai, band).
     */

    /*
     * practice_check (29 Dec 2026, migration_175): AI checking for the practice pages, paid with
     * the student's daily AI stars (6 a day; Task 1, Task 2 and each Speaking part cost 1).
     * The star is taken on the server first and given back if marking fails.
     * Called through the practice-ai-check function (same body, plus action).
     */
    if (action === 'practice_check') {
      let note = null
      const kind = ['task1', 'task2', 'speaking'].includes(payload?.kind) ? payload.kind : null
      const part = kind === 'speaking' ? Math.min(3, Math.max(1, Number(payload?.part) || 1)) : null
      const source = String(payload?.source || '').slice(0, 200)
      const prompt = String(payload?.prompt || '').slice(0, 3000)
      const sample = String(payload?.sample || '').slice(0, 6000)
      const image = kind === 'task1' && typeof payload?.image_url === 'string'
        && /^data:image\/(png|jpe?g|webp|gif);base64,/.test(payload.image_url) && payload.image_url.length < 2_000_000 ? payload.image_url : null
      const text = String(payload?.text || '').trim().slice(0, 12000)
      const audio = typeof payload?.audio === 'string' && /^data:audio\/[a-z0-9.+-]+(;[^,]*)?;base64,/i.test(payload.audio) && payload.audio.length < 9_000_000 ? payload.audio : null
      const stars = async () => {
        const { data } = await userClient.rpc('practice_stars_today')
        return data || { left: 0 }
      }

      if (!kind) return jsonResponse({ ok: false, error: 'bad_input', message: 'kind must be task1, task2 or speaking.' }, 400)
      const words = text ? text.split(/\s+/).length : 0
      if (kind !== 'speaking' && words < 20) return jsonResponse({ ok: false, error: 'bad_input', message: 'The answer is too short to check (under 20 words).' }, 400)
      // 30 Dec 2026: a whole Speaking part from the Practice Bank, as the student's own recordings in storage
      // (submissions/<their id>/...), one star for the part. Only the caller's own files are accepted.
      const ownBase = `${Deno.env.get('SUPABASE_URL')}/storage/v1/object/public/submissions/${caller.id}/`
      const partAnswers = kind === 'speaking' && Array.isArray(payload?.answers)
        ? payload.answers
            .filter((a) => a && typeof a.url === 'string' && a.url.startsWith(ownBase) && !a.url.includes('..'))
            .slice(0, 16)
            .map((a, i) => ({ key: String(a.key || `a${i + 1}`).slice(0, 40), part, q: String(a.q || '').slice(0, 600), url: a.url, secs: Number(a.secs) || 0 }))
        : []
      if (kind === 'speaking' && !audio && !partAnswers.length && words < 5) return jsonResponse({ ok: false, error: 'bad_input', message: 'Record your answer first.' }, 400)

      const { data: checkId, error: takeError } = await admin.rpc('practice_ai_take', { p_student: caller.id, p_kind: kind, p_part: part, p_source: source })
      if (takeError) throw takeError
      if (!checkId) {
        const s = await stars()
        return jsonResponse({ ok: false, error: 'no_stars', stars_left: 0, resets_at: s.resets_at })
      }

      try {
        let result
        let transcript = null
        if (kind === 'speaking' && partAnswers.length) {
          const transcripts = []
          const errs = []
          for (let i = 0; i < partAnswers.length; i += 5) {
            const chunk = partAnswers.slice(i, i + 5)
            const texts = await Promise.all(chunk.map((a) => transcribeAudio(openaiKey, a.url, `answer-${i}`).catch((err) => { errs.push(String(err?.message || err)); return '' })))
            chunk.forEach((a, j) => transcripts.push({ key: a.key, text: (texts[j] || '').trim() }))
          }
          if (!transcripts.some((t) => t.text)) throw new Error(errs.length ? `The recordings could not be sent for marking: ${errs.join(' | ').slice(0, 200)}` : 'No speech was heard in the recordings. Check the microphone and try again.')
          transcript = transcripts.map((t) => t.text).join('\n')
          const { data: crit } = await admin.from('grading_criteria').select('criteria_text').eq('skill', 'speaking').maybeSingle()
          const criteriaText = crit?.criteria_text?.trim() || DEFAULT_SPEAKING_CRITERIA
          const promptText = buildSpeakingTaskPrompt(criteriaText, { part: `part${part}` }, partAnswers, transcripts) + SPEAKING_INTEGRITY_NOTE
          const evaluation = await callOpenAiResponses(openaiKey, {
            model: TEXT_MODEL,
            input: [{ role: 'user', content: [{ type: 'input_text', text: promptText }] }],
            text: { format: { type: 'json_schema', name: 'speaking_task_evaluation', strict: true, schema: withIntegrity(SPEAKING_TASK_SCHEMA) } },
          })
          result = parseJsonLoose(extractOutputText(evaluation))
        } else if (kind === 'speaking') {
          transcript = text
          if (audio) {
            const [head, b64] = audio.split(',')
            const mime = head.slice(5).split(';')[0]
            const bin = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))
            const ext = extensionFromContentType(mime) || 'webm'
            const form = new FormData()
            form.append('file', new Blob([bin], { type: mime }), `answer.${ext}`)
            form.append('model', TRANSCRIBE_MODEL)
            const tr = await fetch(OPENAI_TRANSCRIBE_URL, { method: 'POST', headers: { Authorization: `Bearer ${openaiKey}` }, body: form })
            const tj = await tr.json()
            if (!tr.ok) throw new Error(tj?.error?.message || `Transcribing failed (${tr.status}).`)
            transcript = String(tj?.text || '').trim()
          }
          const { data: crit } = await admin.from('grading_criteria').select('criteria_text').eq('skill', 'speaking').maybeSingle()
          const criteriaText = crit?.criteria_text?.trim() || DEFAULT_SPEAKING_CRITERIA
          const answers = [{ key: 'a1', part, q: prompt || `Part ${part} question`, secs: Number(payload?.secs) || 0 }]
          const promptText = buildSpeakingTaskPrompt(criteriaText, { part: `part${part}` }, answers, [{ key: 'a1', text: transcript || '' }]) + SPEAKING_INTEGRITY_NOTE
          const evaluation = await callOpenAiResponses(openaiKey, {
            model: TEXT_MODEL,
            input: [{ role: 'user', content: [{ type: 'input_text', text: promptText }] }],
            text: { format: { type: 'json_schema', name: 'speaking_task_evaluation', strict: true, schema: withIntegrity(SPEAKING_TASK_SCHEMA) } },
          })
          result = parseJsonLoose(extractOutputText(evaluation))
        } else {
          const { data: crit } = await admin.from('grading_criteria').select('criteria_text').eq('skill', 'writing').maybeSingle()
          const criteriaText = crit?.criteria_text?.trim() || DEFAULT_WRITING_CRITERIA
          const content = [{ type: 'input_text', text: buildWritingTaskPrompt(criteriaText, { task: kind, question: prompt, taskType: String(payload?.taskType || '').slice(0, 120), sample, essay: text, words, hasImage: Boolean(image) }) + WRITING_INTEGRITY_NOTE }]
          if (image) content.push({ type: 'input_image', image_url: image, detail: 'high' })
          const evaluation = await callOpenAiResponses(openaiKey, {
            model: TEXT_MODEL,
            input: [{ role: 'user', content }],
            text: { format: { type: 'json_schema', name: 'writing_task_evaluation', strict: true, schema: withIntegrity(WRITING_TASK_SCHEMA) } },
          })
          result = parseJsonLoose(extractOutputText(evaluation))
        }
        note = takeIntegrity(result)
        const band = Math.max(0, Math.min(9, Math.round(Number(result.overall_band) * 2) / 2))
        const out = { ...result, band: Number.isFinite(band) ? band : null, overall_band: Number.isFinite(band) ? band : null, words: kind === 'speaking' ? undefined : words, transcript: transcript ?? undefined }
        await admin.rpc('practice_ai_finish', { p_id: checkId, p_band: out.band, p_result: out })
        // How the work was done (sent by the page) and the AI note: a flagged check waits for the teacher.
        const process = payload?.process && typeof payload.process === 'object' && JSON.stringify(payload.process).length < 2000 ? payload.process : null
        const { data: flags } = await admin.rpc('practice_ai_integrity', { p_id: checkId, p_process: process, p_note: note, p_answer: kind === 'speaking' ? transcript || '' : text })
        const s = await stars()
        return jsonResponse({ ok: true, stars_left: s.left, result: out, held: Array.isArray(flags) && flags.length > 0 })
      } catch (err) {
        await admin.rpc('practice_ai_refund', { p_id: checkId }).catch(() => {})
        const s = await stars().catch(() => ({}))
        return jsonResponse({ ok: false, error: 'ai_failed', message: err?.message || 'Checking failed. Your star was given back.', stars_left: s.left })
      }
    }

    if (action === 'writing_task') {
      const attemptId = payload?.attemptId
      const task = payload?.task === 'task1' ? 'task1' : 'task2'
      const question = String(payload?.question || '').slice(0, 3000)
      const taskType = String(payload?.taskType || '').slice(0, 120)
      const sample = String(payload?.sample || '').slice(0, 6000)
      const image = typeof payload?.image === 'string' && /^data:image\/(png|jpe?g|webp|gif);base64,/.test(payload.image) && payload.image.length < 2_000_000 ? payload.image : null

      if (!attemptId) {
        return jsonResponse({ error: 'attemptId is required.' }, 400)
      }

      const { data: attempt, error: attemptError } = await admin
        .from('homework_attempts')
        .select('id, user_id, results')
        .eq('id', attemptId)
        .maybeSingle()

      if (attemptError) throw attemptError
      if (!attempt) return jsonResponse({ error: 'Attempt not found.' }, 404)

      if (!callerIsTeacher && attempt.user_id !== caller.id) {
        return jsonResponse({ error: 'Not allowed to mark this attempt.' }, 403)
      }

      const essay = String(attempt.results?.texts?.[0]?.text || '').trim()
      const words = essay ? essay.split(/\s+/).length : 0
      if (words < 20) {
        return jsonResponse({ error: 'The essay is too short to mark (under 20 words).' }, 400)
      }

      const save = async (band, ai) => {
        const { error } = await admin.rpc('save_speaking_feedback', {
          p_attempt_id: attemptId,
          p_band: band,
          p_ai: ai,
        })
        if (error) throw error
      }

      await save(null, { status: 'processing', started_at: new Date().toISOString() })

      try {
        const { data: criteria } = await admin
          .from('grading_criteria')
          .select('criteria_text')
          .eq('skill', 'writing')
          .maybeSingle()

        const criteriaText = criteria?.criteria_text?.trim() || DEFAULT_WRITING_CRITERIA

        const content = [
          {
            type: 'input_text',
            text: buildWritingTaskPrompt(criteriaText, { task, question, taskType, sample, essay, words, hasImage: Boolean(image) }),
          },
        ]
        if (image && task === 'task1') {
          content.push({ type: 'input_image', image_url: image, detail: 'high' })
        }

        const evaluation = await callOpenAiResponses(openaiKey, {
          model: TEXT_MODEL,
          input: [{ role: 'user', content }],
          text: {
            format: {
              type: 'json_schema',
              name: 'writing_task_evaluation',
              strict: true,
              schema: WRITING_TASK_SCHEMA,
            },
          },
        })

        const result = parseJsonLoose(extractOutputText(evaluation))
        const band = Math.max(0, Math.min(9, Math.round(Number(result.overall_band) * 2) / 2))
        const ai = { status: 'done', graded_at: new Date().toISOString(), task, words, ...result, overall_band: band }

        await save(Number.isFinite(band) ? band : null, ai)

        return jsonResponse({ ai })
      } catch (err) {
        const message = err?.message || 'Marking failed.'
        await save(null, { status: 'error', error: message }).catch(() => {})
        return jsonResponse({ error: message }, 500)
      }
    }

    /*
     * ============================================================
     * PRACTICE COURSE (2026-12-18, migration_148)
     * ============================================================
     * pcourse_voice    : the examiner's lines of a lesson's speaking topic.
     * pcourse_writing  : mark one handed-in Writing task of a lesson.
     * pcourse_speaking : mark one handed-in Speaking topic of a lesson.
     * The question, chart and model answer come from pcourse_answers on the
     * server, never from the student's page. Saved on pcourse_results.
     */

    if (action === 'pcourse_voice') {
      const texts = Array.isArray(payload?.texts) ? payload.texts.slice(0, 40).map((t) => String(t || '').trim()) : []
      const n = Number(payload?.n)
      const { data: open } = await userClient.rpc('pcourse_speaking_set', { p_step: payload?.stepId, p_n: n })
      if (!open || !texts.length) return jsonResponse({ error: 'This lesson is not open.' }, 403)
      const haystack = JSON.stringify(open)
      const allowed = [...new Set(texts)].filter(
        (t) => t && t.length <= 900 && (haystack.includes(JSON.stringify(t).slice(1, -1)) || SPEAKING_FIXED_LINES.includes(t))
      )
      const urls = {}
      for (let i = 0; i < allowed.length; i += 6) {
        const chunk = allowed.slice(i, i + 6)
        const got = await Promise.all(chunk.map((t) => speakingVoiceUrl(admin, supabaseUrl, openaiKey, t).catch(() => null)))
        chunk.forEach((t, j) => {
          if (got[j]) urls[t] = got[j]
        })
      }
      return jsonResponse({ urls })
    }

    /*
     * fcourse_voice: Foundation speaking questions that have no recording of their own (2026-12-29).
     * The lesson page is opened as the caller, so only somebody who may open the lesson gets a voice,
     * and only words that are really in that page are spoken.
     */
    if (action === 'fcourse_voice') {
      const texts = Array.isArray(payload?.texts) ? payload.texts.slice(0, 20).map((t) => String(t || '').trim()) : []
      const lesson = Number(payload?.lesson)
      const kind = payload?.kind === 'class' ? 'class' : 'workbook'
      if (!texts.length || !Number.isInteger(lesson) || lesson < 1 || lesson > 36) return jsonResponse({ error: 'lesson and texts are required.' }, 400)
      const { data: file } = await userClient.storage.from('fcourse').download(`lesson-${String(lesson).padStart(2, '0')}/${kind}.html`)
      if (!file) return jsonResponse({ error: 'This lesson is not open.' }, 403)
      const page = await file.text()
      const inPage = (t) => {
        const json = JSON.stringify(t).slice(1, -1)
        const ascii = json.replace(/[^\x00-\x7f]/g, (c) => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0')) // some pages keep ’ as \u2019
        return page.includes(t) || page.includes(json) || page.includes(ascii)
      }
      // The Part 2 card is read as one line made of its title, points and last point.
      const pieces = (t) =>
        t
          .replace('. You should say: ', '; ')
          .split('; ')
          .map((x, i, all) => (i && i === all.length - 1 ? x.replace(/\.$/, '').replace(/^and explain /i, '') : x).trim())
          .filter(Boolean)
      const allowed = [...new Set(texts)].filter((t) => t && t.length <= 900 && (inPage(t) || (t.includes('. You should say: ') && pieces(t).every(inPage))))
      const urls = {}
      for (let i = 0; i < allowed.length; i += 6) {
        const chunk = allowed.slice(i, i + 6)
        const got = await Promise.all(chunk.map((t) => speakingVoiceUrl(admin, supabaseUrl, openaiKey, t).catch(() => null)))
        chunk.forEach((t, j) => {
          if (got[j]) urls[t] = got[j]
        })
      }
      return jsonResponse({ urls })
    }

    // An extra essay (migration_149). The question comes from the page, like writing_task above.
    if (action === 'pcourse_extra_writing') {
      const task = payload?.task === 'task1' ? 'task1' : 'task2'
      const { data: row, error: rowError } = await admin.from('pcourse_extras').select('id, student_id, results').eq('id', payload?.extraId).maybeSingle()
      if (rowError) throw rowError
      if (!row) return jsonResponse({ error: 'Extra task not found.' }, 404)
      if (!callerIsTeacher && row.student_id !== caller.id) return jsonResponse({ error: 'Not allowed to mark this.' }, 403)
      const before = row.results?.ai
      if (before?.status === 'done' && !callerIsTeacher) return jsonResponse({ ai: before })
      if (before?.status === 'processing' && Date.now() - Date.parse(before.started_at || 0) < 180000) return jsonResponse({ ai: before })
      const essay = String(row.results?.texts?.[0]?.text || '').trim()
      const words = essay ? essay.split(/\s+/).length : 0
      if (words < 20) return jsonResponse({ error: 'The essay is too short to mark (under 20 words).' }, 400)
      const save = async (band, ai) => {
        const { error } = await admin.rpc('pcourse_save_extra_ai', { p_id: row.id, p_band: band, p_ai: ai })
        if (error) throw error
      }
      await save(null, { status: 'processing', task, started_at: new Date().toISOString() })
      try {
        const { data: criteria } = await admin.from('grading_criteria').select('criteria_text').eq('skill', 'writing').maybeSingle()
        const image = task === 'task1' && typeof payload?.image === 'string' && /^data:image\/(png|jpe?g|webp|gif);base64,/.test(payload.image) && payload.image.length < 2_000_000 ? payload.image : null
        const content = [
          {
            type: 'input_text',
            text: buildWritingTaskPrompt(criteria?.criteria_text?.trim() || DEFAULT_WRITING_CRITERIA, {
              task,
              question: String(payload?.question || '').slice(0, 3000),
              taskType: String(payload?.taskType || '').slice(0, 120),
              sample: String(payload?.sample || '').slice(0, 6000),
              essay,
              words,
              hasImage: Boolean(image),
            }),
          },
        ]
        if (image) content.push({ type: 'input_image', image_url: image, detail: 'high' })
        const evaluation = await callOpenAiResponses(openaiKey, {
          model: TEXT_MODEL,
          input: [{ role: 'user', content }],
          text: { format: { type: 'json_schema', name: 'writing_task_evaluation', strict: true, schema: WRITING_TASK_SCHEMA } },
        })
        const result = parseJsonLoose(extractOutputText(evaluation))
        const raw = Math.max(0, Math.min(9, Math.round(Number(result.overall_band) * 2) / 2))
        const band = Number.isFinite(raw) ? raw : null
        const ai = { status: 'done', graded_at: new Date().toISOString(), task, words, ...result, overall_band: band }
        await save(band, ai)
        return jsonResponse({ ai })
      } catch (err) {
        const message = err?.message || 'Marking failed.'
        await save(null, { status: 'error', error: message, task }).catch(() => {})
        return jsonResponse({ error: message }, 500)
      }
    }

    if (action === 'pcourse_writing' || action === 'pcourse_speaking') {
      const { data: row, error: rowError } = await admin
        .from('pcourse_results')
        .select('id, student_id, step_id, part, attempt_no, results')
        .eq('id', payload?.resultId)
        .maybeSingle()
      if (rowError) throw rowError
      if (!row) return jsonResponse({ error: 'Result not found.' }, 404)
      if (!callerIsTeacher && row.student_id !== caller.id) return jsonResponse({ error: 'Not allowed to mark this.' }, 403)

      const writing = action === 'pcourse_writing'
      const m = /^(writing|speaking)([12])$/.exec(row.part)
      if (!m || m[1] !== (writing ? 'writing' : 'speaking')) return jsonResponse({ error: 'This part is not marked by AI.' }, 400)

      // One AI call per hand-in: a finished one is returned, a running one is left alone.
      const before = row.results?.ai
      if (before?.status === 'done' && !callerIsTeacher) return jsonResponse({ ai: before })
      if (before?.status === 'processing' && Date.now() - Date.parse(before.started_at || 0) < 180000) {
        return jsonResponse({ ai: before })
      }

      const save = async (band, ai) => {
        const { error } = await admin.rpc('pcourse_save_ai', { p_id: row.id, p_band: band, p_ai: ai })
        if (error) throw error
      }
      const task = writing ? (m[2] === '1' ? 'task1' : 'task2') : undefined
      await save(null, { status: 'processing', task, started_at: new Date().toISOString() })

      try {
        const { data: criteria } = await admin.from('grading_criteria').select('criteria_text').eq('skill', m[1]).maybeSingle()
        let content
        let extra = {}

        if (writing) {
          const essay = String(row.results?.texts?.[0]?.text || '').trim()
          const words = essay ? essay.split(/\s+/).length : 0
          const { data: source, error: sourceError } = await admin.from('pcourse_answers').select('w:content->W').eq('step_id', row.step_id).maybeSingle()
          if (sourceError) throw sourceError
          const w = source?.w || {}
          const strip = (h) => String(h || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 6000)
          const image = task === 'task1' && /^data:image\/(png|jpe?g|webp|gif);base64,/.test(w.image || '') ? w.image : null
          content = [
            {
              type: 'input_text',
              text: buildWritingTaskPrompt(criteria?.criteria_text?.trim() || DEFAULT_WRITING_CRITERIA, {
                task,
                question: task === 'task1' ? w.q1 : w.q2,
                taskType: '',
                sample: strip(task === 'task1' ? w.m1 : w.m2),
                essay,
                words,
                hasImage: Boolean(image),
              }) + WRITING_INTEGRITY_NOTE,
            },
          ]
          if (image) content.push({ type: 'input_image', image_url: image, detail: 'high' })
          extra = { task, words }
        } else {
          const speaking = row.results?.speaking
          // Only recordings from this site's own storage, in the student's own folder.
          const base = `${supabaseUrl}/storage/v1/object/public/submissions/${row.student_id}/`
          const answers = (Array.isArray(speaking?.answers) ? speaking.answers : []).filter((a) => String(a?.url || '').startsWith(base)).slice(0, 30)
          if (!answers.length) throw new Error('No recordings to mark.')
          const transcripts = []
          const problems = []
          for (let i = 0; i < answers.length; i += 5) {
            const chunk = answers.slice(i, i + 5)
            const texts = await Promise.all(
              chunk.map((a) =>
                transcribeAudio(openaiKey, a.url, `answer-${i}`).catch((err) => {
                  problems.push(String(err?.message || err))
                  return ''
                })
              )
            )
            chunk.forEach((a, j) => transcripts.push({ key: a.key, text: (texts[j] || '').trim() }))
          }
          if (!transcripts.some((t) => t.text)) {
            if (/credit|quota|billing|insufficient/i.test(problems.join(' '))) {
              throw new Error('AI marking is paused: the OpenAI account has no credits left. (The recordings are fine.)')
            }
            throw new Error(problems.length ? `The recordings could not be sent for marking: ${problems[0].slice(0, 200)}` : 'No speech was heard in the recordings. Check the microphone and try again.')
          }
          content = [{ type: 'input_text', text: buildSpeakingTaskPrompt(criteria?.criteria_text?.trim() || DEFAULT_SPEAKING_CRITERIA, { ...speaking, part: 'Parts 2 and 3' }, answers, transcripts) + SPEAKING_INTEGRITY_NOTE }]
          extra = { transcripts }
        }

        const evaluation = await callOpenAiResponses(openaiKey, {
          model: TEXT_MODEL,
          input: [{ role: 'user', content }],
          text: {
            format: {
              type: 'json_schema',
              name: writing ? 'writing_task_evaluation' : 'speaking_task_evaluation',
              strict: true,
              schema: withIntegrity(writing ? WRITING_TASK_SCHEMA : SPEAKING_TASK_SCHEMA),
            },
          },
        })
        const result = parseJsonLoose(extractOutputText(evaluation))
        const note = takeIntegrity(result)
        const raw = Math.max(0, Math.min(9, Math.round(Number(result.overall_band) * 2) / 2))
        const band = Number.isFinite(raw) ? raw : null
        const ai = { status: 'done', graded_at: new Date().toISOString(), ...extra, ...result, overall_band: band }
        await save(band, ai)
        // The private note goes to the teacher's "Things to check" (first tries only, like the other hints).
        if (note?.suspicious && row.attempt_no === 1) {
          await admin
            .from('pcourse_flags')
            .upsert({ student_id: row.student_id, step_id: row.step_id, part: row.part, reason: writing ? 'ai_writing' : 'ai_speaking', detail: { confidence: note.confidence, signs: note.signs } }, { onConflict: 'student_id,step_id,part,reason', ignoreDuplicates: true })
            .then(({ error }) => error && console.error('ai note', error.message))
        }
        return jsonResponse({ ai })
      } catch (err) {
        const message = err?.message || 'Marking failed.'
        await save(null, { status: 'error', error: message, task }).catch(() => {})
        return jsonResponse({ error: message }, 500)
      }
    }

    // Foundation course (migration_153): handles action 'fcourse_mark' only
    const fc = await handleFcourse({ action, payload, admin, caller, callerIsTeacher, openaiKey, jsonResponse, deps: { TEXT_MODEL, DEFAULT_WRITING_CRITERIA, DEFAULT_SPEAKING_CRITERIA, WRITING_TASK_SCHEMA, SPEAKING_TASK_SCHEMA, callOpenAiResponses, extractOutputText, parseJsonLoose, transcribeAudio, buildWritingTaskPrompt, buildSpeakingTaskPrompt } })
    if (fc) return fc

    /*
     * ============================================================
     * EVALUATE
     * ============================================================
     */

    if (action === 'evaluate') {
      const submissionId = payload?.submissionId

      if (!submissionId) {
        return jsonResponse({ error: 'submissionId is required.' }, 400)
      }

      const { data: submission, error: submissionError } = await admin
        .from('submissions')
        .select('*')
        .eq('id', submissionId)
        .maybeSingle()

      if (submissionError) throw submissionError

      if (!submission) {
        return jsonResponse({ error: 'Submission not found.' }, 404)
      }

      const canTrigger =
        callerIsTeacher || submission.student_id === caller.id

      if (!canTrigger) {
        return jsonResponse(
          { error: 'Not allowed to evaluate this submission.' },
          403
        )
      }

      const { data: homework, error: homeworkError } = await admin
        .from('homeworks')
        .select('*')
        .eq('id', submission.homework_id)
        .maybeSingle()

      if (homeworkError) throw homeworkError

      if (!homework) {
        return jsonResponse({ error: 'Homework not found.' }, 404)
      }

      if (!homework.ai_eval_enabled) {
        return jsonResponse({
          skipped: true,
          reason: 'AI grading is not enabled for this homework.',
        })
      }

      const skill = homework.enable_speaking ? 'speaking' : 'writing'

      await admin
        .from('submissions')
        .update({ ai_status: 'processing', ai_error: null })
        .eq('id', submissionId)

      try {
        const { data: criteria, error: criteriaError } = await admin
          .from('grading_criteria')
          .select('criteria_text')
          .eq('skill', skill)
          .maybeSingle()

        if (criteriaError) throw criteriaError

        const criteriaText = criteria?.criteria_text?.trim()

        if (!criteriaText) {
          throw new Error(
            `No ${skill} grading criteria has been uploaded yet. Upload one from the AI Grading tab.`
          )
        }

        let result

        if (skill === 'speaking') {
          const parts = [
            { key: 'audio_part1_url', label: 'Part 1' },
            { key: 'audio_part2_url', label: 'Part 2' },
            { key: 'audio_part3_url', label: 'Part 3' },
          ]

          const transcripts = []

          for (const part of parts) {
            const url = submission[part.key]
            if (!url) continue

            const text = await transcribeAudio(openaiKey, url, part.label)
            transcripts.push(`${part.label}:\n${text || '(no speech detected)'}`)
          }

          if (!transcripts.length) {
            throw new Error(
              'No speaking recordings were submitted to evaluate.'
            )
          }

          const promptText = buildSpeakingPrompt(
            criteriaText,
            transcripts,
            submission.comment
          )

          const evaluation = await callOpenAiResponses(openaiKey, {
            model: TEXT_MODEL,
            input: [
              { role: 'user', content: [{ type: 'input_text', text: promptText }] },
            ],
            text: {
              format: {
                type: 'json_schema',
                name: 'speaking_evaluation',
                strict: true,
                schema: SPEAKING_EVALUATION_SCHEMA,
              },
            },
          })

          result = parseJsonLoose(extractOutputText(evaluation))
        } else if (homework.homework_type === 'writing_mock') {
          const mockEssay = submission.mock_essay || {}

          const hasText = Boolean(
            mockEssay.task1_text?.trim() || mockEssay.task2_text?.trim()
          )

          if (!hasText) {
            throw new Error(
              'No mock test answer was submitted to evaluate.'
            )
          }

          const promptText = buildWritingMockPrompt(
            criteriaText,
            submission.comment,
            mockEssay,
            homework
          )

          const content = [{ type: 'input_text', text: promptText }]

          // Give the model the actual Task 1 chart/graph so it can
          // judge whether the response describes what's really there,
          // the same way a human examiner would glance at it.
          if (
            homework.mock_task1_image_url &&
            (homework.mock_task_mode === 'task1' ||
              homework.mock_task_mode === 'full')
          ) {
            content.push({
              type: 'input_image',
              image_url: homework.mock_task1_image_url,
              detail: 'high',
            })
          }

          const evaluation = await callOpenAiResponses(openaiKey, {
            model: TEXT_MODEL,
            input: [{ role: 'user', content }],
            text: {
              format: {
                type: 'json_schema',
                name: 'writing_evaluation',
                strict: true,
                schema: WRITING_EVALUATION_SCHEMA,
              },
            },
          })

          result = parseJsonLoose(extractOutputText(evaluation))
        } else {
          const images = submission.screenshot_urls || []
          const files = (submission.submission_files || []).filter(
            (f) => f?.url
          )

          if (!images.length && !files.length) {
            throw new Error(
              'No essay photos or files were submitted to evaluate.'
            )
          }

          const promptText = buildWritingPrompt(
            criteriaText,
            submission.comment,
            files
          )

          const content = [
            { type: 'input_text', text: promptText },
            ...images.map((url) => ({
              type: 'input_image',
              image_url: url,
              detail: 'high',
            })),
            // A student can submit the essay as an uploaded document
            // (docx, pdf, txt, ...) instead of, or alongside, photos.
            // OpenAI fetches the file itself from this public Supabase
            // Storage URL and extracts its text — no need to download
            // or base64-encode it ourselves.
            ...files.map((f) => ({
              type: 'input_file',
              file_url: f.url,
            })),
          ]

          const evaluation = await callOpenAiResponses(openaiKey, {
            model: TEXT_MODEL,
            input: [{ role: 'user', content }],
            text: {
              format: {
                type: 'json_schema',
                name: 'writing_evaluation',
                strict: true,
                schema: WRITING_EVALUATION_SCHEMA,
              },
            },
          })

          result = parseJsonLoose(extractOutputText(evaluation))
        }

        await admin
          .from('submissions')
          .update({
            ai_status: 'done',
            ai_result: result,
            ai_evaluated_at: new Date().toISOString(),
            ai_error: null,
          })
          .eq('id', submissionId)

        return jsonResponse({ ok: true, result })
      } catch (evalError) {
        console.error('AI evaluation failed:', evalError)

        await admin
          .from('submissions')
          .update({
            ai_status: 'error',
            ai_error: evalError?.message || 'AI evaluation failed.',
          })
          .eq('id', submissionId)

        return jsonResponse(
          { error: evalError?.message || 'AI evaluation failed.' },
          500
        )
      }
    }

    return jsonResponse({ error: `Unknown action "${action}".` }, 400)
  } catch (err) {
    console.error('ai-grading error:', err)
    return jsonResponse({ error: err?.message || 'Unexpected error.' }, 500)
  }
})
