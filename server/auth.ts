import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
import type { DatabaseSync } from 'node:sqlite'
import { Router, type RequestHandler } from 'express'
import { z } from 'zod'
import type { Session, User } from '../shared/types'
import { HttpError } from './errors'

function deriveKey(password: string, salt: string) {
  return new Promise<Buffer>((resolve, reject) => {
    scrypt(password, salt, 64, { N: 32768, maxmem: 64 * 1024 * 1024 }, (error, key) => {
      if (error) reject(error)
      else resolve(key)
    })
  })
}
const digest = (token: string) => createHash('sha256').update(token).digest('hex')
const login = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email().max(254)),
  password: z.string().min(1).max(128),
})
const register = login.extend({
  name: z.string().trim().min(1).max(80),
  password: z.string().min(8).max(128),
})

export const requireAdmin: RequestHandler = (_req, res, next) => {
  if (res.locals.user.role !== 'admin') throw new HttpError(403, 'Admin access required.')
  next()
}

export function authRoutes(db: DatabaseSync, now: () => number) {
  const router = Router()

  function issue(user: User): Session {
    const token = randomBytes(32).toString('hex')
    const issued = now()
    db.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(issued)
    db.prepare('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)')
      .run(digest(token), user.id, issued + 86_400_000)
    return { token, user }
  }

  router.post('/auth/register', async (req, res) => {
    const { name, email, password } = register.parse(req.body)
    const salt = randomBytes(16).toString('hex')
    const key = await deriveKey(password, salt)
    const user = db.prepare(`
      INSERT INTO users (name, email, salt, password_hash) VALUES (?, ?, ?, ?)
      ON CONFLICT(email) DO NOTHING RETURNING id, name, email, role
    `).get(name, email, salt, key.toString('hex')) as unknown as User | undefined
    if (!user) throw new HttpError(409, 'This email is already registered.')
    res.status(201).json(issue(user))
  })

  router.post('/auth/login', async (req, res) => {
    const { email, password } = login.parse(req.body)
    const row = db.prepare('SELECT * FROM users WHERE email = ?').get(email)
    // Do the same slow password derivation for unknown addresses.
    const key = await deriveKey(password, String(row?.salt ?? '0'.repeat(32)))
    if (!row || !timingSafeEqual(key, Buffer.from(String(row.password_hash), 'hex'))) {
      throw new HttpError(401, 'Incorrect email or password.')
    }
    const { id, name, role } = row
    res.json(issue({ id, name, email, role } as User))
  })

  router.use((req, res, next) => {
    const token = /^Bearer ([a-f0-9]{64})$/i.exec(req.get('authorization') ?? '')?.[1]
    const hash = token && digest(token)
    const user = hash && db.prepare(`
      SELECT u.id, u.name, u.email, u.role FROM sessions s
      JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.expires_at > ?
    `).get(hash, now())
    if (!user) throw new HttpError(401, 'Please sign in to continue.')
    res.locals.user = user
    res.locals.tokenHash = hash
    next()
  })

  router.get('/auth/me', (_req, res) => { res.json(res.locals.user) })
  router.post('/auth/logout', (_req, res) => {
    db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(res.locals.tokenHash)
    res.status(204).end()
  })
  return router
}
