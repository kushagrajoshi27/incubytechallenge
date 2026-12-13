import type { DatabaseSync, SQLOutputValue } from 'node:sqlite'
import { Router } from 'express'
import { z } from 'zod'
import type { EventDetails } from '../shared/types'
import { requireAdmin } from './auth'
import { transaction } from './db'
import { HttpError } from './errors'
import { changes, count, eventInput, pathId, searchInput } from './validation'

type Row = Record<string, SQLOutputValue>
const paise = (amount: number) => Math.round(amount * 100)

export function eventDetails(row: Row): EventDetails {
  return {
    id: Number(row.id), version: Number(row.version), code: String(row.code),
    name: String(row.name), category: String(row.category), venue: String(row.venue),
    startsAt: new Date(Number(row.starts_at)).toISOString(),
    price: Number(row.price_paise) / 100, seatsAvailable: Number(row.available),
    artwork: row.artwork as EventDetails['artwork'],
  }
}

export function findEvent(db: DatabaseSync, id: number) {
  const row = db.prepare('SELECT * FROM events WHERE id = ? AND deleted = 0').get(id)
  if (!row) throw new HttpError(404, 'Event not found.')
  return eventDetails(row)
}

function checkCode<T>(write: () => T) {
  try {
    return write()
  } catch (error) {
    if (error instanceof Error && error.message.includes('UNIQUE constraint failed: events.code')) {
      throw new HttpError(409, 'This event code is already in use.')
    }
    throw error
  }
}

function values(event: z.infer<typeof eventInput>) {
  return [event.code, event.name, event.venue, event.category, Date.parse(event.startsAt),
    paise(event.price), event.seatsAvailable, event.artwork ?? 'festival']
}

export function insertEvent(db: DatabaseSync, event: z.infer<typeof eventInput>) {
  return checkCode(() => eventDetails(db.prepare(`
    INSERT INTO events (code, name, venue, category, starts_at, price_paise, available, artwork)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?) RETURNING *
  `).get(...values(event))!))
}

function search(db: DatabaseSync, now: number, filters: z.infer<typeof searchInput>) {
  const { q, name, venue, category, from, to, minPrice, maxPrice } = filters
  return db.prepare(`
    SELECT * FROM events WHERE deleted = 0 AND starts_at > ?
      AND starts_at BETWEEN ? AND ? AND price_paise BETWEEN ? AND ?
      AND instr(lower(name), lower(?)) > 0 AND instr(lower(venue), lower(?)) > 0
      AND (? IS NULL OR category = ? COLLATE NOCASE)
      AND instr(lower(name || ' ' || venue || ' ' || category), lower(?)) > 0
    ORDER BY starts_at, id
  `).all(now, from ?? now, to ?? Number.MAX_SAFE_INTEGER, paise(minPrice ?? 0),
    paise(maxPrice ?? 1_000_000), name ?? '', venue ?? '', category ?? null, category ?? null, q ?? '')
    .map(eventDetails)
}

export function eventRoutes(db: DatabaseSync, now: () => number) {
  const router = Router()

  router.get(['/', '/search'], (req, res) => {
    res.json(search(db, now(), searchInput.parse(req.query)))
  })

  router.post('/', requireAdmin, (req, res) => {
    res.status(201).json(insertEvent(db, eventInput.parse(req.body)))
  })

  router.put('/:id', requireAdmin, (req, res) => {
    const id = pathId.parse(req.params.id)
    const input = changes.parse(req.body)
    const result = transaction(db, () => {
      const current = findEvent(db, id)
      if (input.version !== undefined && current.version !== input.version) {
        throw new HttpError(409, 'Event has changed. Refresh and try again.')
      }
      const event = { ...current, ...input }
      return checkCode(() => eventDetails(db.prepare(`
        UPDATE events SET code = ?, name = ?, venue = ?, category = ?, starts_at = ?,
          price_paise = ?, available = ?, artwork = ?, version = version + 1
        WHERE id = ? RETURNING *
      `).get(...values(event), id)!))
    })
    res.json(result)
  })

  router.post('/:id/add-seats', requireAdmin, (req, res) => {
    const id = pathId.parse(req.params.id)
    const { seats } = z.object({ seats: count }).parse(req.body)
    const row = db.prepare(`
      UPDATE events SET available = available + ?, version = version + 1
      WHERE id = ? AND deleted = 0 RETURNING *
    `).get(seats, id)
    if (!row) throw new HttpError(404, 'Event not found.')
    res.json(eventDetails(row))
  })

  router.delete('/:id', requireAdmin, (req, res) => {
    const id = pathId.parse(req.params.id)
    const result = db.prepare('UPDATE events SET deleted = 1 WHERE id = ? AND deleted = 0').run(id)
    if (!result.changes) throw new HttpError(404, 'Event not found.')
    res.status(204).end()
  })

  return router
}
