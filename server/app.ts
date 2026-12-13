import express from 'express'
import type { DatabaseSync } from 'node:sqlite'
import { authRoutes } from './auth'
import { handleError } from './errors'
import { eventRoutes } from './events'
import { bookingRoutes } from './bookings'

export function createApp(db: DatabaseSync, now = Date.now) {
  const app = express()
  app.disable('x-powered-by')
  app.use(express.json({ limit: '16kb' }))
  app.use('/api', (_req, res, next) => {
    res.set('Cache-Control', 'no-store')
    next()
  })
  app.use('/api', authRoutes(db, now))
  app.use('/api/events', eventRoutes(db, now))
  app.use('/api', bookingRoutes(db, now))
  app.use('/api', (_req, res) => { res.status(404).json({ error: 'Route not found.' }) })
  app.use(handleError)
  return app
}
