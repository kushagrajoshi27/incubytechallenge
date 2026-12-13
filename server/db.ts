import { mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { DatabaseSync } from 'node:sqlite'

export function openDatabase(file = resolve(process.env.DB_PATH || 'data/frontrow.sqlite')) {
  mkdirSync(dirname(file), { recursive: true })
  const db = new DatabaseSync(file)
  db.exec('PRAGMA busy_timeout = 5000; PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;')
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      salt TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'user' CHECK(role IN ('user', 'admin'))
    ) STRICT;
    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id),
      expires_at INTEGER NOT NULL
    ) STRICT;
    CREATE INDEX IF NOT EXISTS expiry ON sessions(expires_at);
    CREATE TABLE IF NOT EXISTS events (
      id INTEGER PRIMARY KEY,
      code TEXT NOT NULL COLLATE NOCASE,
      name TEXT NOT NULL,
      venue TEXT NOT NULL,
      category TEXT NOT NULL,
      starts_at INTEGER NOT NULL,
      price_paise INTEGER NOT NULL CHECK(price_paise >= 0),
      available INTEGER NOT NULL CHECK(available >= 0),
      artwork TEXT NOT NULL,
      version INTEGER NOT NULL DEFAULT 1,
      deleted INTEGER NOT NULL DEFAULT 0
    ) STRICT;
    CREATE UNIQUE INDEX IF NOT EXISTS active_code ON events(code) WHERE deleted = 0;
    CREATE INDEX IF NOT EXISTS upcoming ON events(starts_at) WHERE deleted = 0;
    CREATE TABLE IF NOT EXISTS bookings (
      id INTEGER PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id),
      event_id INTEGER NOT NULL REFERENCES events(id),
      tickets INTEGER NOT NULL CHECK(tickets > 0),
      unit_paise INTEGER NOT NULL CHECK(unit_paise >= 0),
      total_paise INTEGER NOT NULL CHECK(total_paise = unit_paise * tickets),
      booked_at INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'confirmed' CHECK(status IN ('confirmed', 'cancelled'))
    ) STRICT;
    CREATE INDEX IF NOT EXISTS receipts ON bookings(user_id, booked_at DESC);
    CREATE INDEX IF NOT EXISTS attendees ON bookings(event_id, status);
  `)
  return db
}

// Acquire the writer lock before reading inventory. No async work inside a transaction.
export function transaction<T>(db: DatabaseSync, work: () => T): T {
  db.exec('BEGIN IMMEDIATE')
  try {
    const result = work()
    db.exec('COMMIT')
    return result
  } catch (error) {
    db.exec('ROLLBACK')
    throw error
  }
}
