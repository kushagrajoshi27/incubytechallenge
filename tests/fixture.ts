import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import request from 'supertest'
import { afterEach, beforeEach } from 'vitest'
import { createApp } from '../server/app'
import { openDatabase } from '../server/db'

export const credentials = { name: 'Mira Sen', email: 'mira@example.com', password: 'ticket-night' }
export const start = Date.parse('2030-03-01T12:00:00Z')

export function useFixture() {
  let folder: string
  let db: ReturnType<typeof openDatabase>
  let api: ReturnType<typeof request>
  let now: number

  function connect() {
    db = openDatabase(join(folder, 'test.sqlite'))
    api = request(createApp(db, () => now))
  }

  beforeEach(() => {
    folder = mkdtempSync(join(tmpdir(), 'frontrow-'))
    now = start
    connect()
  })
  afterEach(() => {
    db.close()
    rmSync(folder, { recursive: true, force: true })
  })

  return {
    get api() { return api },
    get db() { return db },
    advance(ms: number) { now += ms },
    reopen() { db.close(); connect() },
    async register(email = credentials.email) {
      const { body } = await api.post('/api/auth/register').send({ ...credentials, email }).expect(201)
      return { Authorization: 'Bearer ' + body.token }
    },
  }
}
