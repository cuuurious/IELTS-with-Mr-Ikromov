import { claimThisDevice } from '../lib/deviceSession'
import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  useRef,
} from 'react'
import { supabase } from '../lib/supabaseClient'
import { reportError } from '../lib/errorReporter'

const AuthContext = createContext(null)

// Neither initializeAuth() nor loadProfile() below used to have a
// timeout or a try/catch around their Supabase calls. That was fine
// as long as those calls always either succeeded or failed fast — but
// if one ever hangs (a slow/unstable connection, or Supabase itself
// briefly struggling) it hangs FOREVER, because nothing ever runs the
// setLoading(false) / setProfileLoading(false) that lets the app past
// its "Just a moment…" screen. That's exactly what a stuck-forever
// loading screen that survives a refresh, a private window, and even
// a different browser looks like — it isn't a caching problem at all,
// it's the exact same request hanging the exact same way every time.
// Racing every such call against a timeout guarantees the app always
// moves on to a real error state (with a Retry button) instead of
// staying frozen indefinitely.
const AUTH_TIMEOUT_MS = 15000

function withTimeout(promise, ms, message) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(message))
    }, ms)

    promise.then(
      (value) => {
        clearTimeout(timer)
        resolve(value)
      },
      (error) => {
        clearTimeout(timer)
        reject(error)
      }
    )
  })
}

// A stale access token — "JWT expired", PostgREST code PGRST301, or a
// plain 401 — isn't a real failure the way a network drop or a genuine
// server error is. It just means the token went stale while the tab
// was backgrounded or the laptop was asleep long enough that
// Supabase's own background refresh timer never got to run. This is
// what a "JWT expired" screen with a "Try again" button that never
// actually works looked like before this existed: loadProfile() below
// used to just retry the SAME query with the SAME stale token on every
// click, so it failed the exact same way forever. Recognizing this
// specific case lets loadProfile() force one real token refresh before
// giving up.
// 2026-11-11: only these mean the sign-in is really over. A refresh that
// failed because the connection dropped (timeout, "Failed to fetch",
// Supabase's AuthRetryableFetchError) used to sign the student out too —
// and then they couldn't sign back in until the connection returned
// ("it logs me out and doesn't work for 10 minutes").
function isDeadRefreshToken(err) {
  if (!err) return false
  if (err.name === 'AuthRetryableFetchError') return false
  const message = String(err.message || '').toLowerCase()
  if (/taking too long|failed to fetch|load failed|network|timeout|timed out|aborted/.test(message)) return false
  return (
    /refresh token|invalid grant|session.*(not found|expired)|already used|revoked/.test(message) ||
    err.status === 400 ||
    err.status === 401 ||
    err.status === 403
  )
}

function isAuthTokenError(err) {
  const message = String(err?.message || '').toLowerCase()

  return (
    message.includes('jwt') ||
    message.includes('token is expired') ||
    err?.status === 401 ||
    err?.code === 'PGRST301'
  )
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null)
  const [profile, setProfile] = useState(null)
  // Latest profile, readable from inside the auth listener below
  // (which is created once and would otherwise see a stale value).
  const profileRef = useRef(null)
  // True while the person themselves is signing out (2026-11-11), so a
  // sign-out that the person did NOT ask for can be reported.
  const manualSignOutRef = useRef(false)
  profileRef.current = profile
  const [loading, setLoading] = useState(true)
  // Set whenever the initial session check or a profile fetch fails
  // or times out, so Gate() in App.jsx can show a real "something went
  // wrong, try again" screen instead of hanging on the spinner forever
  // or silently pretending everything is fine.
  const [authError, setAuthError] = useState('')
  // Separate from `loading` (which only covers the very first check of
  // "is anyone signed in"). This covers every later profile (re)fetch —
  // on the initial load, when the tab regains focus, when Supabase
  // silently refreshes the token, and so on. Gate() in App.jsx combines
  // the two so it never shows "waiting for approval" while a profile
  // fetch is still in flight — that flash was happening because
  // `profile` briefly reads as null (not-yet-fetched looks identical
  // to genuinely-has-no-profile) while a fetch was still running, and
  // Gate had no way to tell the two apart.
  const [profileLoading, setProfileLoading] = useState(false)
  const [isRecoveringPassword, setIsRecoveringPassword] =
    useState(
      window.location.pathname === '/reset-password'
    )

  const fetchProfileRow = useCallback(async (userId) => {
    const { data, error } = await withTimeout(
      supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .maybeSingle(),
      AUTH_TIMEOUT_MS,
      'Loading your profile is taking too long. Please check your connection and try again.'
    )

    if (error) {
      throw error
    }

    // Keep the very same object when nothing changed, so screens that
    // depend on `profile` don't re-render / re-fetch for no reason.
    setProfile((prev) =>
      prev && data && JSON.stringify(prev) === JSON.stringify(data)
        ? prev
        : data || null
    )
  }, [])

  // 2026-10-06: one profile fetch per user at a time. Signing in used
  // to fetch the profile twice (once from signIn(), once from the
  // SIGNED_IN event) — a second call while one is in flight now just
  // waits for the first.
  const profileInFlightRef = useRef(null)

  const loadProfile = useCallback((userId) => {
    if (!userId) {
      setProfile(null)
      return Promise.resolve()
    }

    const inFlight = profileInFlightRef.current
    if (inFlight && inFlight.userId === userId) return inFlight.promise

    const promise = loadProfileNow(userId).finally(() => {
      if (profileInFlightRef.current?.promise === promise) {
        profileInFlightRef.current = null
      }
    })

    profileInFlightRef.current = { userId, promise }
    return promise
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const loadProfileNow = async (userId) => {
    setProfileLoading(true)
    setAuthError('')

    try {
      await fetchProfileRow(userId)
    } catch (err) {
      // A stale access token surfaces here as a real query error (most
      // often the literal string "JWT expired"), not something
      // Supabase already recovered from on its own — its background
      // refresh timer only runs while the tab is active, so a laptop
      // asleep or a phone backgrounded past the token's lifetime comes
      // back with a token that's already dead. One explicit refresh
      // almost always fixes this; only if the refresh token itself has
      // also expired (this device hasn't been used in a long time) is
      // this a real sign-out rather than something to retry.
      if (isAuthTokenError(err)) {
        try {
          const { data: refreshed, error: refreshError } =
            await withTimeout(
              supabase.auth.refreshSession(),
              AUTH_TIMEOUT_MS,
              'Refreshing your session is taking too long. Please check your connection and try again.'
            )

          if (refreshError || !refreshed?.session) {
            throw refreshError || new Error('Session refresh failed.')
          }

          setSession(refreshed.session)
          await fetchProfileRow(userId)
          return
        } catch (refreshErr) {
          // Could not reach Supabase: keep the student signed in and fall
          // through to the "connection" handling below (it keeps the page
          // on screen and tries again by itself when the connection is back).
          if (!isDeadRefreshToken(refreshErr)) {
            err = refreshErr
          } else {
          // The refresh token is dead too — there is no session left
          // to recover, so land the person on the login screen instead
          // of a "Try again" button that can never succeed.
          console.error(
            'Session refresh failed — signing out:',
            refreshErr
          )
          manualSignOutRef.current = true
          await supabase.auth.signOut({ scope: 'local' })
          reportError(
            { message: `Signed out: the session could not be renewed (${String(refreshErr?.message || refreshErr).slice(0, 160)})` },
            '',
            { always: true, signedOut: true }
          )
          setSession(null)
          setProfile(null)
          setAuthError('')
          return
          }
        }
      }

      // Whatever the cause — a network drop, a timeout, Supabase
      // itself erroring — this must never leave profileLoading stuck
      // at true. That was the actual bug behind a loading screen that
      // never went away even after a refresh or a different browser:
      // the exact same request failing the exact same way every time,
      // with nothing here to catch it and let the app move on.
      console.error('Could not load profile:', err)

      // 2026-10-06: a failed BACKGROUND refresh (this user's profile is
      // already on screen) keeps that profile instead of throwing the
      // person out to an error screen over a network blip.
      if (profileRef.current?.id === userId) {
        return
      }

      setProfile(null)
      setAuthError(
        err?.message ||
          'Could not load your profile. Please try again.'
      )
    } finally {
      setProfileLoading(false)
    }
  }

  useEffect(() => {
    let mounted = true

    const initializeAuth = async () => {
      try {
        const {
          data,
          error,
        } = await withTimeout(
          supabase.auth.getSession(),
          AUTH_TIMEOUT_MS,
          'Checking your sign-in is taking too long. Please check your connection and try again.'
        )

        if (!mounted) return

        if (error) {
          throw error
        }

        const initialSession = data?.session || null

        setSession(initialSession)

        /*
         * Password recovery has its own route and its own
         * session handling. Do not load the normal profile
         * while the user is on /reset-password.
         */
        const recoveryRoute =
          window.location.pathname === '/reset-password'

        if (recoveryRoute) {
          setIsRecoveringPassword(true)
          setProfile(null)
        } else if (initialSession?.user?.id) {
          await loadProfile(
            initialSession.user.id
          )
        } else {
          setProfile(null)
        }
      } catch (err) {
        // Same reasoning as loadProfile's catch below: whatever fails
        // here, `loading` must still clear so the app never gets
        // stuck on the "Just a moment…" screen forever — that's worse
        // than just falling back to the login screen, which the
        // person can always retry from.
        if (!mounted) return

        console.error(
          'Could not get auth session:',
          err
        )

        setSession(null)
        setProfile(null)
        setAuthError(
          err?.message ||
            'Could not check your sign-in. Please try again.'
        )
      } finally {
        if (mounted) {
          setLoading(false)
        }
      }
    }

    initializeAuth()

    const {
      data: sub,
    } = supabase.auth.onAuthStateChange(
      // 2026-10-06: no longer async, and nothing here awaits a Supabase
      // call — supabase-js runs this callback while holding its auth
      // lock, so awaiting another Supabase request inside it can
      // deadlock (documented in the supabase-js docs). The profile
      // fetch below is deferred with setTimeout(…, 0) instead.
      (event, sess) => {
        if (!mounted) return

        /*
         * Supabase fires PASSWORD_RECOVERY when the
         * user opens a valid password-reset link.
         */
        if (
          event === 'PASSWORD_RECOVERY' ||
          window.location.pathname === '/reset-password'
        ) {
          setIsRecoveringPassword(true)
          setSession(sess)
          setProfile(null)
          setLoading(false)
          return
        }

        setIsRecoveringPassword(false)
        setSession(sess)

        if (event === 'SIGNED_OUT') {
          if (!manualSignOutRef.current && profileRef.current?.id) {
            reportError(
              { message: 'Signed out: Supabase ended the session (the sign-in could not be renewed)' },
              '',
              { always: true, signedOut: true }
            )
          }
          manualSignOutRef.current = false
        }

        /*
         * event === 'INITIAL_SESSION' fires immediately on every single
         * page load, re-announcing the exact same session
         * initializeAuth() above just finished checking a moment
         * earlier. event === 'TOKEN_REFRESHED' fires every time a
         * signed-in student's access token silently renews in the
         * background — by default about once an hour, for as long as
         * their tab stays open. Neither one means the STUDENT'S ROW in
         * `profiles` needs re-fetching — nothing about their profile
         * changes just because their token renewed.
         *
         * This used to call loadProfile() on both of those anyway,
         * which meant two things: (1) every page load queried
         * `profiles` twice at once — here, and from initializeAuth —
         * for zero benefit, and (2) far more seriously, any group of
         * students whose tokens happen to be in sync (e.g. everyone who
         * logged in around the start of the same class) would all have
         * their tokens quietly refresh within moments of each other,
         * roughly an hour later, each one firing an extra, completely
         * unnecessary `profiles` query at the same time. A burst like
         * that — dozens of students at once, on phones and laptops,
         * with nothing the student actually did to trigger it — is
         * exactly the kind of spike that can tip a project into
         * genuine timeouts for a lot of people simultaneously, which is
         * what "Could not load profile: ...taking too long" happening
         * to many students at once actually looks like from the
         * server's side. Only a real sign-in (a new login) or sign-out
         * actually needs to touch the profile.
         */
        if (
          event === 'INITIAL_SESSION' ||
          event === 'TOKEN_REFRESHED'
        ) {
          return
        }

        /*
         * SPEED (2026-09-30): supabase-js also fires SIGNED_IN every
         * time the tab regains focus (switching back from Telegram, a
         * phone waking up…) — for the SAME, already signed-in user.
         * That re-downloaded the profile on every switch back (~600
         * `profiles` requests a day) and briefly flagged the profile as
         * loading. Only a different user signing in (or an account
         * still waiting for approval) needs a fetch.
         */
        if (
          event === 'SIGNED_IN' &&
          sess?.user?.id &&
          profileRef.current?.id === sess.user.id &&
          // Someone still waiting for approval keeps the old behaviour,
          // so coming back to the tab still notices they've been let in.
          profileRef.current?.status === 'approved'
        ) {
          return
        }

        if (sess?.user?.id) {
          const userId = sess.user.id
          // Flag it now so Gate() doesn't flash "waiting for approval"
          // during the one-tick gap before the fetch starts.
          setProfileLoading(true)
          setTimeout(() => {
            if (mounted) loadProfile(userId)
          }, 0)
        } else {
          setProfile(null)
        }
      }
    )

    return () => {
      mounted = false
      sub.subscription.unsubscribe()
    }
  }, [loadProfile])

  const signUp = async ({
    username,
    password,
    fullName,
    // Registration only ever creates student accounts. Jasur Ikromov is
    // the only teacher on this site, so whatever "role" a caller passes
    // in is ignored here — this is a second layer of protection behind
    // Register.jsx no longer offering a teacher option at all, in case
    // this function is ever called from somewhere else in the future.
    groupIds,
    contactEmail,
    targetBand,
  }) => {
    const normalizedUsername = username
      .trim()
      .toLowerCase()

    // Sign-up now happens as ONE server-side step (see the
    // create-student-account edge function) instead of the separate
    // browser round-trips this used to be (create the login, check
    // the username, check the contact email, insert the profile).
    // That old shape meant a lost connection or a closed tab partway
    // through could strand a real auth account with no profile behind
    // it — permanently blocking that username, since its derived
    // email would already be "registered" with nothing usable behind
    // it. Doing all of it in one request server-side means that can't
    // happen anymore, and it also automatically cleans up any account
    // that got stranded that way before this fix, the next time that
    // username is tried again. The username-taken and
    // email-already-used checks now happen inside that same function
    // too, using the admin client, so they can't be skipped or raced.
    const {
      data,
      error,
    } = await supabase.functions.invoke(
      'create-student-account',
      {
        body: {
          username: normalizedUsername,
          password,
          fullName,
          contactEmail,
          targetBand,
          groupIds,
        },
      }
    )

    if (error) {
      // supabase.functions.invoke() wraps a non-2xx response in a
      // generic error whose real message (the friendly one the
      // function sent back, e.g. "That username is already taken")
      // lives on error.context, not error.message.
      let message = error.message

      try {
        const body = await error.context?.json?.()
        if (body?.error) {
          message = body.error
        }
      } catch {
        // Ignore — fall back to error.message below.
      }

      throw new Error(
        message || 'Sign up failed. Please try again.'
      )
    }

    if (!data?.userId || !data?.email) {
      throw new Error(
        'Sign up did not return a new account. Please try logging in.'
      )
    }

    // The account and profile now both exist server-side — this is
    // exactly the same call the normal login screen makes, just with
    // the credentials the person just chose, so the browser ends up
    // signed in the ordinary way.
    const {
      error: signInError,
    } = await supabase.auth.signInWithPassword({
      email: data.email,
      password,
    })

    if (signInError) {
      throw signInError
    }

    // One device at a time (migration_109): this device is the account's.
    await claimThisDevice()

    await loadProfile(data.userId)

    return data
  }

  const signIn = async ({
    username,
    password,
  }) => {
    // 29 Dec 2026 (migration_180): the email is only given back when the password is right,
    // so nobody can find a student's email from their username.
    const {
      data: emailData,
      error: lookupError,
    } = await supabase.rpc('login_email', {
      p_username: username.trim().toLowerCase(),
      p_password: password,
    })

    if (lookupError) {
      throw lookupError
    }

    const email = typeof emailData === 'string' ? emailData : null

    if (!email) {
      throw new Error('Invalid login credentials')
    }

    const {
      data,
      error,
    } =
      await supabase.auth.signInWithPassword({
        email,
        password,
      })

    if (error) {
      throw error
    }

    setIsRecoveringPassword(false)

    // One device at a time (migration_109): this device is the account's.
    await claimThisDevice()

    await loadProfile(
      data.user.id
    )

    return data
  }

  /*
   * Password recovery uses the REAL recovery email.
   *
   * Normal login still uses username.
   * Forgot-password uses the email address directly.
   */
  const sendPasswordReset = async (
    email
  ) => {
    const cleanEmail =
      email?.trim().toLowerCase()

    if (!cleanEmail) {
      throw new Error(
        'Please enter your recovery email.'
      )
    }

    const {
      error,
    } =
      await supabase.auth.resetPasswordForEmail(
        cleanEmail,
        {
          redirectTo:
  'https://ieltswithmrikromov.com/reset-password',
        }
      )

    if (error) {
      throw error
    }
  }

  // 2026-11-11: when the profile could not load because the connection
  // dropped, try again by itself — every 15 seconds, and straight away
  // when the browser says the connection is back — instead of leaving the
  // student on an error screen until they press Try again.
  useEffect(() => {
    const userId = session?.user?.id
    if (!authError || !userId || profile) return undefined
    const retry = () => {
      if (document.visibilityState === 'visible') loadProfile(userId)
    }
    const timer = setInterval(retry, 15000)
    window.addEventListener('online', retry)
    window.addEventListener('ielts-connection-restored', retry)
    return () => {
      clearInterval(timer)
      window.removeEventListener('online', retry)
      window.removeEventListener('ielts-connection-restored', retry)
    }
  }, [authError, session?.user?.id, profile, loadProfile])

  // 2026-11-09: 'local' = sign out THIS device only. The default
  // ('global') ended the account's sessions on every device, so when the
  // one-device check signed out a student's old phone, it also killed the
  // computer they had just signed in on — and they were thrown out there
  // too, again and again.
  const signOut = async () => {
    manualSignOutRef.current = true
    await supabase.auth.signOut({ scope: 'local' })
    setSession(null)
    setProfile(null)
    setIsRecoveringPassword(false)
  }

  const refreshProfile = () =>
    loadProfile(
      session?.user?.id
    )

  return (
    <AuthContext.Provider
      value={{
        session,
        profile,
        loading,
        profileLoading,
        authError,
        isRecoveringPassword,
        signUp,
        signIn,
        signOut,
        refreshProfile,
        sendPasswordReset,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () =>
  useContext(AuthContext)
