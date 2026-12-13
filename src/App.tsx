import { useEffect, useRef, useState } from 'react'
import { ChevronDown, Compass, LayoutDashboard, LogOut, Ticket } from 'lucide-react'
import type { User } from '../shared/types'
import { api, forgetToken, savedToken } from './api'
import { Auth } from './Auth'
import { Explore } from './Explore'
import { Bookings } from './Bookings'
import { Manage } from './Manage'
import { LoadState, Logo } from './ui'

function Header({ user, page, onSignOut }: { user: User, page: string, onSignOut: () => void }) {
  const [open, setOpen] = useState(false)
  const account = useRef<HTMLDivElement>(null)
  useEffect(() => {
    function close(e: MouseEvent) {
      if (!account.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('click', close)
    return () => document.removeEventListener('click', close)
  }, [])
  return <header className="topbar">
    <div className="wrap topbar-inner">
      <a href="#explore" aria-label="Frontrow home"><Logo /></a>
      <nav aria-label="Main">
        <a href="#explore" aria-current={page === 'explore' ? 'page' : undefined}><Compass />Explore</a>
        <a href="#bookings" aria-current={page === 'bookings' ? 'page' : undefined}><Ticket />My bookings</a>
        {user.role === 'admin' && <a href="#manage" aria-current={page === 'manage' ? 'page' : undefined}>
          <LayoutDashboard />Manage events</a>}
      </nav>
      <div className="relative ml-auto" ref={account} onKeyDown={e => { if (e.key === 'Escape') setOpen(false) }}>
        <button className="profile" aria-label="Account menu" aria-expanded={open} onClick={() => setOpen(!open)}>
          <span className="avatar">{user.name.split(/\s+/).slice(0, 2).map(p => p[0]).join('').toUpperCase()}</span>
          <span className="hidden sm:inline truncate max-w-36">{user.name}</span><ChevronDown size={16} />
        </button>
        {open && <div className="popover">
          <strong className="block truncate">{user.name}</strong><span className="block muted truncate">{user.email}</span>
          <button onClick={onSignOut}><LogOut size={16} />Sign out</button>
        </div>}
      </div>
    </div>
  </header>
}

export function App() {
  const [user, setUser] = useState<User | null>(null)
  const [expired, setExpired] = useState(false)
  const [restoring, setRestoring] = useState(Boolean(savedToken()))
  const [error, setError] = useState('')
  const [route, setRoute] = useState(location.hash)
  const [version, setVersion] = useState(0)
  const refresh = () => setVersion(n => n + 1)

  useEffect(() => {
    const expire = () => { setUser(null); setExpired(true) }
    const navigate = () => { setRoute(location.hash); window.scrollTo(0, 0) }
    window.addEventListener('session-expired', expire)
    window.addEventListener('hashchange', navigate)
    if (savedToken()) {
      api<User>('/auth/me').then(setUser)
        .catch(e => { if (savedToken()) setError(e.message) })
        .finally(() => setRestoring(false))
    }
    return () => {
      window.removeEventListener('session-expired', expire)
      window.removeEventListener('hashchange', navigate)
    }
  }, [])

  async function signOut() {
    try { await api('/auth/logout', 'POST') }
    catch { /* Local sign-out must still work offline. */ }
    forgetToken()
    location.hash = 'explore'
    setExpired(false)
    setUser(null)
  }

  if (restoring || error) return <LoadState error={error} retry={() => location.reload()} />
  if (!user) return <Auth onSignIn={setUser} expired={expired} />
  const page = route === '#bookings' ? 'bookings' : route === '#manage' && user.role === 'admin' ? 'manage' : 'explore'
  const Page = page === 'bookings' ? Bookings : page === 'manage' ? Manage : Explore
  return <>
    <Header user={user} page={page} onSignOut={signOut} />
    <main className="wrap pb-16"><Page version={version} refresh={refresh} /></main>
  </>
}
