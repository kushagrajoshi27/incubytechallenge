import { useEffect, useRef, type ReactNode } from 'react'
import { CalendarDays, MapPin, X } from 'lucide-react'
import { artworks, type Artwork, type EventDetails } from '../shared/types'

export const money = (amount: number) => amount === 0 ? 'Free' : '₹' + amount.toLocaleString('en-IN', {
  minimumFractionDigits: Number.isInteger(amount) ? 0 : 2, maximumFractionDigits: 2,
})
export const day = (s: string) => new Date(s).toLocaleDateString('en-IN', {
  weekday: 'short', day: 'numeric', month: 'short', year: 'numeric',
})
export const time = (s: string) => new Date(s).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })

export function Logo() {
  return <span className="brand"><img src="/ticket.svg" alt="" width="40" height="40" />Frontrow</span>
}

export function Art({ name }: { name: Artwork }) {
  if (name === 'festival') return <img className="art" src="/festival.jpg" alt="" />
  // The eight photos share one image. SVG keeps each crop proportional on any screen.
  const index = artworks.indexOf(name) - 1
  const x = index % 2 * 627 + 4
  const y = Math.floor(index / 2) * 313.5 + 4
  return <svg className="art" aria-hidden="true" viewBox={[x, y, 619, 305].join(' ')}
    preserveAspectRatio="xMidYMid slice">
    <image href="/events.jpg" width="1254" height="1254" />
  </svg>
}

export function Details({ event }: { event: EventDetails }) {
  return <div className="event-meta">
    <span><CalendarDays size={16} />{day(event.startsAt)} · {time(event.startsAt)}</span>
    <span><MapPin size={16} />{event.venue}</span>
  </div>
}

export function Dialog({ title, onClose, busy, children }: {
  title: string, onClose: () => void, busy?: boolean, children: ReactNode,
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return <dialog ref={ref} aria-labelledby="dialog-title" onCancel={e => {
    e.preventDefault()
    if (!busy) onClose()
  }} onClick={e => { if (e.target === ref.current && !busy) onClose() }}>
    <div className="dialog-body">
      <div className="flex items-center justify-between gap-3 mb-5">
        <h2 id="dialog-title">{title}</h2>
        <button type="button" aria-label="Close" className="icon-btn" disabled={busy} onClick={onClose}><X size={20} /></button>
      </div>
      {children}
    </div>
  </dialog>
}

export function ErrorText({ error }: { error: string }) {
  return error ? <p className="error" role="alert">{error}</p> : null
}

export function LoadState({ error, retry }: { error: string, retry: () => void }) {
  return <div className="empty" role="status">
    {error ? <><ErrorText error={error} /><button className="secondary" onClick={retry}>Try again</button></>
      : <span className="loader" aria-label="Loading" />}
  </div>
}

export interface PageProps {
  version: number
  refresh: () => void
}
