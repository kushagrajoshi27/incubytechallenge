import express from 'express'
import { createApp } from './app'
import { openDatabase } from './db'

const db = openDatabase()
const app = createApp(db)
app.use(express.static('dist'))
const port = Number(process.env.PORT || 3000)
const server = app.listen(port, '127.0.0.1', () => {
  console.log('Frontrow listening at http://127.0.0.1:' + port)
})

function shutdown() {
  server.close(() => db.close())
}
process.once('SIGINT', shutdown)
process.once('SIGTERM', shutdown)
