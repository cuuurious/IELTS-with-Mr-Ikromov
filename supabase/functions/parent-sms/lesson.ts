// supabase/functions/parent-sms/lesson.ts
//
// Automatic message to a parent before every lesson.
// Pure logic + a thin Supabase adapter. Nothing here talks to Eskiz: the caller passes a `send` function.
// Used by index.ts in mode 'lesson' (cron or teacher).
//
// Safety switches (table parent_msg_settings, one row):
//   enabled   false -> nothing at all happens
//   dry_run   true  -> decide + write log rows (kind 'dry_run'), send nothing
//   test_mode true  -> every SMS goes to test_phone instead of the parent, at most TEST_LIMIT per run (kind 'test')
// A teacher call (not cron) can never send: it is forced to preview (no log, no SMS).

export const TEST_LIMIT = 3
export const MAX_TRIES = 3    // a message Eskiz refused is tried again on later runs, at most this many times a day
export const MAX_UZ = 160   // plain ASCII Uzbek: 1 SMS
export const MAX_RU = 134   // Cyrillic: 2 SMS (67 per part when joined)

export type Fact = {
  student_id: string; group_id: string; group_name: string
  child_name: string; parent_name: string; phone: string | null; lang: 'uz' | 'ru'
  next_class: string | null; send_at: string | null; situation: 'A' | 'B' | 'C' | 'D' | 'E' | null
  e_kinds: string[]; has: string[]
  qolgan: number; streak: number; ball: number; oldingi: number; inactive_days: number | null
  skip: string | null
}
export type Template = {
  id: string; situation: string; lang: string; pos: number
  e_kind: string | null; needs: string[]; body: string; active: boolean
}
export type Settings = {
  enabled: boolean; dry_run: boolean; test_mode: boolean; test_phone: string | null
  hours_before: number; not_before: string; max_negative_per_week: number
}
export type HistoryRow = { student_id: string; template_id: string | null; situation: string | null; created_at: string; status: string; kind: string }
export type LogRow = Record<string, unknown>
export type Db = {
  getSettings(): Promise<Settings | null>
  facts(nowIso: string): Promise<Fact[]>
  templates(): Promise<Template[]>
  history(studentIds: string[], sinceIso: string): Promise<HistoryRow[]>
  insertLog(row: LogRow): Promise<{ id: string } | { conflict: true }>
  updateLog(id: string, patch: LogRow): Promise<void>
}
export type Sender = (phone: string, text: string) => Promise<{ ok: boolean; id?: string | null; error?: string }>

const NEGATIVE = ['B', 'C', 'D']

// Tashkent calendar date (YYYY-MM-DD) of an instant.
export function tashkentDate(d: Date) {
  return new Date(d.getTime() + 5 * 3600 * 1000).toISOString().slice(0, 10)
}

// Number of SMS parts. Plain ASCII: 160 per single, 153 per part when joined. Otherwise Unicode: 70 / 67.
export function smsParts(text: string) {
  const ascii = /^[\x20-\x7e]*$/.test(text)
  const single = ascii ? 160 : 70, joined = ascii ? 153 : 67
  return text.length <= single ? 1 : Math.ceil(text.length / joined)
}

const cap = (s: string) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s)

// Fills the placeholders. {ota} is capitalised when it starts a sentence.
export function render(body: string, f: Fact) {
  const fallbackParent = f.lang === 'ru' ? 'Родители' : 'ota-ona'
  const parent = (f.parent_name || '').trim() || fallbackParent
  const vars: Record<string, string> = {
    ism: (f.child_name || '').trim(),
    dars: 'bugungi dars',
    den: 'сегодня',
    qolgan: String(f.qolgan),
    seriya: String(f.streak),
    ball: String(f.ball),
    oldingi: String(f.oldingi),
  }
  let out = body.replace(/\{ota\}/g, (_m, offset: number) => {
    const before = body.slice(0, offset).trimEnd()
    const starts = before === '' || /[.!?]$/.test(before)
    return starts ? cap(parent) : (parent === fallbackParent && f.lang === 'ru' ? 'родители' : parent)
  })
  out = out.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? vars[k] : m))
  out = out.replace(/\s+/g, ' ').trim()
  // a filled-in word (e.g. 'ertangi dars') can land at the start of a sentence: capitalise every sentence start
  return out.replace(/(^|[.!?] )([a-zа-яё])/g, (_m, a: string, b: string) => a + b.toUpperCase())
}

// Can this template be used for this student right now? (facts it needs exist, E condition, length, no leftovers)
export function usable(t: Template, f: Fact) {
  if (!t.active || t.situation !== f.situation || t.lang !== f.lang) return { ok: false as const, why: 'other' }
  if (!t.needs.every((n) => f.has.includes(n))) return { ok: false as const, why: 'needs' }
  if (f.situation === 'E') {
    if (f.e_kinds.length === 0) return { ok: false as const, why: 'e_kind' }
    if (t.e_kind && t.e_kind !== 'either' && !f.e_kinds.includes(t.e_kind)) return { ok: false as const, why: 'e_kind' }
  }
  const text = render(t.body, f)
  if (/[{}]/.test(text)) return { ok: false as const, why: 'placeholder' }
  if (f.lang === 'uz' && (!/^[\x20-\x7e]*$/.test(text) || text.length > MAX_UZ)) return { ok: false as const, why: 'length' }
  if (f.lang === 'ru' && text.length > MAX_RU) return { ok: false as const, why: 'length' }
  return { ok: true as const, text }
}

// Random among the texts this student got the fewest times; never the one sent last time (unless it is the only one).
export function pick(cands: { t: Template; text: string }[], history: HistoryRow[], rng: () => number) {
  if (!cands.length) return null
  const sent = history.filter((h) => h.template_id && (h.status === 'sent' || h.kind === 'dry_run'))
    .sort((a, b) => (a.created_at < b.created_at ? 1 : -1))
  const lastId = sent[0]?.template_id
  const count = (id: string) => sent.filter((h) => h.template_id === id).length
  let pool = cands.filter((c) => c.t.id !== lastId)
  if (!pool.length) pool = cands
  const least = Math.min(...pool.map((c) => count(c.t.id)))
  pool = pool.filter((c) => count(c.t.id) === least)
  return pool[Math.floor(rng() * pool.length) % pool.length]
}

export type Decision = {
  studentId: string; child: string; group: string; situation: string | null; lang: string
  phone: string | null; text?: string; templateId?: string; skip?: string; result?: string; error?: string
}

export async function runLesson(
  db: Db,
  // prepare: logs in to Eskiz. Called once, before any log row is written, so a failed login loses nothing.
  opts: { now?: Date; send?: Sender; prepare?: () => Promise<void>; preview?: boolean; rng?: () => number }
) {
  const now = opts.now ?? new Date()
  const rng = opts.rng ?? Math.random
  const settings = await db.getSettings()
  if (!settings) return { status: 'no_settings', decisions: [] as Decision[] }
  if (!settings.enabled && !opts.preview) return { status: 'disabled', decisions: [] as Decision[] }

  const facts = await db.facts(now.toISOString())
  const templates = (await db.templates()).filter((t) => t.active)
  const ids = [...new Set(facts.map((f) => f.student_id))]
  const since = new Date(now.getTime() - 60 * 24 * 3600 * 1000).toISOString()
  const hist = ids.length ? await db.history(ids, since) : []
  const byStudent = new Map<string, HistoryRow[]>()
  for (const h of hist) (byStudent.get(h.student_id) ?? byStudent.set(h.student_id, []).get(h.student_id)!).push(h)

  const decisions: Decision[] = []
  let testSent = 0
  const forDate = tashkentDate(now)
  const weekAgo = now.getTime() - 7 * 24 * 3600 * 1000
  const live = !opts.preview && !settings.dry_run && !settings.test_mode
  // Trial rows must not block or limit real messages after the switch to live.
  const counts = (x: HistoryRow) => x.kind === 'lesson' || (!live && x.kind === 'dry_run')
  const sameDay = (x: HistoryRow) => tashkentDate(new Date(x.created_at)) === forDate
  let ready = false

  for (const f of facts) {
    const d: Decision = { studentId: f.student_id, child: f.child_name, group: f.group_name, situation: f.situation, lang: f.lang, phone: f.phone }
    // A preview is made for a chosen moment (e.g. 07:00): 'too_early' is then not a reason to hide the message.
    if (f.skip && !(opts.preview && f.skip === 'too_early')) { d.skip = f.skip; decisions.push(d); continue }
    const h = byStudent.get(f.student_id) ?? []

    // Already decided today (sent, or dry-run row) -> never twice.
    if (!opts.preview && h.some((x) => sameDay(x) && x.status !== 'failed' && (counts(x) || (settings.test_mode && x.kind === 'test')))) {
      d.skip = 'already_today'; decisions.push(d); continue
    }
    if (live && h.filter((x) => sameDay(x) && x.kind === 'lesson' && x.status === 'failed').length >= MAX_TRIES) {
      d.skip = 'gave_up_today'; decisions.push(d); continue
    }
    // Not-good news at most N times per week.
    if (f.situation && NEGATIVE.includes(f.situation)) {
      const n = h.filter((x) => x.situation && NEGATIVE.includes(x.situation) && new Date(x.created_at).getTime() > weekAgo && x.status !== 'failed' && counts(x)).length
      if (n >= settings.max_negative_per_week) { d.skip = 'weekly_limit'; decisions.push(d); continue }
    }
    const cands = templates
      .map((t) => ({ t, u: usable(t, f) }))
      .filter((x): x is { t: Template; u: { ok: true; text: string } } => x.u.ok)
      .map((x) => ({ t: x.t, text: x.u.text }))
    const chosen = pick(cands, h.filter((x) => x.kind !== 'test'), rng)
    if (!chosen) { d.skip = 'no_text_fits'; decisions.push(d); continue }
    d.text = chosen.text; d.templateId = chosen.t.id

    if (opts.preview) { d.result = 'preview'; decisions.push(d); continue }

    const base = {
      student_id: f.student_id, message: chosen.text, for_date: forDate,
      template_id: chosen.t.id, situation: f.situation, lang: f.lang, segments: smsParts(chosen.text),
      facts: { qolgan: f.qolgan, streak: f.streak, ball: f.ball, oldingi: f.oldingi, inactive_days: f.inactive_days, e_kinds: f.e_kinds, next_class: f.next_class },
    }
    if (settings.dry_run) {
      const r = await db.insertLog({ ...base, phone: f.phone ?? '', kind: 'dry_run', status: 'skipped' })
      d.result = 'conflict' in r ? 'already_today' : 'dry_run'
      decisions.push(d); continue
    }
    if (settings.test_mode && (!settings.test_phone || testSent >= TEST_LIMIT)) { d.skip = 'test_limit'; decisions.push(d); continue }
    if (!ready) {
      try { await opts.prepare?.(); ready = true } catch (e) {
        return { status: 'login_failed', error: String((e as Error)?.message || e), sent: 0, failed: 0, skipped: decisions.length, decisions }
      }
    }
    if (settings.test_mode) {
      testSent++
      const r = await opts.send!(settings.test_phone, chosen.text)
      await db.insertLog({ ...base, phone: settings.test_phone, kind: 'test', status: r.ok ? 'sent' : 'failed', provider_id: r.id ?? null, error: r.error ?? null })
      d.result = r.ok ? 'test_sent' : 'failed'; d.error = r.error; decisions.push(d); continue
    }
    // Real send: reserve the log row first (unique index = never twice a day), then send.
    const res = await db.insertLog({ ...base, phone: f.phone!, kind: 'lesson', status: 'sending' })
    if ('conflict' in res) { d.skip = 'already_today'; decisions.push(d); continue }
    let r: Awaited<ReturnType<Sender>>
    try { r = await opts.send!(f.phone!, chosen.text) } catch (e) {
      // No clear answer: the SMS may have gone out. Keep the row as 'sending' so it is never sent twice, and go on with the next parent.
      const why = `No clear answer from Eskiz, not tried again today: ${String((e as Error)?.message || e)}`
      await db.updateLog(res.id, { error: why })
      d.result = 'unknown'; d.error = why; decisions.push(d); continue
    }
    await db.updateLog(res.id, { status: r.ok ? 'sent' : 'failed', provider_id: r.id ?? null, error: r.error ?? null })
    d.result = r.ok ? 'sent' : 'failed'; d.error = r.error; decisions.push(d)
  }
  const count = (k: keyof Decision, v: string) => decisions.filter((d) => d[k] === v).length
  return {
    status: 'ok', mode: opts.preview ? 'preview' : settings.dry_run ? 'dry_run' : settings.test_mode ? 'test' : 'live',
    sent: count('result', 'sent') + count('result', 'test_sent'), failed: count('result', 'failed'), dryRun: count('result', 'dry_run'),
    skipped: decisions.filter((d) => d.skip).length, decisions,
  }
}

// --- Supabase adapter ------------------------------------------------------------------------
export function supabaseDb(admin: any): Db {
  return {
    async getSettings() {
      const { data, error } = await admin.from('parent_msg_settings').select('*').eq('id', 1).maybeSingle()
      if (error) throw error
      return data
    },
    async facts(nowIso) {
      const { data, error } = await admin.rpc('parent_msg_facts', { p_now: nowIso })
      if (error) throw error
      return data || []
    },
    async templates() {
      const { data, error } = await admin.from('parent_msg_templates').select('id, situation, lang, pos, e_kind, needs, body, active')
      if (error) throw error
      return data || []
    },
    async history(ids, sinceIso) {
      const out: HistoryRow[] = []
      for (let i = 0; i < ids.length; i += 100) {
        const { data, error } = await admin.from('parent_sms_log')
          .select('student_id, template_id, situation, created_at, status, kind')
          .in('student_id', ids.slice(i, i + 100)).gte('created_at', sinceIso).in('kind', ['lesson', 'dry_run', 'test'])
        if (error) throw error
        out.push(...(data || []))
      }
      return out
    },
    async insertLog(row) {
      const { data, error } = await admin.from('parent_sms_log').insert(row).select('id').single()
      if (error) {
        if (error.code === '23505') return { conflict: true as const }
        throw error
      }
      return { id: data.id }
    },
    async updateLog(id, patch) {
      const { error } = await admin.from('parent_sms_log').update(patch).eq('id', id)
      if (error) throw error
    },
  }
}
