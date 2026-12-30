import { useEffect, useRef, useState } from 'react'
import TargetBandIcon from './TargetBandIcon'
import ExaminerPayoutCard from './ExaminerPayoutCard'
import { useAuth } from '../context/AuthContext'
import { supabase } from '../lib/supabaseClient'
import {
  pushSupported,
  getPushStatus,
  enablePush,
  disablePush,
} from '../lib/push'
import {
  TARGET_BANDS,
  formatTargetBand,
} from '../lib/targetBands'
import { compressImageIfNeeded } from '../lib/compressImage'
import { CHAT_THEMES, ChatThemeSwatches, useDefaultChatTheme } from './chatTheme'

const TELEGRAM_BOT_USERNAME = import.meta.env.VITE_TELEGRAM_BOT_USERNAME

// Telegram-style settings pieces (30 Dec 2026). Kept outside the component so
// inputs inside them don't lose focus on every keystroke.
const Card = ({ children, className = '' }) => <div className={`rounded-[16px] bg-panel ${className}`}>{children}</div>
const Label = ({ children }) => <p className="px-1 pb-1.5 text-[13px] font-bold text-mist">{children}</p>

const ICON = {
  user: <><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></>,
  bell: <><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" /><path d="M10.3 21a1.9 1.9 0 0 0 3.4 0" /></>,
  lock: <><rect x="4" y="11" width="16" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></>,
  palette: <><path d="M12 3a9 9 0 1 0 0 18c1.1 0 1.7-.9 1.4-1.9l-.3-.9c-.4-1.2.5-2.2 1.7-2.2H17a4 4 0 0 0 4-4c0-5-4-9-9-9Z" /><circle cx="7.5" cy="11" r="1" /><circle cx="10.5" cy="7" r="1" /><circle cx="15.5" cy="7.5" r="1" /></>,
  target: <><circle cx="12" cy="12" r="10" /><circle cx="12" cy="12" r="6" /><circle cx="12" cy="12" r="2" /></>,
  wallet: <><rect x="2" y="6" width="20" height="14" rx="2" /><path d="M16 13h2M2 10h20" /></>,
  out: <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" />,
  trash: <><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6" /></>,
  cam: <><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" /><circle cx="12" cy="13" r="4" /></>,
}
const Svg = ({ name, size = 17 }) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{ICON[name]}</svg>
const Row = ({ icon, bg, label, value, onClick, red }) => (
  <button type="button" onClick={onClick} className="focus-ring flex w-full items-center gap-3.5 px-4 py-[11px] text-left transition hover:bg-panel-2">
    <span className="flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-[8px] text-white" style={{ background: bg }}><Svg name={icon} /></span>
    <span className={`flex-1 text-[15.5px] ${red ? 'text-coral' : 'text-paper'}`}>{label}</span>
    {value && <span className="text-[14.5px] text-mist">{value}</span>}
    {!red && <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-mist" aria-hidden="true"><path d="m9 18 6-6-6-6" /></svg>}
  </button>
)
const Group = ({ children }) => <Card className="overflow-hidden [&>*+*]:border-t [&>*+*]:border-line">{children}</Card>


export default function AccountSettingsModal({ onClose, initialPane = 'home' }) {
  const { profile, refreshProfile, signOut } = useAuth()
  const [pane, setPane] = useState(initialPane)
  const [defaultTheme, setDefaultTheme] = useDefaultChatTheme(profile?.id)

  const [pushStatus, setPushStatus] = useState('checking')
  const [pushBusy, setPushBusy] = useState(false)
  const [pushError, setPushError] = useState('')

  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [pwSaving, setPwSaving] = useState(false)
  const [pwMessage, setPwMessage] = useState('')
  const [pwError, setPwError] = useState('')

  const avatarInputRef = useRef(null)

  const [avatarUrl, setAvatarUrl] = useState(
    profile?.avatar_url || ''
  )
  const [avatarUploading, setAvatarUploading] = useState(false)
  const [avatarError, setAvatarError] = useState('')

  const [username, setUsername] = useState(
    profile?.username || ''
  )
  const [usernameSaving, setUsernameSaving] = useState(false)
  const [usernameMessage, setUsernameMessage] = useState('')
  const [usernameError, setUsernameError] = useState('')

  // Jasur 2026-09-26: "i want students to be able to change their full
  // names as well" — same save-on-its-own-form pattern as username/bio
  // below. Shared by every role since this modal already is (students,
  // teachers, examiners all open the same AccountSettingsModal).
  const [fullName, setFullName] = useState(
    profile?.full_name || ''
  )
  const [fullNameSaving, setFullNameSaving] = useState(false)
  const [fullNameMessage, setFullNameMessage] = useState('')
  const [fullNameError, setFullNameError] = useState('')

  const [bio, setBio] = useState(profile?.bio || '')
  const [bioSaving, setBioSaving] = useState(false)
  const [bioMessage, setBioMessage] = useState('')
  const [bioError, setBioError] = useState('')

  const [contactEmail, setContactEmail] = useState(
    profile?.contact_email || ''
  )
  const [contactSaving, setContactSaving] = useState(false)
  const [contactMessage, setContactMessage] = useState('')
  const [contactError, setContactError] = useState('')

  const [targetBand, setTargetBand] = useState(
    profile?.target_band ?? null
  )
  const [targetBandSaving, setTargetBandSaving] = useState(false)
  const [targetBandMessage, setTargetBandMessage] = useState('')
  const [targetBandError, setTargetBandError] = useState('')

  const [telegramLink, setTelegramLink] = useState(null) // telegram_links row, or null once we know there isn't one
  const [telegramStatus, setTelegramStatus] = useState('checking') // checking | not-linked | connecting | linked
  const [telegramBusy, setTelegramBusy] = useState(false)
  const [telegramError, setTelegramError] = useState('')

  const [deleteConfirmText, setDeleteConfirmText] = useState('')
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState('')
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)

  useEffect(() => {
    if (!pushSupported()) {
      setPushStatus('unsupported')
      return
    }

    getPushStatus().then(setPushStatus)
  }, [])

  /*
   * ============================================================
   * TELEGRAM NOTIFICATIONS
   * ============================================================
   * Added 2026-09-25 (migration_29's telegram_links/telegram_link_tokens
   * schema, finally wired up). A one-time token is generated here and
   * carried in a t.me/<bot>?start=<token> deep link; the actual linking
   * (matching the token to this account, capturing a VERIFIED phone
   * number via Telegram's own "share contact" button) happens entirely
   * inside supabase/functions/telegram-webhook — this component never
   * writes telegram_links directly, since a chat_id isn't something a
   * browser request can prove it owns.
   */
  useEffect(() => {
    if (!profile?.id) return
    let cancelled = false

    supabase
      .from('telegram_links')
      .select('*')
      .eq('user_id', profile.id)
      .maybeSingle()
      .then(({ data }) => {
        if (cancelled) return
        setTelegramLink(data || null)
        setTelegramStatus(data ? 'linked' : 'not-linked')
      })

    return () => { cancelled = true }
  }, [profile?.id])

  const connectTelegram = async () => {
    if (!TELEGRAM_BOT_USERNAME) {
      setTelegramError('Telegram notifications are being set up — check back soon.')
      return
    }

    setTelegramBusy(true)
    setTelegramError('')

    // Open the tab RIGHT NOW, synchronously, in direct response to the
    // click — before any `await`. Jasur: "I AM DOING SO EACH TIMEEEE NOT
    // DIRECTLY FROM TELEGRAM" — turned out this was a real bug, not user
    // error. The old code opened the Telegram tab AFTER awaiting the
    // Supabase insert below; by the time that finished, the browser no
    // longer considers the window.open() a direct result of the click,
    // so most browsers silently block it as a pop-up — no error, no
    // console message, the button just looks like it does nothing. Then
    // the natural next move is to open the bot in Telegram directly and
    // type /start by hand, which sends a bare /start with no token
    // attached, which the bot can't do anything with. Opening a blank
    // tab immediately (still inside the click's own call stack) and
    // only setting its destination once the token is ready keeps this
    // as a trusted, non-blocked pop-up in every mainstream browser.
    const telegramTab = window.open('', '_blank')

    try {
      const token = crypto.randomUUID()

      const { error: tokenError } = await supabase
        .from('telegram_link_tokens')
        .insert({ token, user_id: profile.id })

      if (tokenError) throw tokenError

      const telegramUrl = `https://t.me/${TELEGRAM_BOT_USERNAME}?start=${token}`

      if (telegramTab) {
        telegramTab.location.href = telegramUrl
      } else {
        // The synchronous open above was still blocked (rare — happens
        // if the browser's pop-up setting is stricter than usual). Fall
        // back to a direct open, which at least tells the browser this
        // IS a pop-up rather than failing completely silently, and
        // shows Jasur/the student an address-bar "pop-up blocked" icon
        // they can allow instead of just seeing nothing happen.
        window.open(telegramUrl, '_blank', 'noopener,noreferrer')
      }

      setTelegramStatus('connecting')

      // Poll for up to a minute — the bot links the account the moment
      // the student taps "Start" and shares their contact in Telegram,
      // which happens in a separate tab this component can't observe
      // directly.
      const deadline = Date.now() + 60000
      const poll = async () => {
        if (Date.now() > deadline) return
        const { data } = await supabase
          .from('telegram_links')
          .select('*')
          .eq('user_id', profile.id)
          .maybeSingle()

        if (data) {
          setTelegramLink(data)
          setTelegramStatus('linked')
          return
        }

        setTimeout(poll, 3000)
      }
      setTimeout(poll, 3000)
    } catch (err) {
      console.error('Could not start Telegram connection:', err)
      setTelegramError(err?.message || 'Could not start Telegram connection.')
      setTelegramStatus('not-linked')
      // Don't leave a dangling blank tab open if the token insert failed
      // before we ever pointed it at Telegram.
      if (telegramTab && !telegramTab.closed) telegramTab.close()
    } finally {
      setTelegramBusy(false)
    }
  }

  const disconnectTelegram = async () => {
    setTelegramBusy(true)
    setTelegramError('')

    try {
      const { error } = await supabase
        .from('telegram_links')
        .delete()
        .eq('user_id', profile.id)

      if (error) throw error

      setTelegramLink(null)
      setTelegramStatus('not-linked')
    } catch (err) {
      console.error('Could not disconnect Telegram:', err)
      setTelegramError(err?.message || 'Could not disconnect Telegram.')
    } finally {
      setTelegramBusy(false)
    }
  }

  const togglePush = async () => {
    setPushError('')
    setPushBusy(true)

    try {
      if (pushStatus === 'subscribed') {
        await disablePush()
        setPushStatus('not-subscribed')
      } else {
        await enablePush(profile.id)
        setPushStatus('subscribed')
      }
    } catch (err) {
      setPushError(err.message)
      setPushStatus(await getPushStatus())
    } finally {
      setPushBusy(false)
    }
  }

  const handleAvatarChange = async (e) => {
    const file = e.target.files?.[0]

    e.target.value = ''

    if (!file) return

    if (!file.type.startsWith('image/')) {
      setAvatarError('Please choose an image file.')
      return
    }

    if (file.size > 5 * 1024 * 1024) {
      setAvatarError('Images must be 5MB or smaller.')
      return
    }

    setAvatarUploading(true)
    setAvatarError('')

    try {
      // This util already existed in the codebase (built for homework
      // photo uploads) but was never actually wired up anywhere,
      // including here — so every avatar has been uploaded at its
      // original phone-camera size (often 3-10MB) ever since avatars
      // shipped. That's the actual reason profile pictures have been
      // slow to load throughout the app: a tiny 32-40px circle was
      // fetching a multi-megabyte file every time. This shrinks it to
      // a sensible size in the browser before it ever leaves the
      // device — same photo, a fraction of the bytes.
      const compressedFile = await compressImageIfNeeded(file)

      const extension = compressedFile.name.includes('.')
        ? compressedFile.name.split('.').pop()
        : 'jpg'

      const safeExtension =
        extension
          .replace(/[^a-zA-Z0-9]/g, '')
          .toLowerCase() || 'jpg'

      // A fresh, timestamped filename each time (rather than
      // overwriting the same path) sidesteps browser/CDN caching
      // showing a stale photo right after a change.
      const path = `${profile.id}/avatar-${Date.now()}.${safeExtension}`

      const { error: uploadError } = await supabase.storage
        .from('avatars')
        .upload(path, compressedFile, {
          upsert: false,
          contentType: compressedFile.type,
        })

      if (uploadError) throw uploadError

      const { data } = supabase.storage
        .from('avatars')
        .getPublicUrl(path)

      const url = data?.publicUrl

      if (!url) {
        throw new Error('Could not create the photo URL.')
      }

      const { error: profileError } = await supabase
        .from('profiles')
        .update({ avatar_url: url })
        .eq('id', profile.id)

      if (profileError) throw profileError

      setAvatarUrl(url)

      await refreshProfile()
    } catch (err) {
      console.error('Avatar upload failed:', err)

      setAvatarError(
        err?.message || 'Could not update your photo.'
      )
    } finally {
      setAvatarUploading(false)
    }
  }

  const saveUsername = async (e) => {
    e.preventDefault()

    setUsernameSaving(true)
    setUsernameMessage('')
    setUsernameError('')

    const cleanUsername = username.trim().toLowerCase()

    try {
      if (!cleanUsername) {
        throw new Error('Username cannot be empty.')
      }

      if (!/^[a-z0-9_.]{3,32}$/.test(cleanUsername)) {
        throw new Error(
          'Usernames can only use letters, numbers, dots and underscores (3-32 characters).'
        )
      }

      if (cleanUsername === (profile?.username || '').toLowerCase()) {
        setUsernameMessage("That's already your username.")
        return
      }

      const {
        data: existingProfile,
        error: lookupError,
      } = await supabase
        .from('profiles')
        .select('id')
        .ilike('username', cleanUsername)
        .neq('id', profile.id)
        .maybeSingle()

      if (lookupError) throw lookupError

      if (existingProfile) {
        throw new Error(
          'That username is already taken.'
        )
      }

      const { error: updateError } = await supabase
        .from('profiles')
        .update({ username: cleanUsername })
        .eq('id', profile.id)

      if (updateError) {
        if (updateError.code === '23505') {
          throw new Error(
            'That username is already taken.'
          )
        }

        throw updateError
      }

      setUsername(cleanUsername)

      setUsernameMessage(
        'Username updated — use it next time you log in.'
      )

      await refreshProfile()
    } catch (err) {
      console.error('Username save failed:', err)

      setUsernameError(
        err?.message || 'Could not save your username.'
      )
    } finally {
      setUsernameSaving(false)
    }
  }

  const saveFullName = async (e) => {
    e.preventDefault()

    setFullNameSaving(true)
    setFullNameMessage('')
    setFullNameError('')

    const cleanFullName = fullName.trim()

    try {
      if (!cleanFullName) {
        throw new Error('Full name cannot be empty.')
      }

      if (cleanFullName.length > 80) {
        throw new Error('Full name must be 80 characters or fewer.')
      }

      if (cleanFullName === (profile?.full_name || '')) {
        setFullNameMessage("That's already your name.")
        return
      }

      const { error: updateError } = await supabase
        .from('profiles')
        .update({ full_name: cleanFullName })
        .eq('id', profile.id)

      if (updateError) throw updateError

      setFullName(cleanFullName)
      setFullNameMessage('Name updated.')

      await refreshProfile()
    } catch (err) {
      console.error('Full name save failed:', err)

      setFullNameError(
        err?.message || 'Could not save your name.'
      )
    } finally {
      setFullNameSaving(false)
    }
  }

  const saveBio = async (e) => {
    e.preventDefault()

    setBioSaving(true)
    setBioMessage('')
    setBioError('')

    const cleanBio = bio.trim()

    try {
      if (cleanBio.length > 300) {
        throw new Error(
          'Bio must be 300 characters or fewer.'
        )
      }

      const { error: updateError } = await supabase
        .from('profiles')
        .update({ bio: cleanBio || null })
        .eq('id', profile.id)

      if (updateError) throw updateError

      setBioMessage('Bio saved.')

      await refreshProfile()
    } catch (err) {
      console.error('Bio save failed:', err)

      setBioError(
        err?.message || 'Could not save your bio.'
      )
    } finally {
      setBioSaving(false)
    }
  }

  const changePassword = async (e) => {
    e.preventDefault()

    setPwError('')
    setPwMessage('')

    if (newPassword.length < 6) {
      setPwError(
        'New password must be at least 6 characters.'
      )
      return
    }

    if (newPassword !== confirmPassword) {
      setPwError(
        "New passwords don't match."
      )
      return
    }

    setPwSaving(true)

    try {
      // Verifying the current password and updating to the new one
      // both happen server-side in one call, so the browser's own
      // session is never touched — no more "confirming" your
      // password accidentally logging you in a second time.
      const {
        data,
        error: invokeError,
      } = await supabase.functions.invoke(
        'change-password',
        {
          body: {
            currentPassword,
            newPassword,
          },
        }
      )

      if (invokeError) throw invokeError
      if (data?.error) throw new Error(data.error)

      setPwMessage(
        'Password updated successfully.'
      )

      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
    } catch (err) {
      console.error(
        'Password change failed:',
        err
      )

      setPwError(
        err?.message ||
          'Could not update your password.'
      )
    } finally {
      setPwSaving(false)
    }
  }

  const saveContact = async (e) => {
    e.preventDefault()

    setContactSaving(true)
    setContactMessage('')
    setContactError('')

    const cleanEmail =
      contactEmail.trim().toLowerCase()

    try {
      /*
       * Allow the student to remove their recovery email.
       */
      if (!cleanEmail) {
        const {
          error: profileError,
        } = await supabase
          .from('profiles')
          .update({
            contact_email: null,
          })
          .eq('id', profile.id)

        if (profileError) {
          throw profileError
        }

        setContactMessage(
          'Recovery email removed from your profile.'
        )

        await refreshProfile()
        return
      }

      /*
       * Basic email validation.
       */
      const emailPattern =
        /^[^\s@]+@[^\s@]+\.[^\s@]+$/

      if (!emailPattern.test(cleanEmail)) {
        throw new Error(
          'Please enter a valid Gmail or other email address.'
        )
      }

      /*
       * Check whether another profile already uses
       * this recovery email.
       *
       * IMPORTANT:
       * We do NOT modify auth.users here.
       * The student's username/password session
       * therefore remains untouched.
       */
      const {
        data: existingProfile,
        error: lookupError,
      } = await supabase
        .from('profiles')
        .select('id, username')
        .ilike('contact_email', cleanEmail)
        .neq('id', profile.id)
        .maybeSingle()

      if (lookupError) {
        throw lookupError
      }

      if (existingProfile) {
        throw new Error(
          `This email is already connected to another account (${existingProfile.username}). Please use a different recovery email.`
        )
      }

      /*
       * Save ONLY to profiles.contact_email.
       */
      const {
        error: profileError,
      } = await supabase
        .from('profiles')
        .update({
          contact_email: cleanEmail,
        })
        .eq('id', profile.id)

      if (profileError) {
        if (
          profileError.code === '23505'
        ) {
          throw new Error(
            'This email is already connected to another account. Please use a different recovery email.'
          )
        }

        throw profileError
      }

      setContactMessage(
        'Recovery email saved successfully.'
      )

      await refreshProfile()
    } catch (err) {
      console.error(
        'Recovery email save failed:',
        err
      )

      setContactError(
        err?.message ||
          'Could not save the recovery email.'
      )
    } finally {
      setContactSaving(false)
    }
  }

  const saveTargetBand = async (value) => {
    setTargetBand(value)
    setTargetBandSaving(true)
    setTargetBandMessage('')
    setTargetBandError('')

    try {
      const {
        error: profileError,
      } = await supabase
        .from('profiles')
        .update({
          target_band: value,
        })
        .eq('id', profile.id)

      if (profileError) {
        throw profileError
      }

      setTargetBandMessage('Target band updated.')

      await refreshProfile()
    } catch (err) {
      console.error(
        'Target band save failed:',
        err
      )

      setTargetBandError(
        err?.message ||
          'Could not save your target band.'
      )
    } finally {
      setTargetBandSaving(false)
    }
  }

const deleteAccount = async () => {
  setDeleteError('')
  setDeleting(true)

  try {
    const { error } = await supabase.rpc(
      'delete_my_account'
    )

    if (error) {
      throw error
    }

    await signOut()

    onClose()

    window.location.href = '/login'

  } catch (err) {
    console.error(
      'Account deletion failed:',
      err
    )

    setDeleteError(
      err?.message ||
      'Failed to delete account.'
    )

    setDeleting(false)
  }
}
  
  // Telegram-style Settings (30 Dec 2026): a list of rows with coloured
  // icons; each row opens its own page inside the same window.
  const isStudent = profile?.role === 'student'
  const isExaminerRole = profile?.role === 'speaking_examiner' || profile?.role === 'writing_examiner'
  const displayName = profile?.full_name || profile?.username || 'Your account'
  const initials = displayName.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase() || '?'

  const PAGES = {
    account: 'My account',
    notify: 'Notifications',
    privacy: 'Password and email',
    themes: 'Chat themes',
    target: 'Target band',
    payout: 'Payouts',
    delete: 'Delete account',
  }
  const title = PAGES[pane] || 'Settings'

  const field = 'focus-ring w-full rounded-[12px] border border-line bg-panel-2 px-3.5 py-2.5 text-[15px] text-paper placeholder:text-mist'
  const saveBtn = 'focus-ring shrink-0 rounded-[12px] bg-brass px-4 py-2.5 text-[14px] font-extrabold text-onbrass transition hover:bg-brass-dim disabled:opacity-50'
  const ok = (m) => m && <p className="text-[13px] font-semibold text-sage">{m}</p>
  const bad = (m) => m && <p className="text-[13px] font-semibold text-coral">{m}</p>
  const avatarBlock = (size) => avatarUrl
    ? <img src={avatarUrl} alt="Your profile photo" className="shrink-0 rounded-full object-cover" style={{ width: size, height: size }} />
    : <span className="flex shrink-0 items-center justify-center rounded-full font-brand font-semibold text-white" style={{ width: size, height: size, fontSize: size * 0.34, background: 'radial-gradient(circle at 30% 25%, #f3c46b, #e6a33a 45%, #b9771a)' }}>{initials}</span>

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4" onClick={onClose}>
      <div className="flex max-h-[90dvh] w-full max-w-[440px] flex-col overflow-hidden rounded-[22px] bg-panel-2 shadow-2xl" onClick={(e) => e.stopPropagation()}>

        <div className="flex shrink-0 items-center gap-2 px-3 pb-2 pt-3">
          {pane !== 'home' ? (
            <button type="button" onClick={() => setPane('home')} aria-label="Back to Settings" className="focus-ring flex h-10 w-10 items-center justify-center rounded-full text-paper transition hover:bg-panel">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="m15 18-6-6 6-6" /></svg>
            </button>
          ) : <span className="w-2" />}
          <h2 className="flex-1 text-[18px] font-extrabold text-paper">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="focus-ring flex h-10 w-10 items-center justify-center rounded-full text-xl text-mist transition hover:bg-panel hover:text-paper">×</button>
        </div>

        <input ref={avatarInputRef} type="file" accept="image/*" onChange={handleAvatarChange} className="hidden" />

        <div className="flex min-h-0 flex-col gap-3 overflow-y-auto px-3 pb-4">

          {pane === 'home' && (
            <>
              <Card className="flex items-center gap-4 px-4 py-4">
                {avatarBlock(62)}
                <div className="min-w-0">
                  <p className="truncate text-[18px] font-extrabold text-paper">{displayName}</p>
                  <p className="truncate text-[14px] text-mist">@{profile?.username || 'username'}</p>
                </div>
              </Card>
              <Card className="overflow-hidden">
                <button type="button" onClick={() => avatarInputRef.current?.click()} disabled={avatarUploading} className="focus-ring flex w-full items-center gap-3.5 px-4 py-3 text-left text-[15.5px] font-bold text-brass transition hover:bg-panel-2 disabled:opacity-50">
                  <Svg name="cam" size={22} />{avatarUploading ? 'Uploading…' : avatarUrl ? 'Change profile photo' : 'Set profile photo'}
                </button>
              </Card>
              {bad(avatarError)}
              <Group>
                <Row icon="user" bg="#2f7fd8" label="My account" onClick={() => setPane('account')} />
                <Row icon="bell" bg="#e0533d" label="Notifications" value={pushStatus === 'subscribed' || telegramStatus === 'linked' ? 'On' : 'Off'} onClick={() => setPane('notify')} />
                <Row icon="lock" bg="#7a8396" label="Password and email" onClick={() => setPane('privacy')} />
                <Row icon="palette" bg="#1f8fa8" label="Chat themes" value={CHAT_THEMES.find((t) => t.id === defaultTheme)?.name} onClick={() => setPane('themes')} />
              </Group>
              {(isStudent || isExaminerRole) && (
                <Group>
                  {isStudent && <Row icon="target" bg="#e6a33a" label="Target band" value={targetBand != null ? formatTargetBand(targetBand) : 'Not set'} onClick={() => setPane('target')} />}
                  {isExaminerRole && profile?.id && <Row icon="wallet" bg="#2fa36b" label="Payouts" onClick={() => setPane('payout')} />}
                </Group>
              )}
              <Group>
                <Row icon="out" bg="#e0533d" label="Log out" red onClick={async () => { await signOut(); onClose() }} />
                {profile?.role !== 'teacher' && <Row icon="trash" bg="#9aa3b2" label="Delete my account" red onClick={() => setPane('delete')} />}
              </Group>
            </>
          )}

          {pane === 'account' && (() => {
            const nameDirty = fullName.trim() !== (profile?.full_name || '')
            const userDirty = username.trim().toLowerCase() !== (profile?.username || '').toLowerCase()
            const bioDirty = bio.trim() !== (profile?.bio || '')
            const pill = 'focus-ring shrink-0 rounded-full bg-brass px-3.5 py-1.5 text-[13px] font-extrabold text-onbrass transition hover:bg-brass-dim disabled:opacity-50'
            const rowInput = 'focus-ring w-full min-w-0 bg-transparent py-1 text-[16px] font-semibold text-paper outline-none placeholder:font-normal placeholder:text-mist'
            const note = 'px-4 pt-1.5 text-[12.5px] leading-snug text-mist'
            return (
              <>
                {/* The photo is the first thing: press it to change it. */}
                <div className="flex flex-col items-center gap-2 pb-1 pt-2">
                  <button type="button" onClick={() => avatarInputRef.current?.click()} disabled={avatarUploading} aria-label={avatarUrl ? 'Change photo' : 'Set photo'} className="focus-ring group relative rounded-full disabled:opacity-60">
                    {avatarBlock(104)}
                    <span className="absolute bottom-0.5 right-0.5 flex h-9 w-9 items-center justify-center rounded-full border-[3px] border-panel-2 bg-brass text-onbrass transition group-hover:scale-110"><Svg name="cam" size={17} /></span>
                  </button>
                  <p className="mt-1 text-[21px] font-extrabold leading-tight text-paper">{displayName}</p>
                  <p className="-mt-1 text-[14px] font-semibold text-mist">{avatarUploading ? 'Uploading your photo…' : `@${profile?.username || 'username'}`}</p>
                  {bad(avatarError)}
                </div>

                <div>
                  <Card className="divide-y divide-line overflow-hidden">
                    <form onSubmit={saveFullName} className="flex items-center gap-3 px-4 py-2.5">
                      <label className="flex min-w-0 flex-1 flex-col">
                        <span className="text-[12px] font-bold text-mist">Full name</span>
                        <input value={fullName} onChange={(e) => setFullName(e.target.value)} maxLength={80} className={rowInput} placeholder="Your full name" />
                      </label>
                      {nameDirty && <button disabled={fullNameSaving} className={pill}>{fullNameSaving ? 'Saving…' : 'Save'}</button>}
                    </form>
                    <form onSubmit={saveUsername} className="flex items-center gap-3 px-4 py-2.5">
                      <label className="flex min-w-0 flex-1 flex-col">
                        <span className="text-[12px] font-bold text-mist">Username</span>
                        <span className="flex items-center"><span className="text-[16px] font-semibold text-mist">@</span><input value={username} onChange={(e) => setUsername(e.target.value)} className={rowInput} placeholder="username" /></span>
                      </label>
                      {userDirty && <button disabled={usernameSaving} className={pill}>{usernameSaving ? 'Saving…' : 'Save'}</button>}
                    </form>
                  </Card>
                  <p className={note}>Teachers and classmates see your name. You log in with your username: letters, numbers, dots and underscores only.</p>
                  <div className="px-4">{ok(fullNameMessage)}{bad(fullNameError)}{ok(usernameMessage)}{bad(usernameError)}</div>
                </div>

                <form onSubmit={saveBio}>
                  <Card className="px-4 pb-2.5 pt-3">
                    <span className="text-[12px] font-bold text-mist">Bio</span>
                    <textarea value={bio} onChange={(e) => setBio(e.target.value)} maxLength={300} rows={3} placeholder="A few words about you" className={`${rowInput} resize-none leading-relaxed`} />
                    <div className="flex items-center justify-between gap-3 pt-1">
                      <span className={`text-[12px] font-bold tabular-nums ${bio.length > 270 ? 'text-coral' : 'text-mist'}`}>{300 - bio.length} left</span>
                      {bioDirty && <button disabled={bioSaving} className={pill}>{bioSaving ? 'Saving…' : 'Save bio'}</button>}
                    </div>
                  </Card>
                  <p className={note}>Classmates see it on your profile, for example your target, your school or what you enjoy.</p>
                  <div className="px-4">{ok(bioMessage)}{bad(bioError)}</div>
                </form>
              </>
            )
          })()}

          {pane === 'notify' && (
            <>
              <Card className="flex flex-col gap-3 px-4 py-4">
                <p className="text-[16px] font-extrabold text-paper">Push notifications</p>
                <p className="-mt-2 text-[13.5px] text-mist">New homework, deadlines and daily reminders on your phone or computer, even when this site is closed.</p>
                {pushStatus === 'unsupported' && <p className="text-[14px] text-mist">Not supported on this browser or device.</p>}
                {pushStatus === 'denied' && <p className="text-[14px] text-coral">Blocked in your browser settings. Allow notifications for this site to turn them on.</p>}
                {(pushStatus === 'subscribed' || pushStatus === 'not-subscribed') && (
                  <button type="button" onClick={togglePush} disabled={pushBusy} className={`focus-ring rounded-[12px] py-2.5 text-[14.5px] font-extrabold disabled:opacity-50 ${pushStatus === 'subscribed' ? 'border border-line text-paper hover:border-coral hover:text-coral' : 'bg-brass text-onbrass hover:bg-brass-dim'}`}>
                    {pushBusy ? 'Working…' : pushStatus === 'subscribed' ? 'Turn off push notifications' : 'Turn on push notifications'}
                  </button>
                )}
                {bad(pushError)}
              </Card>
              <Card className="flex flex-col gap-3 px-4 py-4">
                <p className="text-[16px] font-extrabold text-paper">Telegram</p>
                <p className="-mt-2 text-[13.5px] text-mist">Get the "starting in 5 minutes" speaking exam alert on Telegram too.</p>
                {telegramStatus === 'linked' && (
                  <div className="flex items-center justify-between gap-3 rounded-[12px] bg-sage/10 px-3 py-2.5">
                    <p className="text-[14px] font-semibold text-sage">Connected{telegramLink?.telegram_username ? ` as @${telegramLink.telegram_username}` : ''}</p>
                    <button type="button" onClick={disconnectTelegram} disabled={telegramBusy} className="focus-ring shrink-0 text-[13px] font-bold text-coral disabled:opacity-50">Disconnect</button>
                  </div>
                )}
                {telegramStatus === 'connecting' && <p className="text-[14px] text-mist">Open Telegram, tap Start, then share your contact when the bot asks. This page updates once it's linked.</p>}
                {(telegramStatus === 'not-linked' || telegramStatus === 'connecting') && (
                  <button type="button" onClick={connectTelegram} disabled={telegramBusy} className="focus-ring rounded-[12px] border border-line py-2.5 text-[14.5px] font-extrabold text-paper hover:border-brass hover:text-brass disabled:opacity-50">
                    {telegramBusy ? 'Opening Telegram…' : telegramStatus === 'connecting' ? 'Open Telegram again' : 'Connect Telegram'}
                  </button>
                )}
                {bad(telegramError)}
              </Card>
            </>
          )}

          {pane === 'privacy' && (
            <>
              <form onSubmit={changePassword} className="flex flex-col gap-2">
                <Label>Change password</Label>
                <input type="password" placeholder="Current password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} className={field} required />
                <input type="password" placeholder="New password (at least 6 characters)" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} className={field} minLength={6} required />
                <input type="password" placeholder="Type the new password again" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} className={field} required />
                {bad(pwError)}{ok(pwMessage)}
                <button disabled={pwSaving} className={saveBtn}>{pwSaving ? 'Updating…' : 'Update password'}</button>
              </form>
              <form onSubmit={saveContact} className="mt-2 flex flex-col gap-2">
                <Label>Recovery email</Label>
                <input type="email" placeholder="you@gmail.com" value={contactEmail} onChange={(e) => setContactEmail(e.target.value)} className={field} />
                <p className="px-1 text-[12.5px] text-mist">If you forget your password, the reset link goes here.</p>
                {ok(contactMessage)}{bad(contactError)}
                <button disabled={contactSaving} className={saveBtn}>{contactSaving ? 'Saving…' : 'Save recovery email'}</button>
              </form>
            </>
          )}

          {pane === 'themes' && (
            <Card className="px-3 py-3">
              <ChatThemeSwatches theme={defaultTheme} onPick={setDefaultTheme} />
              <p className="px-1 pt-3 text-[13px] text-mist">This is the theme for every chat. You can still give one chat its own theme with the palette button at the top of that chat. Auto switches with day and night mode, and only you see your theme.</p>
            </Card>
          )}

          {pane === 'target' && isStudent && (
            <Card className="flex flex-col gap-3 px-3 py-3">
              <div className="grid grid-cols-5 gap-1.5">
                {TARGET_BANDS.map((band) => (
                  <button type="button" key={band.value} disabled={targetBandSaving} onClick={() => saveTargetBand(band.value)} aria-pressed={targetBand === band.value}
                    className={`focus-ring flex flex-col items-center gap-0.5 rounded-[12px] border px-1.5 py-2.5 text-center transition-colors disabled:opacity-50 ${targetBand === band.value ? 'border-brass bg-brass/10 text-brass' : 'border-line text-mist hover:border-brass/50'}`}>
                    <TargetBandIcon value={band.value} className="h-[18px] w-[18px]" />
                    <span className="text-[15px] font-extrabold leading-none">{formatTargetBand(band.value)}</span>
                  </button>
                ))}
              </div>
              {ok(targetBandMessage)}{bad(targetBandError)}
            </Card>
          )}

          {pane === 'payout' && isExaminerRole && profile?.id && <ExaminerPayoutCard userId={profile.id} />}

          {pane === 'delete' && profile?.role !== 'teacher' && (
            <Card className="flex flex-col gap-3 px-4 py-4">
              <p className="text-[14px] text-paper">This permanently deletes your account, homework, recordings and chat history. It can't be undone. Type <b>DELETE</b> to confirm.</p>
              <input value={deleteConfirmText} onChange={(e) => setDeleteConfirmText(e.target.value)} className={`${field} !border-coral`} placeholder="Type DELETE" />
              {bad(deleteError)}
              <button type="button" onClick={deleteAccount} disabled={deleteConfirmText !== 'DELETE' || deleting} className="focus-ring rounded-[12px] bg-coral py-2.5 text-[14.5px] font-extrabold text-white disabled:opacity-40">{deleting ? 'Deleting…' : 'Permanently delete my account'}</button>
            </Card>
          )}
        </div>
      </div>
    </div>
  )
}
