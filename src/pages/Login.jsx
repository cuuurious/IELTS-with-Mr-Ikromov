import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import AuthShell, { AuthField, AuthNotice, authInputClass, authPrimaryButtonClass } from '../components/AuthShell'
import { takeKickedMessage } from '../lib/deviceSession'

export default function Login() {
  const { signIn } = useAuth()
  const navigate = useNavigate()

  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  // Signed out because the account was opened on another device (migration_109).
  const [kicked] = useState(() => takeKickedMessage())
  const [loading, setLoading] = useState(false)
  const [showPassword, setShowPassword] = useState(false)

  const submit = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)

    try {
      await signIn({ username, password })
      navigate('/app')
    } catch (err) {
      setError(
        err.message === 'Invalid login credentials'
          ? 'Wrong username or password.'
          : err.message
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthShell
      title="Your IELTS study room with Mr Jasur Ikromov."
      subtitle="Homework, word lists, full mock exams and your teacher's feedback, all in one place."
      cardTitle="Sign in"
      cardSubtitle="Pick up where you left off."
      footer={
        <>
          New here?{' '}
          <Link to="/register" className="focus-ring rounded font-semibold text-paper hover:underline">
            Create an account
          </Link>
        </>
      }
    >
      <form onSubmit={submit} className="flex flex-col gap-4">
        <AuthField label="Username">
          <input
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            className={authInputClass}
            placeholder="aziz_08"
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            required
          />
        </AuthField>

        <AuthField label="Password">
          <span className="relative block">
          <input
            type={showPassword ? 'text' : 'password'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={`${authInputClass} pr-14`}
            placeholder="Your password"
            autoComplete="current-password"
            required
          />
          <button type="button" onClick={() => setShowPassword((v) => !v)} aria-label={showPassword ? 'Hide password' : 'Show password'} aria-pressed={showPassword}
            className="focus-ring absolute bottom-0 right-1.5 flex h-12 w-11 items-center justify-center rounded-[12px] text-mist hover:text-paper">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" /><circle cx="12" cy="12" r="3" />{showPassword && <path d="m3 3 18 18" />}
            </svg>
          </button>
          </span>
        </AuthField>

        {kicked && !error && <AuthNotice>{kicked}</AuthNotice>}
        {error && <AuthNotice>{error}</AuthNotice>}

        <button type="submit" disabled={loading} className={authPrimaryButtonClass}>
          {loading ? 'Signing in…' : 'Sign in'}
        </button>

        <Link to="/forgot-password" className="focus-ring mx-auto rounded text-sm font-medium text-paper-dim hover:text-paper hover:underline">
          Forgot your password?
        </Link>
      </form>

      {/* Entry test for people who are not students yet (2026-11-11):
          no account needed; they type the code Mr Ikromov gives them. */}
      <Link
        to="/entry"
        className="focus-ring mt-4 flex items-center gap-3.5 rounded-[18px] bg-panel-2 px-3.5 py-3 text-left transition hover:bg-[color-mix(in_srgb,var(--color-brass)_8%,var(--color-panel-2))]"
      >
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[13px] bg-[#e6a33a] text-[#17213a]" aria-hidden="true">
          <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 3h6l1 3H8z" /><rect x="5" y="5" width="14" height="16" rx="2" /><path d="m9 13 2 2 4-4" /></svg>
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-bold text-paper">Not a student yet? Take the free entry test</span>
          <span className="mt-0.5 block text-[13px] text-mist">Find your level in 35 minutes. No account needed: ask Mr Ikromov for the test code.</span>
        </span>
        <svg className="h-5 w-5 shrink-0 text-mist" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6" /></svg>
      </Link>
    </AuthShell>
  )
}
