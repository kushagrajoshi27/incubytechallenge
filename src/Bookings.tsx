import { useState } from 'react'
import { Check, Minus, Plus, Ticket } from 'lucide-react'
import type { Booking, EventDetails } from '../shared/types'
import { api, useAction, useClock, useList } from './api'
import { Art, day, Details, Dialog, ErrorText, LoadState, money, time, type PageProps } from './ui'

const quantity = (n: number) => n === 1 ? '1 ticket' : n + ' tickets'

export function TicketPicker({ event, now, close }: { event: EventDetails, now: number, close: () => void }) {
  const [tickets, setTickets] = useState('1')
  const [receipt, setReceipt] = useState<Booking>()
  const { pending, error, run } = useAction()
  const amount = Number(tickets)
  const max = Math.min(event.seatsAvailable, 1_000_000)
  const valid = Number.isInteger(amount) && amount > 0 && amount <= max
  const started = Date.parse(event.startsAt) <= now
  const total = Math.round(event.price * 100) * amount / 100

  if (receipt) return <Dialog title="Booking confirmed" onClose={close}>
    <div className="text-center">
      <span className="success-icon"><Check /></span>
      <h3>{receipt.event.name}</h3>
      <p className="muted my-3">{quantity(receipt.tickets)} · {money(receipt.totalPrice)} · Booking #{receipt.id}</p>
      <button className="primary w-full mt-4" onClick={() => { location.hash = 'bookings'; close() }}>View my bookings</button>
    </div>
  </Dialog>

  return <Dialog title="Book tickets" onClose={close} busy={pending}>
    <div className="preview"><Art name={event.artwork} /></div>
    <h3 className="mt-4 mb-2">{event.name}</h3>
    <Details event={event} />
    <form onSubmit={e => {
      e.preventDefault()
      if (!valid || started) return
      run(async () => setReceipt(await api<Booking>('/events/' + event.id + '/book', 'POST', {
        tickets: amount, expectedPrice: event.price,
      })))
    }}>
      <div className="ticket-step">
        <div><strong>Tickets</strong><p className="muted text-sm">{event.seatsAvailable} available</p></div>
        <div className="flex items-center">
          <button className="icon-btn" type="button" aria-label="Remove one ticket" disabled={amount <= 1 || pending}
            onClick={() => setTickets(String(Math.min(max, amount - 1)))}><Minus /></button>
          <input type="number" aria-label="Ticket count" min="1" max={max} required value={tickets}
            onChange={e => setTickets(e.target.value)} disabled={pending} />
          <button className="icon-btn" type="button" aria-label="Add one ticket" disabled={amount >= max || pending}
            onClick={() => setTickets(String(Math.max(1, amount + 1)))}><Plus /></button>
        </div>
      </div>
      <div className="flex items-center justify-between mb-5">
        <p className="muted">Total · {money(event.price)} each</p>
        <strong className="text-xl" aria-live="polite">{valid ? money(total) : '—'}</strong>
      </div>
      <ErrorText error={error || (started ? 'This event has started.' : !valid ? 'Choose 1 to ' + max + ' tickets.' : '')} />
      <button disabled={pending || started || !valid} className="primary w-full mt-3">{pending ? 'Booking…' : 'Confirm booking'}</button>
    </form>
  </Dialog>
}

function Cancellation({ booking, close, refresh }: { booking: Booking, close: () => void, refresh: () => void }) {
  const { run, pending, error } = useAction()
  return <Dialog title="Cancel this booking?" onClose={close} busy={pending}>
    <p className="muted">This will release {quantity(booking.tickets)} for <strong>{booking.event.name}</strong>.
      You’ll need to book again if you change your mind.</p>
    <ErrorText error={error} />
    <div className="actions mt-6">
      <button className="secondary" onClick={close} disabled={pending}>Keep tickets</button>
      <button className="danger" disabled={pending} onClick={() => run(async () => {
        await api('/bookings/' + booking.id + '/cancel', 'POST')
        refresh()
        close()
      })}>Yes, cancel booking</button>
    </div>
  </Dialog>
}

export function Bookings({ version, refresh }: PageProps) {
  const { items, error, loading } = useList<Booking>('/bookings/me', version)
  const [cancel, setCancel] = useState<Booking>()
  const now = useClock()
  return <div className="narrow">
    <div className="page-heading"><h1>My bookings</h1></div>
    {error || (loading && !items.length) ? <LoadState error={error} retry={refresh} /> :
      !items.length ? <div className="empty"><Ticket size={36} /><h3>No bookings yet</h3>
        <a className="primary" href="#explore">Explore events</a>
      </div> : <div className="grid gap-5">{items.map(b => {
        const past = Date.parse(b.event.startsAt) <= now
        const cancelled = b.status === 'cancelled'
        return <article key={b.id} className="receipt">
          <div className="receipt-art"><Art name={b.event.artwork} /></div>
          <section>
            <div className="flex items-center gap-3">
              <span className={'status ' + (cancelled || past ? 'quiet' : '')}>
                {cancelled ? 'Cancelled' : past ? 'Past event' : 'Confirmed'}</span>
              <small>Booking #{b.id}</small>
            </div>
            <h3 className="my-3">{b.event.name}</h3>
            <Details event={b.event} />
            <p className="muted text-xs mt-4">Booked {day(b.bookedAt)} at {time(b.bookedAt)}</p>
          </section>
          <div className="stub">
            <strong className="text-2xl">{money(b.totalPrice)}</strong>
            <span className="muted">{quantity(b.tickets)}</span>
            {!cancelled && !past && <button className="secondary compact" onClick={() => setCancel(b)}>Cancel booking</button>}
          </div>
        </article>
      })}</div>}
    {cancel && <Cancellation booking={cancel} close={() => setCancel(undefined)} refresh={refresh} />}
  </div>
}
