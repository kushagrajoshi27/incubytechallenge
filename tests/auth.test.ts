import { expect, it } from 'vitest'
import { credentials, useFixture } from './fixture'

const f = useFixture()

it('responds with JSON errors for bad input, large requests and missing routes', async () => {
  const login = '/api/auth/login'
  const bad = await f.api.post(login).type('json').send('{').expect(400)
  expect(bad.body.error).toMatch(/JSON/)
  await f.api.post(login).send({ password: 'x'.repeat(17_000) }).expect(413)
  const headers = await f.register()
  const missing = await f.api.get('/api/missing').set(headers).expect(404)
  expect(missing.body.error).toMatch(/not found/i)
})

it('requires a valid bearer token on private routes', async () => {
  await f.api.get('/api/auth/me').expect(401)
  await f.api.get('/api/auth/me').set('Authorization', 'Bearer fake').expect(401)
})

it('registers a member, never an admin, and keeps the session after restarting', async () => {
  const { body } = await f.api.post('/api/auth/register')
    .send({ ...credentials, email: ' MIRA@Example.COM ', role: 'admin' }).expect(201)
  expect(body.user).toEqual({ id: expect.any(Number), name: 'Mira Sen', email: credentials.email, role: 'user' })
  expect(body.token).toMatch(/^[a-f0-9]{64}$/)
  f.reopen()
  const { body: me } = await f.api.get('/api/auth/me').auth(body.token, { type: 'bearer' }).expect(200)
  expect(me).toEqual(body.user)
  const row = f.db.prepare('SELECT * FROM users').get()
  expect(JSON.stringify(row)).not.toContain(credentials.password)
  expect(JSON.stringify(f.db.prepare('SELECT * FROM sessions').get())).not.toContain(body.token)
})

it('normalizes email when checking uniqueness and logging in', async () => {
  await f.register()
  await f.api.post('/api/auth/register').send({ ...credentials, email: 'MIRA@EXAMPLE.COM' }).expect(409)
  const { body } = await f.api.post('/api/auth/login')
    .send({ email: ' MIRA@EXAMPLE.COM ', password: credentials.password }).expect(200)
  expect(body.user.email).toBe(credentials.email)
  expect(body.user.passwordHash).toBeUndefined()
  await f.api.get('/api/auth/me').auth(body.token, { type: 'bearer' }).expect(200)
})

it.each([{ email: 'bad' }, { name: '  ' }, { password: 'short' }, { password: 12345678 }])(
  'rejects invalid registration %o', async input => {
    await f.api.post('/api/auth/register').send({ ...credentials, ...input }).expect(400)
  })

it('returns the same error for an unknown account and a wrong password', async () => {
  await f.register()
  const a = await f.api.post('/api/auth/login').send({ ...credentials, password: 'bad password' }).expect(401)
  const b = await f.api.post('/api/auth/login').send({ ...credentials, email: 'other@example.com' }).expect(401)
  expect(a.body).toEqual(b.body)
  expect(a.body.error).toMatch(/email or password/i)
})

it('revokes the current session on logout and expires other sessions after a day', async () => {
  const headers = await f.register()
  const { body } = await f.api.post('/api/auth/login').send(credentials).expect(200)
  await f.api.post('/api/auth/logout').set(headers).expect(204)
  await f.api.get('/api/auth/me').set(headers).expect(401)
  await f.api.get('/api/auth/me').auth(body.token, { type: 'bearer' }).expect(200)
  f.advance(86_400_000)
  await f.api.get('/api/auth/me').auth(body.token, { type: 'bearer' }).expect(401)
})
