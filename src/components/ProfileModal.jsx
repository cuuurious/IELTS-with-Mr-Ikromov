import { useEffect, useState } from 'react'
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

  const isSelf = !!viewerId && viewerId === userId
  const canSeePrivate = isSelf || viewerRole === 'teacher'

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
  if (profile?.bio) rows.push([<span className="whitespace-pre-wrap">{profile.bio}</span>, 'Bio'])
  else if (isSelf) rows.push([<span className="text-mist">Tell your classmates a little about yourself</span>, 'Bio'])
  if (profile?.username) rows.push([<span className="text-brass">@{profile.username}</span>, 'Username'])
  if (canSeePrivate && groups.length) rows.push([groups.map((g) => (/^\d+$/.test(g) ? `Group ${g}` : g)).join(', '), groups.length > 1 ? 'Groups' : 'Group'])
  if (canSeePrivate && isStudent && (profile?.target_band != null || profile?.exam_date)) {
    const parts = []
    if (profile.target_band != null) parts.push(formatTargetBand(profile.target_band))
    if (profile.exam_date) parts.push(`${parts.length ? 'by ' : ''}${niceDate(profile.exam_date)}${daysLeft > 0 ? `, in ${daysLeft} ${daysLeft === 1 ? 'day' : 'days'}` : ''}`)
    rows.push([parts.join(' '), profile.target_band != null && profile.exam_date ? 'Target band and exam day' : profile.target_band != null ? 'Target band' : 'Exam day'])
  }
  if (profile?.created_at) rows.push([new Date(profile.created_at).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }), 'Joined'])

  const actions = isSelf && onOpenSettings
    ? [['edit', 'Edit', 'account'], ['cam', 'Set photo', 'account'], ['gear', 'Settings', 'home']]
    : []

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 px-4" onClick={onClose}>
      <div className="max-h-[92dvh] w-full max-w-[420px] overflow-y-auto rounded-[22px] bg-panel-2 p-2.5 shadow-2xl" onClick={(e) => e.stopPropagation()}>

        {/* HEADER */}
        <div
          className="relative rounded-[18px] px-5 pb-5 pt-7 text-center text-white"
          style={{ backgroundColor: '#2456b0', backgroundImage: `${HEAD_PATTERN}, radial-gradient(circle at 50% 30%, #3f7ad6 0%, #2456b0 45%, #1d6f93 100%)`, backgroundSize: '96px 96px, auto' }}
        >
          <button type="button" onClick={onClose} aria-label="Close" className="focus-ring absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full bg-white/15 text-xl leading-none text-white transition hover:bg-white/25">×</button>

          {loading && <div className="mx-auto h-[104px] w-[104px] animate-pulse rounded-full bg-white/25" />}

          {!loading && profile?.avatar_url && (
            <button type="button" onClick={() => setViewingPhoto(true)} className="focus-ring mx-auto block rounded-full" aria-label="View photo full-screen">
              <img src={profile.avatar_url} alt={name} className="h-[104px] w-[104px] rounded-full object-cover shadow-lg" />
            </button>
          )}
          {!loading && profile && !profile.avatar_url && (
            <span className="mx-auto flex h-[104px] w-[104px] items-center justify-center rounded-full font-brand text-[34px] font-semibold text-white shadow-lg" style={{ background: 'radial-gradient(circle at 30% 25%, #f3c46b, #e6a33a 45%, #b9771a)' }}>{initials}</span>
          )}

          {!loading && profile && (
            <>
              <p className="mt-3 text-[21px] font-extrabold leading-tight">{name}</p>
              <p className="text-[14px] text-white/75">{roleLine}</p>
            </>
          )}

          {actions.length > 0 && (
            <div className="mt-5 grid grid-cols-3 gap-2">
              {actions.map(([icon, label, pane]) => (
                <button key={label} type="button" onClick={() => onOpenSettings(pane)} className="focus-ring flex flex-col items-center gap-1 rounded-[12px] bg-white/15 py-2.5 text-[13px] font-bold text-white backdrop-blur-sm transition hover:bg-white/25">
                  <Glyph name={icon} />{label}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* INFO */}
        {loading && <p className="px-3 py-4 text-sm text-mist">Loading profile…</p>}
        {!loading && error && <p className="px-3 py-4 text-sm text-coral">{error}</p>}
        {!loading && !error && !profile && <p className="px-3 py-4 text-sm text-mist">This profile isn't available.</p>}

        {!loading && profile && rows.length > 0 && (
          <div className="mt-2.5 overflow-hidden rounded-[16px] bg-panel">
            {rows.map(([value, label], n) => (
              <div key={label} className={`px-5 py-3 ${n ? 'border-t border-line' : ''}`}>
                <div className="text-[15.5px] leading-snug text-paper">{value}</div>
                <p className="mt-0.5 text-[13px] text-mist">{label}</p>
              </div>
            ))}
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
