import express from 'express'
import type { DatabaseSync } from 'node:sqlite'

export function createApp(db: DatabaseSync, now = Date.now) {
  const app = express()
  app.disable('x-powered-by')
  app.use(express.json({ limit: '16kb' }))
  return app
}
