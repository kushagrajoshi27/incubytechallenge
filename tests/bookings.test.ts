import { expect, it } from 'vitest'
import { start, useFixture } from './fixture'
import { asAdmin, createEvent, event } from './catalog'

const f = useFixture()
const mine = '/api/bookings/me'
async function setup() {
  const admin = await asAdmin(f)
  const member = await f.register('member@example.com')
  const created = await createEvent(f, admin)
  const url = '/api/events/' + created.id
  const book = (tickets: unknown) => f.api.post(url + '/book').set(member).send({ tickets })
  const cancel = (id: number) => f.api.post('/api/bookings/' + id + '/cancel').set(member)
  async function seats() {
    return (await f.api.get('/api/events').set(member).expect(200)).body[0].seatsAvailable
  }
  return { admin, member, created, url, book, cancel, seats }
}

it('keeps bookings private and ignores attempts to select another user', async () => {
  const { member, admin, url } = await setup()
  await f.api.get(mine).expect(401)
  await f.api.post(url + '/book').send({ tickets: 1 }).expect(401)
  await f.api.post('/api/bookings/1/cancel').expect(401)
  await f.api.post(url + '/book').set(member).send({ tickets: 1, userId: 1 }).expect(201)
  await f.api.get(mine).set(admin).expect(200, [])
  const { body } = await f.api.get(mine).set(member).expect(200)
  expect(body).toHaveLength(1)
})

it('persists confirmed tickets and freezes the price even when the event changes', async () => {
  const { book, url, admin, member, created, seats } = await setup()
  const { body } = await book(3).expect(201)
  expect(body).toMatchObject({ id: expect.any(Number), status: 'confirmed', tickets: 3,
    unitPrice: 10.05, totalPrice: 30.15, bookedAt: new Date(start).toISOString(),
    event: { id: created.id, name: event.name, seatsAvailable: 0 } })
  expect(await seats()).toBe(0)
  await f.api.put(url).set(admin).send({ price: 15 }).expect(200)
  f.reopen()
  const list = await f.api.get(mine).set(member).expect(200)
  expect(list.body[0]).toMatchObject({ totalPrice: 30.15, unitPrice: 10.05, event: { price: 15 } })
  await f.api.get(mine).set(admin).expect(200, [])
})

it('rejects non-integers, zero, negative and excess tickets without side effects', async () => {
  const { member, book, seats } = await setup()
  for (const tickets of [null, undefined, 0, -1, 1.5, '2', true, [], 1e30]) {
    const result = await book(tickets).expect(400)
    expect(result.body.error).toMatch(/ticket/i)
  }
  const result = await book(4).expect(409)
  expect(result.body.error).toMatch(/seat/i)
  expect(await seats()).toEqual(3)
  await f.api.get(mine).set(member).expect(200, [])
})

it('cannot oversell the last seats when requests compete', async () => {
  const { member, book, seats } = await setup()
  const responses = await Promise.all([book(2), book(2), book(2)])
  expect(responses.map(r => r.status).sort()).toEqual([201, 409, 409])
  expect(await seats()).toBe(1)
  const { body } = await f.api.get(mine).set(member).expect(200)
  expect(body).toHaveLength(1)
})

it('rejects a stale price quote without reserving seats and accepts a fresh one', async () => {
  const { url, admin, member, seats } = await setup()
  await f.api.put(url).set(admin).send({ price: 15.25 }).expect(200)
  const reserve = (expectedPrice: number) => f.api.post(url + '/book').set(member)
    .send({ tickets: 1, expectedPrice })
  const error = await reserve(event.price).expect(409)
  expect(error.body.error).toMatch(/price.*changed/i)
  expect(await seats()).toBe(3)
  const { body } = await reserve(15.25).expect(201)
  expect(body.totalPrice).toBe(15.25)
})

it('allows only the owner to cancel, restores seats exactly once and retains history', async () => {
  const { book, admin, url, member, cancel, seats } = await setup()
  const { body } = await book(2).expect(201)
  expect(await seats()).toBe(1)
  await f.api.delete(url).set(admin).expect(409)
  await f.api.post('/api/bookings/' + body.id + '/cancel').set(admin).expect(403)
  expect(await seats()).toBe(1)
  const responses = await Promise.all([cancel(body.id), cancel(body.id)])
  expect(responses.map(r => r.status).sort()).toEqual([200, 409])
  expect(responses.find(r => r.status === 200)?.body.status).toBe('cancelled')
  expect(await seats()).toBe(3)
  await f.api.delete(url).set(admin).expect(204)
  await book(1).expect(404)
  const list = await f.api.get(mine).set(member).expect(200)
  expect(list.body[0]).toMatchObject({ status: 'cancelled', event: { name: event.name } })
})

it('closes both booking and cancellation at the exact event start', async () => {
  const { book, cancel, member } = await setup()
  const { body } = await book(1).expect(201)
  f.advance(3_600_000)
  await book(1).expect(409)
  await cancel(body.id).expect(409)
  f.advance(1)
  await book(1).expect(409)
  await cancel(body.id).expect(409)
  const list = await f.api.get(mine).set(member).expect(200)
  expect(list.body[0]).toMatchObject({ status: 'confirmed', event: { seatsAvailable: 2 } })
})

it('rejects missing events and bookings, including malformed ids', async () => {
  const { cancel, member } = await setup()
  await f.api.post('/api/events/99/book').set(member).send({ tickets: 1 }).expect(404)
  await cancel(99).expect(404)
  await cancel(-2).expect(400)
})

it('rolls back the seat decrement if the booking insert fails', async () => {
  const { book, seats } = await setup()
  f.db.exec("CREATE TRIGGER fail_booking BEFORE INSERT ON bookings BEGIN SELECT RAISE(ABORT,'failure'); END")
  const { body } = await book(1).expect(500)
  expect(body.error).not.toContain('failure')
  expect(await seats()).toBe(3)
})
