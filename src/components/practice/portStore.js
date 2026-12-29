import { supabase } from '../../lib/supabaseClient'

/*
 * The saved work of a ported page (Writing tasks and lessons, Writing Lab, Shadowing), one copy per student on this
 * device. Homework is also kept in homework_drafts, so another phone or a cleared browser does not lose an essay.
 */
const who = (id) => id || 'guest'
const base = (studentId, url) => `ielts-port:${who(studentId)}:${url}`

// The Writing Lab / lessons and Shadowing keep the names their progress has always had, so nothing is lost.
const place = (studentId, content, key) =>
  key.startsWith('ielts-lab:') ? `ielts-lab:${who(studentId)}:${key.slice(10)}` : content.type === 'shadowing' ? `u${studentId || 'me'}_${key}` : `${base(studentId, content.url)}:${key}`

const read = (k) => {
  try {
    return localStorage.getItem(k)
  } catch {
    return null
  }
}

const mine = (studentId, url) => {
  const pre = `${base(studentId, url)}:`
  const out = {}
  try {
    Object.keys(localStorage).forEach((k) => {
      if (k.startsWith(pre)) out[k.slice(pre.length)] = localStorage.getItem(k)
    })
  } catch {
    /* storage blocked */
  }
  return out
}

const fetchDraft = (taskId) =>
  Promise.race([
    supabase
      .from('homework_drafts')
      .select('data, updated_at')
      .eq('task_id', taskId)
      .maybeSingle()
      .then(({ data }) => (data ? { at: Date.parse(data.updated_at) || 0, data: data.data } : null), () => null),
    new Promise((res) => setTimeout(() => res(null), 3000)),
  ])

/**
 * Opens the store. Returns { get, set, remove, old, close }.
 * `old` = the text boxes of a draft saved by the old page ([[id, text]]), to be put back once.
 */
export async function openPortStore({ content, studentId, draftId }) {
  const stamp = `${base(studentId, content.url)}#at`
  const memory = {} // when the browser gives no storage
  const get = (key) => {
    const k = place(studentId, content, key)
    return k in memory ? memory[k] : read(k)
  }
  let old = []
  if (draftId) {
    const remote = await fetchDraft(draftId)
    if (remote?.data && remote.at > Number(read(stamp) || 0)) {
      try {
        const d = JSON.parse(remote.data)
        if (d?.v === 'port') for (const [k, v] of Object.entries(d.s || {})) localStorage.setItem(place(studentId, content, k), v)
        else if (d?.v === 1 && Array.isArray(d.f)) old = d.f.filter((x) => /^TEXTAREA\|/.test(x?.[0]) && x[1]).map((x) => [x[0].split('|')[2], String(x[1])])
      } catch {
        /* not readable: start from this device */
      }
    }
  }
  const used = new Set() // the names this page saves under
  let timer = 0
  const send = () => {
    window.clearTimeout(timer)
    timer = 0
    const data = JSON.stringify({ v: 'port', s: Object.fromEntries([...used].map((k) => [k, get(k)]).filter((x) => x[1] !== null)) })
    if (data.length > 400000) return
    supabase
      .from('homework_drafts')
      .upsert({ task_id: draftId, data, updated_at: new Date().toISOString() }, { onConflict: 'student_id,task_id' })
      .then(() => {}, () => {})
  }
  const touch = () => {
    try {
      localStorage.setItem(stamp, String(Date.now()))
    } catch {
      /* ignore */
    }
    if (draftId && !timer) timer = window.setTimeout(send, 5000)
  }
  return {
    old,
    get(key) {
      used.add(key)
      return get(key)
    },
    set(key, value) {
      used.add(key)
      const k = place(studentId, content, key)
      if ((k in memory ? memory[k] : read(k)) === value) return
      try {
        localStorage.setItem(k, value)
        delete memory[k]
      } catch {
        memory[k] = value
      }
      touch()
    },
    remove(key) {
      const k = place(studentId, content, key)
      delete memory[k]
      try {
        localStorage.removeItem(k)
      } catch {
        /* ignore */
      }
      touch()
    },
    close() {
      if (timer) send()
    },
    /** Do not send the waiting copy (the work was just handed in). */
    drop() {
      window.clearTimeout(timer)
      timer = 0
    },
  }
}

/** Handed in: the next try of a Writing task starts clean. Lessons, Shadowing and Workshop games keep their progress. */
export function forgetPort(studentId, content) {
  if (content?.type !== 'task1' && content?.type !== 'task2') return
  const pre = `${base(studentId, content.url)}:`
  Object.keys(mine(studentId, content.url)).forEach((k) => {
    if (content.type === 'task2' && !/-(essay|remaining|started|expired|used)$/.test(k)) return
    try {
      localStorage.removeItem(pre + k)
    } catch {
      /* ignore */
    }
  })
}
