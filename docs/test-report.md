# Frontrow test report

**30 passed, 0 failed, 0 skipped** on 13 December 2026. The production build and TypeScript checks passed.

The API run used Node.js 24.14.0, Vitest 4.1.12, Supertest and real SQLite files on Windows. The browser run used Playwright with headless Google Chrome 159 against the built React app and Express. Each run used a separate database.

| Suite | Passed | Failed |
| --- | ---: | ---: |
| [auth.test.ts](../tests/auth.test.ts) | 10 | 0 |
| [bookings.test.ts](../tests/bookings.test.ts) | 9 | 0 |
| [events.test.ts](../tests/events.test.ts) | 6 | 0 |
| [Browser journeys](../tests/browser/frontrow.spec.ts) | 5 | 0 |

## Coverage

V8 measured the API modules and shared code. The entry point, admin command, demo seed and React components are outside this metric. The browser journeys exercise the UI. The concurrency test sends competing HTTP requests to one application process.

| Metric | Covered | Total | Coverage |
| --- | ---: | ---: | ---: |
| Lines | 173 | 174 | 99.42% |
| Branches | 93 | 97 | 95.87% |
| Functions | 56 | 56 | 100% |
| Statements | 194 | 197 | 98.47% |

The uncovered statement rethrows an unexpected database error in the duplicate-code handler. Test timings below come from Vitest and Playwright JSON results, rounded to milliseconds.

## Browser journeys

| Test | Result | Time |
| --- | --- | ---: |
| a member searches, filters, books two seats and cancels after signing back in | Pass | 2535 ms |
| an admin creates a sold-out event, adds seats, edits and deletes it | Pass | 1744 ms |
| small screens keep event cards and dialogs within the viewport | Pass | 723 ms |
| a stale quote prompts a fresh selection before confirming | Pass | 841 ms |
| booking closes on screen when time reaches the start | Pass | 808 ms |

## auth.test.ts

| Test | Result | Time |
| --- | --- | ---: |
| responds with JSON errors for bad input, large requests and missing routes | Pass | 198 ms |
| requires a valid bearer token on private routes | Pass | 22 ms |
| registers a member, never an admin, and keeps the session after restarting | Pass | 132 ms |
| normalizes email when checking uniqueness and logging in | Pass | 256 ms |
| `rejects invalid registration { email: 'bad' }` | Pass | 30 ms |
| `rejects invalid registration { name: '  ' }` | Pass | 18 ms |
| `rejects invalid registration { password: 'short' }` | Pass | 18 ms |
| `rejects invalid registration { password: 12345678 }` | Pass | 21 ms |
| returns the same error for an unknown account and a wrong password | Pass | 314 ms |
| revokes the current session on logout and expires other sessions after a day | Pass | 233 ms |

## bookings.test.ts

| Test | Result | Time |
| --- | --- | ---: |
| keeps bookings private and ignores attempts to select another user | Pass | 324 ms |
| persists confirmed tickets and freezes the price even when the event changes | Pass | 194 ms |
| rejects non-integers, zero, negative and excess tickets without side effects | Pass | 239 ms |
| cannot oversell the last seats when requests compete | Pass | 252 ms |
| rejects a stale price quote without reserving seats and accepts a fresh one | Pass | 237 ms |
| allows only the owner to cancel, restores seats exactly once and retains history | Pass | 209 ms |
| closes both booking and cancellation at the exact event start | Pass | 177 ms |
| rejects missing events and bookings, including malformed ids | Pass | 168 ms |
| rolls back the seat decrement if the booking insert fails | Pass | 180 ms |

## events.test.ts

| Test | Result | Time |
| --- | --- | ---: |
| requires authentication for the catalog and admin access for mutations | Pass | 208 ms |
| lets an admin create, reschedule, restock and remove an event | Pass | 170 ms |
| protects inventory against stale admin forms and invalid seat increments | Pass | 109 ms |
| rejects duplicate codes on insert and update without overwriting either event | Pass | 122 ms |
| validates event details, monetary precision, IDs and real calendar dates | Pass | 148 ms |
| lists only upcoming events in chronological order and combines case-insensitive filters | Pass | 196 ms |

## Repeat the checks

Follow the [local setup and test commands](../README.md#testing). The browser tests use a 1440 × 1000 viewport and a 390 × 844 mobile viewport. The date boundary tests advance controlled clocks, so the test results do not depend on waiting for a real event.
