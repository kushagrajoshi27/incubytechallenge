import { openDatabase } from './db'

const email = process.argv[2]?.trim().toLowerCase()
if (!email) throw new Error('Usage: npm run admin -- you@example.com')
const db = openDatabase()
try {
  const result = db.prepare("UPDATE users SET role = 'admin' WHERE email = ?").run(email)
  if (!result.changes) throw new Error('Register this account in Frontrow first.')
  console.log('Admin access granted. Refresh Frontrow to see Manage events.')
} finally {
  db.close()
}
