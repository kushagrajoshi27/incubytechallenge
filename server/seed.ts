import type { Artwork } from '../shared/types'
import { insertEvent } from './catalog'
import { openDatabase, transaction } from './db'
import { eventInput } from './validation'

type Sample = [Artwork, string, string, string, number, number, number, number]

const samples: Sample[] = [
  ['sunset', 'Sunset Sessions', 'Juhu Beach, Mumbai', 'Music', 3, 17, 1499, 46],
  ['cricket', 'Mumbai vs Bengaluru', 'Wankhede Stadium, Mumbai', 'Sports', 5, 19, 899, 125],
  ['comedy', 'The Late Laugh Show', 'The Habitat, Mumbai', 'Comedy', 6, 20, 599, 8],
  ['pottery', 'Clay & Coffee', 'Studio Nendo, Pune', 'Workshops', 7, 11, 1299, 16],
  ['tech', 'Build India Summit', 'Jio World Centre, Mumbai', 'Tech', 9, 10, 2499, 320],
  ['dance', 'Rhythms of India', 'Prithvi Theatre, Mumbai', 'Theatre', 10, 18, 750, 0],
  ['festival', 'Neon Skyline', 'Mahalaxmi Racecourse, Mumbai', 'Music', 12, 19, 1999, 185],
  ['run', 'The Sunday Run', 'Marine Drive, Mumbai', 'Sports', 15, 6, 0, 72],
  ['jazz', 'Midnight in Blue', 'The Piano Man, Delhi', 'Music', 18, 21, 1099, 24],
]

const db = openDatabase()
try {
  const added = transaction(db, () => {
    const day = new Date(Date.now() + 330 * 60_000)
    let count = 0
    for (const [artwork, name, venue, category, offset, hour, price, seatsAvailable] of samples) {
      const code = 'DEMO-' + artwork.toUpperCase()
      if (db.prepare('SELECT 1 FROM events WHERE code = ? AND deleted = 0').get(code)) continue
      // Sample times are HH:30 in India, independent of the computer's timezone.
      const time = Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate() + offset, hour - 5)
      insertEvent(db, eventInput.parse({
        code, name, venue, category, startsAt: new Date(time).toISOString(), price, seatsAvailable, artwork,
      }))
      count++
    }
    return count
  })
  console.log('Added ' + added + ' sample events.')
} finally {
  db.close()
}
