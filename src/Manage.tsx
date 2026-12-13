import { useState, type FormEvent } from 'react'
import { Armchair, Pencil, Plus, Trash2 } from 'lucide-react'
import { artworks, type EventDetails } from '../shared/types'
import { api, useAction, useList } from './api'
import { Art, day, Dialog, ErrorText, LoadState, money, time, type PageProps } from './ui'

type Action = { mode: 'new' } | { mode: 'edit' | 'seats' | 'delete', event: EventDetails }

function localTime(date: string) {
  const d = new Date(date)
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16)
}

function ManageDialog({ action, close, refresh }: { action: Action, close: () => void, refresh: () => void }) {
  const { run, error, pending } = useAction()
  const event = action.mode === 'new' ? undefined : action.event
  const mode = action.mode
  const title = { new: 'New event', edit: 'Edit event', seats: 'Add seats', delete: 'Delete event?' }[mode]
  const button = { new: 'Create event', edit: 'Save changes', seats: 'Add seats', delete: 'Delete event' }[mode]

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const data = Object.fromEntries(new FormData(e.currentTarget))
    const path = event ? '/events/' + event.id : '/events'
    run(async () => {
      if (mode === 'delete') await api(path, 'DELETE')
      else if (mode === 'seats') await api(path + '/add-seats', 'POST', { seats: Number(data.seats) })
      else {
        const payload = {
          ...data, price: Number(data.price), startsAt: new Date(String(data.startsAt)).toISOString(),
          ...(event ? { version: event.version } : { seatsAvailable: Number(data.seatsAvailable) }),
        }
        await api(path, event ? 'PUT' : 'POST', payload)
      }
      refresh()
      close()
    })
  }

  return <Dialog title={title} onClose={close} busy={pending}>
    <form onSubmit={submit} className="grid gap-5">
      {mode === 'delete' ? <p>Remove <strong>{event?.name}</strong> from the catalog? This cannot be undone.</p> :
        mode === 'seats' ? <>
          <p>{event?.name} · {event?.seatsAvailable} seats available</p>
          <label>Seats to add<input type="number" name="seats" required min="1" max="1000000" defaultValue="1" /></label>
        </> : <div className="form-grid">
          <label className="col-span-2">Event name<input name="name" required maxLength={120} defaultValue={event?.name} /></label>
          <label>Event code<input name="code" required maxLength={32} defaultValue={event?.code} /></label>
          <label>Category<input name="category" list="categories" required maxLength={40} defaultValue={event?.category} /></label>
          <datalist id="categories">{['Music', 'Sports', 'Comedy', 'Workshops', 'Theatre', 'Tech'].map(c => <option key={c}>{c}</option>)}</datalist>
          <label className="col-span-2">Venue<input name="venue" required maxLength={120} defaultValue={event?.venue} /></label>
          <label className="col-span-2">Date and time (local)<input name="startsAt" type="datetime-local" required
            defaultValue={event && localTime(event.startsAt)} min={localTime(new Date().toISOString())} /></label>
          <label>Ticket price (₹)<input name="price" required min="0" max="1000000" step=".01" type="number" defaultValue={event?.price} /></label>
          {event ? <div className="muted text-sm self-end pb-3">{event.seatsAvailable} seats available</div> :
            <label>Seats available<input name="seatsAvailable" required min="0" max="1000000" type="number" /></label>}
          <label className="col-span-2">Cover image<select name="artwork" defaultValue={event?.artwork || 'festival'}>
            {artworks.map(a => <option value={a} key={a}>{a[0]!.toUpperCase() + a.slice(1)}</option>)}
          </select></label>
        </div>}
      <ErrorText error={error} />
      <div className="actions">
        <button type="button" className="secondary" disabled={pending} onClick={close}>Cancel</button>
        <button className={mode === 'delete' ? 'danger' : 'primary'} disabled={pending}>{pending ? 'Saving…' : button}</button>
      </div>
    </form>
  </Dialog>
}

export function Manage({ version, refresh }: PageProps) {
  const [action, setAction] = useState<Action>()
  const { items, error, loading } = useList<EventDetails>('/events', version)
  return <>
    <div className="page-heading">
      <h1>Manage events</h1>
      <button className="primary" onClick={() => setAction({ mode: 'new' })}><Plus size={18} />New event</button>
    </div>
    {error || (loading && !items.length) ? <LoadState error={error} retry={refresh} /> :
      !items.length ? <div className="empty"><h3>No upcoming events</h3></div> :
      <div className="manage-list">{items.map(event => <article key={event.id}>
        <div className="manage-art"><Art name={event.artwork} /></div>
        <div className="grow min-w-0">
          <small>{event.code} · {event.category}</small>
          <h3>{event.name}</h3>
          <p className="muted text-sm">{day(event.startsAt)} · {time(event.startsAt)} · {event.venue}</p>
        </div>
        <div className="inventory">
          <strong>{money(event.price)}</strong>
          <p className="muted text-sm">{event.seatsAvailable} seats</p>
        </div>
        <div className="actions">
          <button className="secondary compact" onClick={() => setAction({ mode: 'seats', event })}><Armchair />Add seats</button>
          <button className="secondary compact" onClick={() => setAction({ mode: 'edit', event })}><Pencil />Edit</button>
          <button className="icon-btn delete" aria-label="Delete" onClick={() => setAction({ mode: 'delete', event })}><Trash2 /></button>
        </div>
      </article>)}</div>}
    {action && <ManageDialog action={action} refresh={refresh} close={() => setAction(undefined)} />}
  </>
}
