import type { DatabaseSync } from 'node:sqlite'
import { Router } from 'express'
import { z } from 'zod'
import { requireAdmin } from './auth'
import { addSeats, insertEvent, removeEvent, search, updateEvent } from './catalog'
import { changes, count, eventInput, pathId, searchInput } from './validation'

export function eventRoutes(db: DatabaseSync, now: () => number) {
  const router = Router()

  router.get(['/', '/search'], (req, res) => {
    res.json(search(db, now(), searchInput.parse(req.query)))
  })

  router.post('/', requireAdmin, (req, res) => {
    res.status(201).json(insertEvent(db, eventInput.parse(req.body)))
  })

  router.put('/:id', requireAdmin, (req, res) => {
    res.json(updateEvent(db, pathId.parse(req.params.id), changes.parse(req.body)))
  })

  router.post('/:id/add-seats', requireAdmin, (req, res) => {
    const { seats } = z.object({ seats: count }).parse(req.body)
    res.json(addSeats(db, pathId.parse(req.params.id), seats))
  })

  router.delete('/:id', requireAdmin, (req, res) => {
    removeEvent(db, pathId.parse(req.params.id))
    res.status(204).end()
  })

  return router
}
