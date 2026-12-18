import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabaseClient'
import { safeFileName } from '../../lib/storageKey'
import { guessMimeType } from '../../lib/mime'
import { SkillIcon } from '../SkillArt'
import MaterialPicker from '../MaterialPicker'
import BankPicker from '../bank/BankPicker'
import { shortTitle } from '../../lib/pageBank'
import { TASK_KINDS, taskMeta, taskTitle } from '../../lib/homeworkTasks'

/*
 * "Tasks done in the site" for Post / Edit homework (2026-11-02).
 * Add a Reading or Listening test from the homework bank, one of the
 * group's word lists, an HTML workshop from the Materials Library, or a
 * shadowing clip. Students do them inside the site and are marked
 * straight away.
 *
 * Props: groupId, tasks ([{ id?, kind, exam_id, wordlist_id, html_url, title, shadowing_clip_id }]), onChange(tasks)
 */
// Tiles (2026-11-05): the Practice Bank by skill comes first, since
// that is where the built-in pages live; word lists and shadowing next.
// A full test from the Mock Center homework bank and an HTML file from
// the Materials Library are small links underneath.
// Reading is two tiles (2026-11-05): practice by question type, and full
// 3-passage tests. `book` keeps only that book; `notBook` leaves it out.
// Writing is two tiles too: Task 1 reports and Task 2 essays.
const FULL_READING = 'Full Reading Tests'
const FULL_LISTENING = 'Full Listening Tests'
const INTENSIVE = 'Intensive IELTS' // the lessons of the course (migration 149)
const PAGE_TILES = [
  { id: 'reading-type', skill: 'reading', notBook: [FULL_READING, INTENSIVE], label: 'Reading by type', unit: 'pages', tint: 'bg-reading-tint', text: 'text-reading' },
  { id: 'reading-full', skill: 'reading', book: FULL_READING, label: 'Full reading test', unit: 'tests', tint: 'bg-reading-tint', text: 'text-reading', hideEmpty: true },
  { id: 'listening', skill: 'listening', notBook: [FULL_LISTENING, INTENSIVE], label: 'Listening by part', unit: 'parts', tint: 'bg-listening-tint', text: 'text-listening' },
  { id: 'listening-full', skill: 'listening', book: FULL_LISTENING, label: 'Full listening test', unit: 'tests', tint: 'bg-listening-tint', text: 'text-listening', hideEmpty: true },
  { id: 'intensive-reading', skill: 'reading', book: INTENSIVE, label: 'Intensive IELTS Reading', unit: 'lessons', tint: 'bg-reading-tint', text: 'text-reading', hideEmpty: true },
  { id: 'intensive-listening', skill: 'listening', book: INTENSIVE, label: 'Intensive IELTS Listening', unit: 'lessons', tint: 'bg-listening-tint', text: 'text-listening', hideEmpty: true },
  { id: 'writing-1', skill: 'writing', book: 'Writing Task 1', label: 'Writing Task 1', unit: 'reports', tint: 'bg-writing-tint', text: 'text-writing', hideEmpty: true },
  { id: 'writing-2', skill: 'writing', book: 'Writing Task 2', label: 'Writing Task 2', unit: 'essays', tint: 'bg-writing-tint', text: 'text-writing', hideEmpty: true },
  { id: 'task1-lessons', skill: 'writing', book: 'Task 1 Lessons', label: 'Task 1 lesson', unit: 'lessons', tint: 'bg-writing-tint', text: 'text-writing', hideEmpty: true },
  { id: 'task2-lessons', skill: 'writing', book: 'Task 2 Lessons', label: 'Task 2 lesson', unit: 'lessons', tint: 'bg-writing-tint', text: 'text-writing', hideEmpty: true },
  { id: 'speaking', skill: 'speaking', notBook: 'Shadowing Studio', label: 'Speaking test', unit: 'tests', tint: 'bg-speaking-tint', text: 'text-speaking', hideEmpty: true },
  { id: 'shadowing', skill: 'speaking', book: 'Shadowing Studio', label: 'Shadowing video', unit: 'videos', tint: 'bg-speaking-tint', text: 'text-speaking', hideEmpty: true },
  // Mr Ikromov's 30 grammar lessons (migration 134) live in the bank as skill 'workshop'.
  { id: 'grammar', skill: 'workshop', book: 'Grammar', label: 'Grammar lesson', unit: 'lessons', tint: 'bg-[color-mix(in_srgb,var(--color-brass)_12%,var(--color-panel))]', text: 'text-brass', hideEmpty: true },
  // Vocabulary for IELTS and the Advanced book (migration 141), also skill 'workshop'.
  { id: 'vocab', skill: 'workshop', book: 'Vocabulary for IELTS', label: 'Vocabulary unit', unit: 'units', tint: 'bg-[color-mix(in_srgb,var(--color-brass)_12%,var(--color-panel))]', text: 'text-brass', hideEmpty: true },
  { id: 'vocab-adv', skill: 'workshop', book: 'Vocabulary for IELTS Advanced', label: 'Vocabulary Advanced unit', unit: 'units', tint: 'bg-[color-mix(in_srgb,var(--color-brass)_12%,var(--color-panel))]', text: 'text-brass', hideEmpty: true },
]
// Every bank row (skill, collection). The bank is over 1,000 rows, and one
// request returns at most 1,000, so read it page by page.
async function loadBankRows() {
  const rows = []
  for (let from = 0; from < 20000; from += 1000) {
    const { data, error } = await supabase
      .from('materials')
      .select('id, skill, collection')
      .not('collection', 'is', null)
      .order('id')
      .range(from, from + 999)
    if (error) return { data: rows, error }
    rows.push(...(data || []))
    if (!data || data.length < 1000) break
  }
  return { data: rows, error: null }
}
const inBook = (t, collection) => {
  const book = String(collection || '').split(' · ')[0]
  if (t.book) return book === t.book
  if (t.notBook) return ![].concat(t.notBook).includes(book)
  return true
}

export default function HomeworkTasksEditor({ groupId, tasks, onChange }) {
  const [adding, setAdding] = useState(null) // kind
  const [bank, setBank] = useState([])
  const [wordlists, setWordlists] = useState([])
  const [clips, setClips] = useState([])
  const [pickerOpen, setPickerOpen] = useState(false)
  const [bankOpen, setBankOpen] = useState(false)
  const [bankSkill, setBankSkill] = useState('reading')
  const [bankTile, setBankTile] = useState(null)
  const [pageCounts, setPageCounts] = useState({})
  const [newClip, setNewClip] = useState(null) // { title, transcript, file }
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    Promise.all([
      supabase.from('mock_exams').select('id, title, module, created_at').eq('bank', 'homework').order('created_at', { ascending: false }),
      // In a course plan (no group yet) every word list can be picked; it is
      // given to the group when the lesson's homework is posted.
      groupId
        ? supabase.from('wordlists').select('id, title, created_at').eq('group_id', groupId).order('created_at', { ascending: false })
        : supabase.from('wordlists').select('id, title, created_at').order('created_at', { ascending: false }),
      supabase.from('shadowing_clips').select('id, title, created_at').order('created_at', { ascending: false }),
      loadBankRows(),
    ]).then(([b, w, c, m]) => {
      if (cancelled) return
      const counts = {}
      ;(m.data || []).forEach((r) => {
        PAGE_TILES.forEach((t) => {
          if ((r.skill || 'reading') === t.skill && inBook(t, r.collection)) counts[t.id] = (counts[t.id] || 0) + 1
        })
      })
      setPageCounts(counts)
      setBank(b.data || [])
      setWordlists(w.data || [])
      setClips(c.data || [])
    })
    return () => {
      cancelled = true
    }
  }, [groupId])

  const add = (task) => {
    onChange([...tasks, task])
    setAdding(null)
  }
  const remove = (i) => onChange(tasks.filter((_, j) => j !== i))
  const setAi = (i, on) => onChange(tasks.map((x, j) => (j === i ? { ...x, ai_feedback: on } : x)))
  const move = (i, d) => {
    const j = i + d
    if (j < 0 || j >= tasks.length) return
    const next = [...tasks]
    ;[next[i], next[j]] = [next[j], next[i]]
    onChange(next)
  }

  const saveClip = async () => {
    if (!newClip?.title?.trim() || !newClip?.file || !newClip?.transcript?.trim()) {
      setError('Give the clip a title, an audio file and the words.')
      return
    }
    setBusy(true)
    setError('')
    try {
      const { data: auth } = await supabase.auth.getUser()
      const path = `${auth.user.id}/shadowing/${Date.now()}-${safeFileName(newClip.file.name)}`
      const { error: upErr } = await supabase.storage
        .from('homework-files')
        .upload(path, newClip.file, { contentType: guessMimeType(newClip.file.name, newClip.file.type) })
      if (upErr) throw upErr
      const url = supabase.storage.from('homework-files').getPublicUrl(path).data.publicUrl
      const { data, error: insErr } = await supabase
        .from('shadowing_clips')
        .insert({ title: newClip.title.trim(), audio_url: url, transcript: newClip.transcript.trim() })
        .select('id, title, created_at')
        .single()
      if (insErr) throw insErr
      setClips((prev) => [data, ...prev])
      setNewClip(null)
      add({ kind: 'shadowing', shadowing_clip_id: data.id, title: data.title })
    } catch (err) {
      setError(err?.message || 'Could not save the clip.')
    } finally {
      setBusy(false)
    }
  }

  const options =
    adding === 'reading' || adding === 'listening'
      ? bank.filter((e) => e.module === adding).map((e) => ({ id: e.id, title: e.title, task: { kind: adding, exam_id: e.id, title: e.title } }))
      : adding === 'wordlist'
        ? wordlists.map((w) => ({ id: w.id, title: w.title, task: { kind: 'wordlist', wordlist_id: w.id, title: w.title } }))
        : adding === 'shadowing'
          ? clips.map((c) => ({ id: c.id, title: c.title, task: { kind: 'shadowing', shadowing_clip_id: c.id, title: c.title } }))
          : []

  return (
    <div className="flex flex-col gap-3 rounded-[20px] border border-line bg-panel-2 p-4">
      <div>
        <p className="font-brand text-[16px] font-semibold text-paper">Add tasks</p>
        <p className="text-xs font-semibold text-mist">Pick pages from the Practice Bank — scores save by themselves. The first try counts.</p>
      </div>

      {tasks.length > 0 && (
        <ul className="flex flex-col gap-2">
          {tasks.map((t, i) => {
            const meta = taskMeta(t)
            return (
              <li key={t.id || `${t.kind}-${i}`} className="flex items-center gap-3 rounded-[14px] border border-line bg-panel px-3 py-2.5">
                <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${meta.tint} ${meta.text}`} aria-hidden="true">
                  <SkillIcon skill={meta.skill} className="h-5 w-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-extrabold text-paper">{taskTitle(t)}</p>
                  <p className={`text-xs font-extrabold ${meta.text}`}>{meta.label}</p>
                  {t.kind === 'html' && /\/practice\/writing\//.test(t.html_url || '') && (
                    <label className="mt-1.5 flex w-fit cursor-pointer items-center gap-2 text-xs font-extrabold text-paper-dim">
                      <input type="checkbox" checked={!!t.ai_feedback} onChange={(e) => setAi(i, e.target.checked)} className="h-4 w-4 accent-[var(--color-writing)]" />
                      AI feedback for students
                      <span className="font-semibold text-mist">{t.ai_feedback ? '— marks each essay after hand-in' : '— off, you mark it'}</span>
                    </label>
                  )}
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <button type="button" onClick={() => move(i, -1)} disabled={i === 0} aria-label="Move up" className="focus-ring grid h-8 w-8 place-items-center rounded-lg text-mist hover:bg-panel-2 disabled:opacity-30">↑</button>
                  <button type="button" onClick={() => move(i, 1)} disabled={i === tasks.length - 1} aria-label="Move down" className="focus-ring grid h-8 w-8 place-items-center rounded-lg text-mist hover:bg-panel-2 disabled:opacity-30">↓</button>
                  <button type="button" onClick={() => remove(i)} aria-label="Remove" className="focus-ring grid h-8 w-8 place-items-center rounded-lg text-coral hover:bg-urgent-tint">×</button>
                </div>
              </li>
            )
          })}
        </ul>
      )}

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {PAGE_TILES.filter((t) => !t.hideEmpty || pageCounts[t.id]).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => {
              setError('')
              setAdding(null)
              setBankSkill(t.skill)
              setBankTile(t)
              setBankOpen(true)
            }}
            className={`focus-ring flex items-center gap-2.5 rounded-[14px] px-3 py-3 text-left transition hover:brightness-95 ${t.tint} ${t.text}`}
          >
            <SkillIcon skill={t.skill} className="h-5 w-5 shrink-0" />
            <span className="min-w-0">
              <span className="block text-[13px] font-extrabold leading-tight">+ {t.label}</span>
              <span className="block text-[11px] font-bold opacity-75">{pageCounts[t.id] ? `${pageCounts[t.id]} ${t.unit}` : 'Practice Bank'}</span>
            </span>
          </button>
        ))}
        {['wordlist', 'shadowing'].map((k) => {
          const meta = TASK_KINDS[k]
          const on = adding === k
          return (
            <button
              key={k}
              type="button"
              onClick={() => {
                setError('')
                setNewClip(null)
                setAdding(on ? null : k)
              }}
              className={`focus-ring flex items-center gap-2.5 rounded-[14px] px-3 py-3 text-left transition ${meta.tint} ${meta.text} ${on ? 'ring-2 ring-current' : 'hover:brightness-95'}`}
            >
              <SkillIcon skill={meta.skill} className="h-5 w-5 shrink-0" />
              <span className="min-w-0">
                <span className="block text-[13px] font-extrabold leading-tight">+ {meta.label}</span>
                <span className="block text-[11px] font-bold opacity-75">{k === 'wordlist' ? `${wordlists.length} in this group` : `${clips.length} clips`}</span>
              </span>
            </button>
          )
        })}
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-[12px] font-extrabold">
        {bank.length > 0 && (
          <>
            <button type="button" onClick={() => setAdding(adding === 'reading' ? null : 'reading')} className="focus-ring text-mist hover:text-paper">+ Full Reading test (Mock Center)</button>
            <button type="button" onClick={() => setAdding(adding === 'listening' ? null : 'listening')} className="focus-ring text-mist hover:text-paper">+ Full Listening test (Mock Center)</button>
          </>
        )}
        <button type="button" onClick={() => { setAdding(null); setPickerOpen(true) }} className="focus-ring text-mist hover:text-paper">+ HTML file from Materials Library</button>
      </div>

      {adding && (
        <div className="flex flex-col gap-2 rounded-[14px] bg-panel p-3">
          {options.length === 0 && adding !== 'shadowing' && (
            <p className="text-sm font-semibold text-mist">
              {adding === 'wordlist'
                ? 'This group has no word lists yet.'
                : `No ${adding} tests in the homework bank yet — make one in Mock Center → Content → Homework bank.`}
            </p>
          )}
          {options.length > 0 && (
            <ul className="flex max-h-56 flex-col gap-1 overflow-y-auto">
              {options.map((o) => (
                <li key={o.id}>
                  <button type="button" onClick={() => add(o.task)} className="focus-ring flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-sm font-bold text-paper hover:bg-panel-2">
                    <span className="truncate">{o.title}</span>
                    <span className="shrink-0 text-xs font-extrabold text-brass">Add</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          {adding === 'shadowing' &&
            (newClip ? (
              <div className="flex flex-col gap-2 border-t border-line pt-3">
                <input
                  value={newClip.title}
                  onChange={(e) => setNewClip({ ...newClip, title: e.target.value })}
                  placeholder="Clip title (e.g. Cambridge 18 Test 2 Part 1)"
                  className="focus-ring rounded-xl border border-line bg-panel-2 px-3 py-2 text-sm"
                />
                <input type="file" accept="audio/*" onChange={(e) => setNewClip({ ...newClip, file: e.target.files?.[0] || null })} className="text-sm" />
                <textarea
                  value={newClip.transcript}
                  onChange={(e) => setNewClip({ ...newClip, transcript: e.target.value })}
                  rows={5}
                  placeholder={'One sentence per line. Add times to play lines one by one:\n[0:03] Good morning, how can I help you?\n[0:07] I would like to book a room.'}
                  className="focus-ring rounded-xl border border-line bg-panel-2 px-3 py-2 text-sm"
                />
                <div className="flex gap-2">
                  <button type="button" onClick={saveClip} disabled={busy} className="focus-ring h-10 rounded-[14px] bg-speaking px-4 text-sm font-extrabold text-white disabled:opacity-50">
                    {busy ? 'Saving…' : 'Save clip and add'}
                  </button>
                  <button type="button" onClick={() => setNewClip(null)} className="focus-ring h-10 rounded-[14px] px-3 text-sm font-bold text-mist">Cancel</button>
                </div>
              </div>
            ) : (
              <button type="button" onClick={() => setNewClip({ title: '', transcript: '', file: null })} className="focus-ring h-10 self-start rounded-[14px] border border-line px-3.5 text-sm font-extrabold text-speaking hover:bg-speaking-tint">
                + New shadowing clip
              </button>
            ))}
        </div>
      )}

      {error && <p className="text-sm font-bold text-coral">{error}</p>}

      <BankPicker
        open={bankOpen}
        initialSkill={bankSkill}
        book={bankTile?.book || null}
        notBook={bankTile?.notBook || null}
        heading={bankTile?.label || null}
        groupId={groupId}
        lockSkill
        onClose={() => setBankOpen(false)}
        onLibrary={() => {
          setBankOpen(false)
          setPickerOpen(true)
        }}
        onPick={(pages) => {
          setBankOpen(false)
          onChange([...tasks, ...pages.map((p) => ({ kind: 'html', html_url: p.url, title: shortTitle(p.title) }))])
        }}
      />

      <MaterialPicker
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        onPick={(picked) => {
          setPickerOpen(false)
          const html = (picked || []).filter((m) => /\.html?$/i.test(m.file_name || m.name || m.url || '') || /html/.test(m.mime_type || ''))
          if (!html.length) {
            setError('Pick an HTML workshop file (.html).')
            return
          }
          onChange([
            ...tasks,
            ...html.map((m) => ({ kind: 'html', html_url: m.url, title: (m.title || m.file_name || m.name || 'Workshop').replace(/\.html?$/i, '') })),
          ])
        }}
      />
    </div>
  )
}
