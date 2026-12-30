import { useEffect, useRef, useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { compressImageIfNeeded } from '../lib/compressImage'
import { supabase } from '../lib/supabaseClient'
import { formatTargetBand } from '../lib/targetBands'

/*
 * Tap someone's name to see their profile. Telegram look (30 Dec 2026):
 * coloured header with the photo and name, then info rows with a small
 * label under each value.
 *
 * Props:
 *   userId         - whose profile to show (null keeps it closed).
 *   viewerId       - who is looking, so we know if it is their own.
 *   viewerRole     - 'teacher' or 'student'. Target band, exam day and
 *                    groups are only shown to the person themselves or
 *                    to a teacher.
 *   onClose        - close the window.
 *   onOpenSettings - optional (own profile only): open Settings, with
 *                    the pane to start on ('home', 'account').
 */

// Light IELTS doodles (book, star, headphones, pencil) behind the photo.
const HEAD_PATTERN = `url("data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 96 96" fill="none" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" opacity=".17"><path d="M10 20h9a3 3 0 0 1 3 3v11a2 2 0 0 0-2-2h-10zM34 20h-9a3 3 0 0 0-3 3v11a2 2 0 0 1 2-2h10z"/><path d="M66 12l2.5 5.5 6 .6-4.5 4 1.3 6-5.3-3-5.3 3 1.3-6-4.5-4 6-.6z"/><path d="M14 72v-4a10 10 0 0 1 20 0v4M14 72h4v8h-4zM30 72h4v8h-4z"/><path d="M62 80l18-18 4 4-18 18h-4z"/></svg>')}")`

const niceDate =(d) => new Date(`${d}T12:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })

function Glyph({ name }) {
  const d = {
    edit: <><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" /></>,
    cam: <><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" /><circle cx="12" cy="13" r="4" /></>,
    chat: <path d="M21 11.5a8.4 8.4 0 0 1-9 8.4 8.6 8.6 0 0 1-3.8-.9L3 21l1.9-5.2A8.4 8.4 0 1 1 21 11.5Z" />,
    at: <><circle cx="12" cy="12" r="4" /><path d="M16 8v5a3 3 0 0 0 6 0v-1a10 10 0 1 0-3.9 7.9" /></>,
    block: <><circle cx="12" cy="12" r="9" /><path d="m5.6 5.6 12.8 12.8" /></>,
    gear: <><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z" /></>,
  }[name]
  return <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{d}</svg>
}

export default function ProfileModal({ userId, viewerId, viewerRole, onClose, onOpenSettings }) {
  const [profile, setProfile] = useState(null)
  const [groups, setGroups] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  // Tapping the photo opens it full-screen, like Telegram.
  const [viewingPhoto, setViewingPhoto] = useState(false)
  const [copied, setCopied] = useState(false)
  // Someone else's profile: Block / Unblock (migration_202). null = blocking not available yet.
  const [blocked, setBlocked] = useState(null)
  const [blockBusy, setBlockBusy] = useState(false)
  const [confirmBlock, setConfirmBlock] = useState(false)
  // Did I block this person? Stays null (no Block button) until migration_202 is live.
  useEffect(() => {
    setBlocked(null); setConfirmBlock(false)
    if (!userId || !viewerId || userId === viewerId) return undefined
    let alive = true
    supabase.from('user_blocks').select('blocked_id').eq('blocker_id', viewerId).eq('blocked_id', userId).maybeSingle()
      .then(({ data, error: bErr }) => { if (alive) setBlocked(bErr ? null : Boolean(data)) })
    return () => { alive = false }
  }, [userId, viewerId])
  // Esc closes the full photo first, then the profile.
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') { if (viewingPhoto) setViewingPhoto(false); else onClose?.() } }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [viewingPhoto, onClose])

  const isSelf = !!viewerId && viewerId === userId
  const canSeePrivate = isSelf || viewerRole === 'teacher'
  // Telegram-style: on your own profile, the camera badge on the photo uploads a new one right here.
  const { refreshProfile } = useAuth()
  const photoInput = useRef(null)
  const [photoBusy, setPhotoBusy] = useState(false)
  const [photoError, setPhotoError] = useState('')
  const changePhoto = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    if (!file.type.startsWith('image/')) { setPhotoError('Please choose an image file.'); return }
    if (file.size > 5 * 1024 * 1024) { setPhotoError('Images must be 5MB or smaller.'); return }
    setPhotoBusy(true); setPhotoError('')
    try {
      const small = await compressImageIfNeeded(file)
      const ext = (small.name.includes('.') ? small.name.split('.').pop() : 'jpg').replace(/[^a-zA-Z0-9]/g, '').toLowerCase() || 'jpg'
      const path = `${userId}/avatar-${Date.now()}.${ext}`
      const { error: upErr } = await supabase.storage.from('avatars').upload(path, small, { upsert: false, contentType: small.type })
      if (upErr) throw upErr
      const url = supabase.storage.from('avatars').getPublicUrl(path).data?.publicUrl
      if (!url) throw new Error('Could not create the photo link.')
      const { error: pErr } = await supabase.from('profiles').update({ avatar_url: url }).eq('id', userId)
      if (pErr) throw pErr
      setProfile((p) => (p ? { ...p, avatar_url: url } : p))
      await refreshProfile?.()
    } catch (err) {
      setPhotoError(err?.message || 'Could not update your photo.')
    } finally {
      setPhotoBusy(false)
    }
  }
  const camera = isSelf && (
    <>
      <input ref={photoInput} type="file" accept="image/*" onChange={changePhoto} className="hidden" />
      <button type="button" onClick={() => photoInput.current?.click()} disabled={photoBusy} aria-label={profile?.avatar_url ? 'Change your photo' : 'Add a photo'} title={profile?.avatar_url ? 'Change your photo' : 'Add a photo'}
        className="focus-ring absolute -bottom-0.5 -right-0.5 flex h-9 w-9 items-center justify-center rounded-full border-[3px] border-[#2456b0] bg-white text-[#2456b0] shadow-md transition hover:scale-110 disabled:opacity-70">
        {photoBusy
          ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-[#2456b0] border-t-transparent" />
          : <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></svg>}
      </button>
    </>
  )

  useEffect(() => {
    if (!userId) return
    let active = true
    setLoading(true)
    setError('')
    setProfile(null)
    setGroups([])
    setViewingPhoto(false)

    supabase
      .from('profiles')
      .select('id, full_name, username, role, bio, avatar_url, target_band, exam_date, created_at')
      .eq('id', userId)
      .maybeSingle()
      .then(({ data, error: loadError }) => {
        if (!active) return
        if (loadError) setError(loadError.message)
        else setProfile(data)
        setLoading(false)
      })

    // Groups are only looked up for the person themselves or a teacher.
    // If the database doesn't allow it, the row is simply left out.
    if (canSeePrivate) {
      supabase
        .from('group_members')
        .select('groups(name)')
        .eq('student_id', userId)
        .then(({ data }) => {
          if (!active) return
          setGroups((data || []).map((r) => r.groups?.name).filter(Boolean))
        })
    }

    return () => { active = false }
  }, [userId, canSeePrivate])

  if (!userId) return null

  const name = profile?.full_name || profile?.username || 'Member'
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase() || '?'
  const isStudent = profile?.role === 'student'
  const roleLine = profile?.role === 'teacher' ? 'teacher' : profile?.role?.includes('examiner') ? 'examiner' : 'student'
  const daysLeft = profile?.exam_date ? Math.ceil((new Date(`${profile.exam_date}T12:00:00`) - new Date()) / 864e5) : null

  const rows = []
  if (profile?.bio) rows.push([<span key="b" className="whitespace-pre-wrap">{profile.bio}</span>, 'Bio'])
  else if (isSelf) rows.push([<span key="b" className="text-mist">Tell your classmates a little about yourself</span>, 'Bio'])
  if (profile?.username) rows.push([<span key="u" className="text-brass">@{profile.username}</span>, 'Username'])
  if (canSeePrivate && groups.length) rows.push([groups.map((g) => (/^\d+$/.test(g) ? `Group ${g}` : g)).join(', '), groups.length > 1 ? 'Groups' : 'Group'])
  if (canSeePrivate && isStudent && (profile?.target_band != null || profile?.exam_date)) {
    const parts = []
    if (profile.target_band != null) parts.push(formatTargetBand(profile.target_band))
    if (profile.exam_date) parts.push(`${parts.length ? 'by ' : ''}${niceDate(profile.exam_date)}${daysLeft > 0 ? `, in ${daysLeft} ${daysLeft === 1 ? 'day' : 'days'}` : ''}`)
    rows.push([parts.join(' '), profile.target_band != null && profile.exam_date ? 'Target band and exam day' : profile.target_band != null ? 'Target band' : 'Exam day'])
  }
  if (profile?.created_at) rows.push([new Date(profile.created_at).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }), 'Joined'])

  const canBlock = !isSelf && !!viewerId && profile && profile.role !== 'teacher' && blocked !== null
  const actions = isSelf && onOpenSettings
    ? [['edit', 'Edit', 'account'], ['cam', photoBusy ? 'Uploading…' : profile?.avatar_url ? 'New photo' : 'Set photo', 'photo'], ['gear', 'Settings', 'home']]
    : !isSelf && viewerId && profile
      ? [['chat', 'Message', 'message'], ['at', copied ? 'Copied' : 'Share', 'share'], ...(canBlock ? [['block', blocked ? 'Unblock' : 'Block', 'block']] : [])]
      : []
  const openMessage = () => {
    // Same deep link the bell and the ranking use; the dashboard opens the chat.
    const link = `private-chat:${userId}`
    window.__pendingNav = link
    window.dispatchEvent(new CustomEvent('notification-navigate', { detail: { link } }))
    if (!/^\/app\/?$/.test(window.location.pathname)) window.location.assign(`/app?nav=${encodeURIComponent(link)}`)
    onClose?.()
  }
  const toggleBlock = async () => {
    if (!blocked && !confirmBlock) { setConfirmBlock(true); return }
    setBlockBusy(true); setConfirmBlock(false)
    const { error: bErr } = await supabase.rpc(blocked ? 'unblock_user' : 'block_user', { p_user: userId })
    setBlockBusy(false)
    if (bErr) setPhotoError(bErr.message || 'Could not change the block.')
    else setBlocked(!blocked)
  }
  const runAction = (pane) => {
    if (pane === 'photo') photoInput.current?.click()
    else if (pane === 'message') openMessage()
    else if (pane === 'share') copyUsername()
    else if (pane === 'block') toggleBlock()
    else onOpenSettings?.(pane)
  }

  const hasPhoto = !loading && Boolean(profile?.avatar_url)
  const groupLine = canSeePrivate && groups.length === 1 && /^\d+$/.test(groups[0]) ? ` in group ${groups[0]}` : ''
  const copyUsername = async () => {
    try { await navigator.clipboard.writeText(`@${profile.username}`); setCopied(true); setTimeout(() => setCopied(false), 1600) } catch { /* clipboard blocked: nothing to do */ }
  }
  const closeBtn = <button type="button" onClick={onClose} aria-label="Close" className="focus-ring absolute right-3 top-3 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-black/25 text-xl leading-none text-white backdrop-blur-sm transition hover:bg-black/40">×</button>
  const nameBlock = profile && (
    <>
      <p className="text-[23px] font-extrabold leading-tight tracking-tight">{name}</p>
      <p className="text-[14px] font-medium text-white/80">{roleLine}{groupLine}</p>
      {photoError && <p role="alert" className="mt-2 inline-block max-w-[18rem] rounded-[10px] bg-black/30 px-3 py-1.5 text-[13px] font-bold">{photoError}</p>}
    </>
  )

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 sm:items-center sm:px-4" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label={`${name}'s profile`} className="max-h-[94dvh] w-full overflow-y-auto rounded-t-[24px] bg-panel-2 p-2.5 shadow-2xl sm:max-w-[420px] sm:rounded-[24px]" onClick={(e) => e.stopPropagation()}>
        <div className="mx-auto mb-2 h-1 w-10 rounded-full bg-line sm:hidden" aria-hidden="true" />

        {/* HEADER: with a photo, the photo fills it and the name sits on it, like Telegram. */}
        {hasPhoto ? (
          <div className="relative overflow-hidden rounded-[18px] bg-black text-white">
            <button type="button" onClick={() => setViewingPhoto(true)} className="focus-ring block w-full" aria-label="View photo full-screen">
              <img src={profile.avatar_url} alt={name} className="aspect-[5/4] w-full object-cover" />
            </button>
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-2/3 bg-gradient-to-t from-black/75 via-black/30 to-transparent" aria-hidden="true" />
            {closeBtn}
            <div className="pointer-events-none absolute inset-x-0 bottom-0 px-5 pb-4 pr-16">{nameBlock}</div>
            {camera && <div className="absolute bottom-4 right-4 h-9 w-9 [&>button]:bottom-0 [&>button]:right-0">{camera}</div>}
          </div>
        ) : (
          <div className="relative rounded-[18px] px-5 pb-6 pt-8 text-center text-white"
            style={{ backgroundColor: '#2456b0', backgroundImage: `${HEAD_PATTERN}, radial-gradient(circle at 50% 30%, #3f7ad6 0%, #2456b0 45%, #1d6f93 100%)`, backgroundSize: '96px 96px, auto' }}>
            {closeBtn}
            {loading
              ? <div className="mx-auto h-[104px] w-[104px] animate-pulse rounded-full bg-white/25" />
              : profile && <div className="relative mx-auto w-[104px]"><span className="flex h-[104px] w-[104px] items-center justify-center rounded-full font-brand text-[34px] font-semibold text-white shadow-lg" style={{ background: 'radial-gradient(circle at 30% 25%, #f3c46b, #e6a33a 45%, #b9771a)' }}>{initials}</span>{camera}</div>}
            <div className="mt-3">{nameBlock}</div>
          </div>
        )}

        {/* ACTIONS under the header, like Telegram's row of buttons. */}
        {actions.length > 0 && (
          <div className="mt-2.5 grid gap-2" style={{ gridTemplateColumns: `repeat(${actions.length}, minmax(0, 1fr))` }}>
            {actions.map(([icon, label, pane]) => (
              <button key={icon} type="button" disabled={(pane === 'photo' && photoBusy) || (pane === 'block' && blockBusy)} onClick={() => runAction(pane)}
                className={`focus-ring flex flex-col items-center gap-1 rounded-[14px] bg-panel py-3 text-[13px] font-bold transition hover:bg-panel/70 disabled:opacity-60 ${pane === 'block' && !blocked ? 'text-coral' : 'text-brass'}`}>
                <Glyph name={icon} />{label}
              </button>
            ))}
          </div>
        )}
        {confirmBlock && (
          <div role="alert" className="mt-2.5 rounded-[14px] bg-panel p-4">
            <p className="text-[15px] font-bold">Block {name}?</p>
            <p className="mt-1 text-[13px] text-mist">You will not be able to message each other privately. Group chats stay the same, and you can unblock any time.</p>
            <div className="mt-3 flex gap-2">
              <button type="button" onClick={toggleBlock} className="focus-ring flex-1 rounded-[12px] bg-coral py-2 text-[14px] font-bold text-white">Block</button>
              <button type="button" onClick={() => setConfirmBlock(false)} className="focus-ring flex-1 rounded-[12px] bg-panel-2 py-2 text-[14px] font-bold">Cancel</button>
            </div>
          </div>
        )}
        {!isSelf && blocked && !confirmBlock && <p className="mt-2.5 px-3 text-[13px] text-mist">You blocked {name}. Private messages are off until you unblock.</p>}

        {/* INFO */}
        {loading && <p className="px-3 py-4 text-sm text-mist">Loading profile…</p>}
        {!loading && error && <p className="px-3 py-4 text-sm text-coral">{error}</p>}
        {!loading && !error && !profile && <p className="px-3 py-4 text-sm text-mist">This profile isn't available.</p>}

        {!loading && profile && rows.length > 0 && (
          <div className="mt-2.5 overflow-hidden rounded-[16px] bg-panel">
            {rows.map(([value, label], n) => {
              const isUser = label === 'Username'
              const inner = (
                <>
                  <div className="text-[15.5px] leading-snug text-paper">{value}</div>
                  <p className={`mt-0.5 text-[13px] ${isUser && copied ? 'font-bold text-sage' : 'text-mist'}`}>{isUser ? (copied ? 'Copied' : 'Username, press to copy') : label}</p>
                </>
              )
              return isUser
                ? <button key={label} type="button" onClick={copyUsername} className={`focus-ring block w-full px-5 py-3 text-left transition hover:bg-panel-2 ${n ? 'border-t border-line' : ''}`}>{inner}</button>
                : <div key={label} className={`px-5 py-3 ${n ? 'border-t border-line' : ''}`}>{inner}</div>
            })}
          </div>
        )}
      </div>

      {viewingPhoto && profile?.avatar_url && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/85 p-6" onClick={(e) => { e.stopPropagation(); setViewingPhoto(false) }}>
          <button type="button" onClick={(e) => { e.stopPropagation(); setViewingPhoto(false) }} aria-label="Close photo" className="focus-ring absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white transition hover:bg-white/20">×</button>
          <img src={profile.avatar_url} alt={name} onClick={(e) => e.stopPropagation()} className="max-h-full max-w-full rounded-2xl object-contain shadow-2xl" />
        </div>
      )}
    </div>
  )
}
