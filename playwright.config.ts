import { defineConfig } from '@playwright/test'
import { randomUUID } from 'node:crypto'

const baseURL = 'http://127.0.0.1:4189'
const file = process.env.FRONTROW_TEST_FILE ?? '.local/test-' + randomUUID() + '.sqlite'
process.env.FRONTROW_TEST_FILE = file

export default defineConfig({
  testDir: 'tests/browser',
  workers: 1,
  reporter: 'list',
  use: {
    baseURL,
    browserName: 'chromium',
    channel: process.env.BROWSER_CHANNEL || undefined,
    viewport: { width: 1440, height: 1000 },
    timezoneId: 'Asia/Kolkata',
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'npm run seed && npm start',
    url: baseURL,
    env: { PORT: '4189', DB_PATH: file },
  },
})
