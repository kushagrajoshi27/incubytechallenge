import type { DatabaseSync, SQLOutputValue } from 'node:sqlite'
import { Router } from 'express'
import { z } from 'zod'
import type { Booking } from '../shared/types'
import { addSeats, eventDetails, findEvent, paise } from './catalog'
import { transaction } from './db'
import { HttpError } from './errors'
import { count, pathId, price } from './validation'

const reservation = z.object({ tickets: count, expectedPrice: price.optional() })

// Include retired events for historical receipts. Only the price is frozen at purchase.
const receipt = `
  SELECT e.*, b.id AS booking_id, b.tickets, b.unit_paise, b.total_paise, b.booked_at, b.status
  FROM bookings b JOIN events e ON e.id = b.event_id
`

function bookingDetails(row: Record<string, SQLOutputValue>): Booking {
  return {
    id: Number(row.booking_id),
    tickets: Number(row.tickets),
    unitPrice: Number(row.unit_paise) / 100,
    totalPrice: Number(row.total_paise) / 100,
    bookedAt: new Date(Number(row.booked_at)).toISOString(),
    status: row.status as Booking['status'],
    event: eventDetails(row),
  }
}

function book(db: DatabaseSync, userId: number, eventId: number, input: z.infer<typeof reservation>, now: () => number) {
  const { tickets, expectedPrice } = input
  return transaction(db, () => {
    const event = findEvent(db, eventId)
    const bookedAt = now()
    if (Date.parse(event.startsAt) <= bookedAt) throw new HttpError(409, 'This event has already started.')
    if (expectedPrice !== undefined && expectedPrice !== event.price) {
      throw new HttpError(409, 'The ticket price has changed. Close this window and check the new price.')
    }
    const result = db.prepare(`
      UPDATE events SET available = available - ?, version = version + 1
      WHERE id = ? AND available >= ?
    `).run(tickets, eventId, tickets)
    if (!result.changes) throw new HttpError(409, 'Not enough seats available.')

    const unit = paise(event.price)
    const record = db.prepare(`
      INSERT INTO bookings (user_id, event_id, tickets, unit_paise, total_paise, booked_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(userId, eventId, tickets, unit, unit * tickets, bookedAt)
    return bookingDetails(db.prepare(receipt + ' WHERE b.id = ?').get(record.lastInsertRowid)!)
  })
}

function cancel(db: DatabaseSync, userId: number, bookingId: number, now: () => number) {
  return transaction(db, () => {
    const row = db.prepare('SELECT * FROM bookings WHERE id = ?').get(bookingId)
    if (!row) throw new HttpError(404, 'Booking not found.')
    if (row.user_id !== userId) throw new HttpError(403, 'Only the person who booked can cancel.')
    if (row.status === 'cancelled') throw new HttpError(409, 'Booking already cancelled.')
    const event = findEvent(db, Number(row.event_id))
    if (Date.parse(event.startsAt) <= now()) throw new HttpError(409, 'This event has already started.')

    db.prepare("UPDATE bookings SET status = 'cancelled' WHERE id = ?").run(bookingId)
    addSeats(db, event.id, Number(row.tickets))
    return bookingDetails(db.prepare(receipt + ' WHERE b.id = ?').get(bookingId)!)
  })
}

export function bookingRoutes(db: DatabaseSync, now: () => number) {
  const router = Router()

  router.post('/events/:id/book', (req, res) => {
    const input = reservation.parse(req.body)
    res.status(201).json(book(db, res.locals.user.id, pathId.parse(req.params.id), input, now))
  })

  router.get('/bookings/me', (_req, res) => {
    const rows = db.prepare(receipt + ' WHERE b.user_id = ? ORDER BY b.booked_at DESC, b.id DESC')
      .all(res.locals.user.id)
    res.json(rows.map(bookingDetails))
  })

  router.post('/bookings/:id/cancel', (req, res) => {
    res.json(cancel(db, res.locals.user.id, pathId.parse(req.params.id), now))
  })
  return router
}
