import { useState, type FormEvent } from 'react'
import { ArrowRight, Eye, EyeOff, LockKeyhole, Mail, UserRound } from 'lucide-react'
import type { Session, User } from '../shared/types'
import { api, saveToken, useAction } from './api'
import { Art, ErrorText, Logo } from './ui'

export function Auth({ onSignIn, expired }: { onSignIn: (user: User) => void, expired: boolean }) {
  const [signup, setSignup] = useState(false)
  const [reveal, setReveal] = useState(false)
  const { error, setError, pending, run } = useAction()

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const fields = Object.fromEntries(new FormData(e.currentTarget))
    run(async () => {
      const { user, token } = await api<Session>(signup ? '/auth/register' : '/auth/login', 'POST', fields)
      saveToken(token)
      onSignIn(user)
    })
  }

  return <main className="auth-shell">
    <section className="auth-stage">
      <Art name="festival" />
      <div className="relative"><Logo /></div>
      <div className="relative">
        <h1>Good nights<br />start <em>here.</em></h1>
        <p>Live music, games, shows and more. All in one place.</p>
      </div>
    </section>
    <section className="auth-form">
      <div className="w-full max-w-[395px]">
        <div className="lg:hidden mb-9"><Logo /></div>
        <h2>{signup ? 'Create your account' : 'Welcome back'}</h2>
        <p className="muted mt-2 mb-8">{signup ? 'Discover events and keep your tickets together.'
          : expired ? 'Your session expired. Sign in to continue.' : 'Sign in to find your next live event.'}</p>
        <form onSubmit={submit} className="grid gap-5" key={String(signup)}>
          {signup && <label>Full name<span className="control"><UserRound /><input name="name" autoComplete="name"
            placeholder="Your full name" required maxLength={80} /></span></label>}
          <label>Email address<span className="control"><Mail />
            <input type="email" autoComplete="email" name="email" placeholder="you@example.com" required />
          </span></label>
          <div>
            <label htmlFor="password">Password</label>
            <div className="control"><LockKeyhole />
              <input id="password" name="password" type={reveal ? 'text' : 'password'} required
                minLength={signup ? 8 : 1} maxLength={128} placeholder={signup ? 'At least 8 characters' : 'Enter your password'}
                autoComplete={signup ? 'new-password' : 'current-password'} />
              <button type="button" aria-label={reveal ? 'Hide password' : 'Show password'} onClick={() => setReveal(!reveal)}>
                {reveal ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>
          <ErrorText error={error} />
          <button className="primary mt-1" disabled={pending}>{pending ? 'Please wait…' : signup ? 'Create account' : 'Sign in'}
            <ArrowRight size={18} /></button>
        </form>
        <p className="muted text-center text-sm mt-7">{signup ? 'Already have an account?' : 'New to Frontrow?'}{' '}
          <button className="text-btn" disabled={pending} onClick={() => {
            setSignup(!signup); setReveal(false); setError('')
          }}>{signup ? 'Sign in' : 'Create account'}</button>
        </p>
      </div>
    </section>
  </main>
}
