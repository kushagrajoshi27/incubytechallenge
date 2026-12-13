import { credentials, start, type useFixture } from './fixture'

export const event = {
  code: 'FEST-30', name: 'Indie Nights', venue: 'The Park, Pune', category: 'Music',
  startsAt: new Date(start + 3_600_000).toISOString(), price: 10.05, seatsAvailable: 3,
}

export async function asAdmin(f: ReturnType<typeof useFixture>) {
  const headers = await f.register()
  f.db.prepare("UPDATE users SET role = 'admin' WHERE email = ?").run(credentials.email)
  return headers
}

export async function createEvent(f: ReturnType<typeof useFixture>, headers: { Authorization: string },
  overrides: Partial<typeof event> = {}) {
  const { body } = await f.api.post('/api/events').set(headers).send({ ...event, ...overrides }).expect(201)
  return body
}
