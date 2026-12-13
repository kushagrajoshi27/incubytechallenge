import { z } from 'zod'
import { artworks } from '../shared/types'

const text = z.string().trim().min(1).max(120)
const timestamp = z.iso.datetime({ offset: true }).refine(s => Number.isFinite(Date.parse(s)))
export const price = z.number().min(0).max(1_000_000)
  .refine(n => Number(n.toFixed(2)) === n, 'Use at most two decimal places.')
export const count = z.int().positive().max(1_000_000)
export const pathId = z.string().regex(/^[1-9]\d*$/, 'Invalid ID.').transform(Number).pipe(z.int())

export const eventInput = z.object({
  code: text.max(32).toUpperCase(),
  name: text,
  venue: text,
  category: text.max(40),
  startsAt: timestamp,
  price,
  seatsAvailable: z.int().min(0).max(1_000_000),
  artwork: z.enum(artworks).optional(),
})
export const changes = eventInput.partial().extend({ version: z.int().positive().optional() })
  .refine(value => Object.keys(value).some(k => k !== 'version'), 'Include at least one event field.')

const priceParam = z.string().regex(/^\d+(\.\d{1,2})?$/).transform(Number).pipe(price).optional()
const boundary = (end: boolean) => z.union([z.iso.date(), timestamp])
  .transform(s => Date.parse(s) + (end && s.length === 10 ? 86_399_999 : 0)).optional()

export const searchInput = z.object({
  q: text.optional(),
  name: text.optional(),
  venue: text.optional(),
  category: text.optional(),
  from: boundary(false),
  to: boundary(true),
  minPrice: priceParam,
  maxPrice: priceParam,
}).refine(s => s.from === undefined || s.to === undefined || s.from <= s.to, 'Check the date range.')
  .refine(s => (s.minPrice ?? 0) <= (s.maxPrice ?? Infinity), 'Check the price range.')
