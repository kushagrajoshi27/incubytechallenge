import { expect, it } from 'vitest'
import { start, useFixture } from './fixture'
import { asAdmin, createEvent, event } from './catalog'

const f = useFixture()
const events = '/api/events'

it('requires authentication for the catalog and admin access for mutations', async () => {
  const user = await f.register()
  await f.api.get(events).expect(401)
  await f.api.get(events + '/search').expect(401)
  await f.api.get(events).set(user).expect(200, [])
  await f.api.post(events).set(user).send(event).expect(403)
  await f.api.put(events + '/1').set(user).send(event).expect(403)
  await f.api.delete(events + '/1').set(user).expect(403)
  await f.api.post(events + '/1/add-seats').set(user).send({ seats: 1 }).expect(403)
})

it('lets an admin create, reschedule, restock and remove an event', async () => {
  const admin = await asAdmin(f)
  const created = await createEvent(f, admin, { seatsAvailable: 0 })
  expect(created).toMatchObject({ ...event, seatsAvailable: 0, id: expect.any(Number) })
  const url = events + '/' + created.id
  const update = { name: 'New title', startsAt: '2030-04-01T18:00:00+05:30', price: 0 }
  const changed = await f.api.put(url).set(admin).send(update).expect(200)
  expect(changed.body).toMatchObject({ ...update, startsAt: '2030-04-01T12:30:00.000Z', code: event.code })
  const result = await f.api.post(url + '/add-seats').set(admin).send({ seats: 50 }).expect(200)
  expect(result.body.seatsAvailable).toBe(50)
  await f.api.delete(url).set(admin).expect(204)
  await f.api.get(events).set(admin).expect(200, [])
  await f.api.delete(url).set(admin).expect(404)
  await f.api.put(url).set(admin).send(update).expect(404)
  await f.api.post(url + '/add-seats').set(admin).send({ seats: 2 }).expect(404)
})

it('protects inventory against stale admin forms and invalid seat increments', async () => {
  const admin = await asAdmin(f)
  const created = await createEvent(f, admin)
  const url = events + '/' + created.id
  for (const seats of [0, -1, 1.5, '3', null]) {
    await f.api.post(url + '/add-seats').set(admin).send({ seats }).expect(400)
  }
  await f.api.post(url + '/add-seats').set(admin).send({ seats: 1 }).expect(200)
  await f.api.put(url).set(admin).send({ ...event, version: created.version }).expect(409)
  const result = await f.api.get(events).set(admin).expect(200)
  expect(result.body[0].seatsAvailable).toBe(4)
})

it('rejects duplicate codes on insert and update without overwriting either event', async () => {
  const admin = await asAdmin(f)
  await createEvent(f, admin)
  const other = await createEvent(f, admin, { code: 'NEXT' })
  const duplicate = { ...event, code: ' fest-30 ' }
  const insert = await f.api.post(events).set(admin).send(duplicate).expect(409)
  const update = await f.api.put(events + '/' + other.id).set(admin).send(duplicate).expect(409)
  expect(insert.body.error).toMatch(/code.*already/i)
  expect(update.body).toEqual(insert.body)
  const list = await f.api.get(events).set(admin).expect(200)
  expect(list.body.map((e: typeof event) => e.code)).toEqual(['FEST-30', 'NEXT'])
})

it('validates event details, monetary precision, IDs and real calendar dates', async () => {
  const admin = await asAdmin(f)
  for (const invalid of [
    { code: ' ' }, { name: '' }, { venue: ' ' }, { category: '' }, { price: -1 }, { price: 0.012 },
    { price: '10' }, { seatsAvailable: -1 }, { seatsAvailable: 0.5 }, { startsAt: '2030-02-30T16:30:00Z' },
    { startsAt: '2030-01-01' }, { artwork: 'unrecognized' },
  ]) {
    await f.api.post(events).set(admin).send({ ...event, ...invalid }).expect(400)
  }
  await f.api.delete(events + '/1x').set(admin).expect(400)
  await f.api.put(events + '/1').set(admin).send({}).expect(400)
  await f.api.get(events).set(admin).expect(200, [])
})

it('lists only upcoming events in chronological order and combines case-insensitive filters', async () => {
  const admin = await asAdmin(f)
  const second = await createEvent(f, admin, { code: 'B', startsAt: '2030-03-03T18:30:00Z',
    name: 'Code Club', venue: 'Hub, Mumbai', category: 'Conference', price: 100 })
  await createEvent(f, admin, { code: 'NOW', startsAt: new Date(start).toISOString() })
  const first = await createEvent(f, admin)
  await f.api.get(events).set(admin).expect(200, [first, second])
  const search = (query: object) => f.api.get(events + '/search').set(admin).query(query)
  await search({ name: 'NIGH', venue: 'pune', category: 'music', minPrice: 10.05, maxPrice: 10.05,
    from: '2030-03-01', to: '2030-03-01' }).expect(200, [first])
  await search({ q: 'mumbai' }).expect(200, [second])
  await search({ from: '2030-03-03T18:30:00Z' }).expect(200, [second])
  await search({ to: '2030-03-03T18:29:59Z' }).expect(200, [first])
  await search({ maxPrice: 10 }).expect(200, [])
  await search({ name: '%_' }).expect(200, [])
  await search({ category: 'Theatre' }).expect(200, [])
  await search({ venue: 'Pune', minPrice: 11 }).expect(200, [])
  for (const query of [{ minPrice: 'bad' }, { minPrice: 1, maxPrice: 0 }, { from: 'yesterday' },
    { from: '2030-04-01', to: '2030-03-01' }]) {
    await search(query).expect(400)
  }
})
