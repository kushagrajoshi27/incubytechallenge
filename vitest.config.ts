import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      include: ['server/**/*.ts', 'shared/**/*.ts'],
      exclude: ['server/main.ts', 'server/admin.ts', 'server/seed.ts'],
      reporter: ['text', 'html', 'json-summary'],
    },
  },
})
