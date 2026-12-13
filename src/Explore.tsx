import { useEffect, useState, type FormEvent } from 'react'
import {
  ArrowUpRight, CalendarDays, ChevronLeft, ChevronRight, Drama, LayoutGrid, MapPin,
  MicVocal, Monitor, Music2, Palette, Search, SlidersHorizontal, Sparkles, Ticket, Trophy, X,
} from 'lucide-react'
import type { EventDetails } from '../shared/types'
import { useClock, useList } from './api'
import { TicketPicker } from './Bookings'
import { Art, day, Dialog, LoadState, money, time, type PageProps } from './ui'

const categories = [
  ['All events', LayoutGrid], ['Music', Music2], ['Sports', Trophy], ['Comedy', MicVocal],
  ['Workshops', Palette], ['Theatre', Drama], ['Tech', Monitor],
] as const

type SelectEvent = (event: EventDetails) => void

function Spotlight({ events, select }: { events: EventDetails[], select: SelectEvent }) {
  const [slide, setSlide] = useState(0)
  const index = slide % events.length
  const event = events[index]
  if (!event) return null
  return <section aria-label="Featured events" className="hero">
    <Art name={event.artwork} />
    <div className="hero-copy" aria-live="polite">
      <div className="eyebrow"><Sparkles size={15} fill="currentColor" />Featured event</div>
      <h1>{event.name}</h1>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 hero-meta">
        <span><CalendarDays />{day(event.startsAt)} · {time(event.startsAt)}</span>
        <span><MapPin />{event.venue}</span>
      </div>
      <div className="flex items-center gap-5 mt-7">
        <button className="bright" onClick={() => select(event)}><Ticket size={19} />Book tickets</button>
        <b>{money(event.price)} <small>/ ticket</small></b>
      </div>
    </div>
    {events.length > 1 && <>
      <div className="dots" aria-hidden="true">{events.map((e, i) => <i key={e.id} className={i === index ? 'active' : ''} />)}</div>
      <div className="slide-actions">
        <button aria-label="Previous featured event" onClick={() => setSlide((index + events.length - 1) % events.length)}><ChevronLeft /></button>
        <button aria-label="Next featured event" onClick={() => setSlide((index + 1) % events.length)}><ChevronRight /></button>
      </div>
    </>}
  </section>
}

function EventCard({ event, select, now }: { event: EventDetails, select: SelectEvent, now: number }) {
  const { startsAt, seatsAvailable: seats } = event
  const starts = new Date(startsAt)
  const unavailable = starts.getTime() <= now ? 'Started' : seats === 0 ? 'Sold out' : ''
  return <article className="event-card">
    <div className="cover">
      <Art name={event.artwork} />
      <div className="date-box" aria-label={day(startsAt)}>
        <span>{starts.toLocaleDateString('en-GB', { month: 'short' })}</span>{starts.getDate()}
      </div>
      {!unavailable && seats <= 10 && <span className="scarce">Only {seats} left</span>}
    </div>
    <div className="card-info">
      <div className="flex items-center justify-between gap-3">
        <span className="category-name">{event.category}</span>
        <span className="text-xs muted font-medium">{starts.toLocaleDateString('en-US', { weekday: 'long' })} · {time(startsAt)}</span>
      </div>
      <h3>{event.name}</h3>
      <p className="flex items-center gap-1.5 muted text-sm"><MapPin size={15} />{event.venue}</p>
      <div className="price-row">
        <div><strong>{money(event.price)}</strong>{event.price > 0 && <small> / ticket</small>}</div>
        <button disabled={!!unavailable} onClick={() => select(event)} className="primary compact">
          {unavailable || <>Book <ArrowUpRight size={16} /></>}
        </button>
      </div>
    </div>
  </article>
}

type Filters = { venue?: string, category?: string, from?: string, to?: string, minPrice?: string, maxPrice?: string }

function FilterDialog({ filters, close, apply }: {
  filters: Filters, close: () => void, apply: (next: Filters) => void,
}) {
  const [error, setError] = useState('')
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const data = Object.fromEntries(new FormData(e.currentTarget)) as Filters
    if (data.from && data.to && data.from > data.to) return setError('The start date must be on or before the end date.')
    if (data.maxPrice && Number(data.minPrice) > Number(data.maxPrice)) return setError('Check the price range.')
    apply(data)
  }
  return <Dialog title="Filter events" onClose={close}>
    <form className="form-grid" onSubmit={submit}>
      <label>Venue<input name="venue" placeholder="Any venue or city" defaultValue={filters.venue} /></label>
      <label>Category<input name="category" placeholder="Any category" defaultValue={filters.category} /></label>
      <label>From<input type="date" name="from" defaultValue={filters.from} /></label>
      <label>To<input type="date" name="to" defaultValue={filters.to} /></label>
      <label>Minimum price (₹)<input type="number" min="0" step=".01" placeholder="0" name="minPrice" defaultValue={filters.minPrice} /></label>
      <label>Maximum price (₹)<input type="number" min="0" step=".01" placeholder="Any" name="maxPrice" defaultValue={filters.maxPrice} /></label>
      {error && <p role="alert" className="error col-span-2">{error}</p>}
      <button className="secondary" type="button" onClick={() => apply({})}>Reset</button>
      <button className="primary">Apply filters</button>
    </form>
  </Dialog>
}

function queryPath(filters: Filters, q: string) {
  const params = new URLSearchParams()
  for (const [key, raw] of Object.entries({ ...filters, q })) {
    const value = raw?.trim()
    if (!value) continue
    if (key === 'from' || key === 'to') {
      const local = new Date(value + (key === 'from' ? 'T00:00:00' : 'T23:59:59.999'))
      params.set(key, local.toISOString())
    } else params.set(key, value)
  }
  return params.size ? '/events/search?' + params : '/events'
}

export function Explore({ version, refresh }: PageProps) {
  const [query, setQuery] = useState('')
  const [search, setSearch] = useState('')
  const [filters, setFilters] = useState<Filters>({})
  const [filtering, setFiltering] = useState(false)
  const [selected, setSelected] = useState<EventDetails | null>(null)
  const now = useClock()
  useEffect(() => {
    const timer = setTimeout(() => setSearch(query), 180)
    return () => clearTimeout(timer)
  }, [query])
  const path = queryPath(filters, search)
  const filtered = path !== '/events'
  const { items, loading, error } = useList<EventDetails>(path, version)
  const feature = items.filter(e => e.seatsAvailable && Date.parse(e.startsAt) > now)
    .sort((a, b) => Number(b.artwork === 'festival') - Number(a.artwork === 'festival')).slice(0, 4)
  function clear() { setQuery(''); setSearch(''); setFilters({}) }

  return <div className="explore">
    {!filtered && !error && <Spotlight events={feature} select={setSelected} />}
    <div className="section-head">
      <h2>{filtered ? 'Search results' : 'Upcoming events'}</h2>
      <div className="search-tools">
        <div className="control"><Search />
          <input type="search" value={query} onChange={e => setQuery(e.target.value)}
            aria-label="Search events" placeholder="Search events, venues…" />
        </div>
        <button className="secondary" onClick={() => setFiltering(true)}><SlidersHorizontal size={17} />Filters</button>
      </div>
    </div>
    <div className="chips">
      {categories.map(([name, Icon]) => {
        const category = name === 'All events' ? '' : name
        return <button key={name} className="chip" aria-pressed={(filters.category || '') === category}
          onClick={() => setFilters({ ...filters, category })}><Icon size={16} />{name}</button>
      })}
      {filtered && items.length > 0 && <button className="text-btn ml-auto shrink-0" onClick={clear}><X size={15} />Clear filters</button>}
    </div>
    {error || (loading && !items.length) ? <LoadState error={error} retry={refresh} /> :
      !items.length ? <section className="empty"><Search /><h3>{filtered ? 'No events found' : 'No upcoming events'}</h3>
        {filtered ? <button className="secondary" onClick={clear}>Clear filters</button> : <p>Check back for new dates.</p>}
      </section> :
        <section className="cards" aria-busy={loading}>{items.map(event =>
          <EventCard key={event.id} event={event} now={now} select={setSelected} />)}</section>}
    {filtering && <FilterDialog filters={filters} close={() => setFiltering(false)}
      apply={next => { setFilters(next); setFiltering(false) }} />}
    {selected && <TicketPicker event={selected} now={now} close={() => { setSelected(null); refresh() }} />}
  </div>
}
