# Frontrow

Frontrow is a ticket booking app for live events. Members can search the upcoming calendar, choose a ticket quantity and manage their bookings. Administrators can publish events, change details, add seats and remove events without active bookings.

[Setup](#local-setup) · [API](#api) · [Test report](docs/test-report.md) · [Screenshots](#screenshots) · [My AI Usage](#my-ai-usage)

![Frontrow Explore on desktop, with a featured concert and searchable event cards](docs/explore.png)

## Local setup

Use **Node.js 24** with npm. The verified environment used Node 24.14.0 and npm 11.9.0. SQLite ships with Node. Its experimental API warning on this version is expected.

If you received a Git bundle, first run `git clone Anuj-Billore.bundle frontrow` and `cd frontrow`. Otherwise open the project root. Run these commands in order.

```sh
npm ci
npm run seed
npm run dev
```

Open [Frontrow](http://127.0.0.1:5173) and choose **Create account**. Enter your name, email and a password of at least eight characters. The seed command adds nine sample events with upcoming dates, including a free run and a sold-out show. It leaves existing event codes alone. It creates no accounts.

For admin access, register an account in the app first. In a second terminal in the same project directory, substitute your registered address in this command and refresh the browser.

```sh
npm run admin -- you@example.com
```

**Manage events** now appears in the navigation. Try adding seats to the sold-out event. To try the member experience at the same time, register another account in a private window.

### Running the services separately

| Command | Purpose |
| --- | --- |
| `npm run dev:api` | Express on [port 3000](http://127.0.0.1:3000/api/events) with automatic restarts |
| `npm run dev:web` | Vite on [port 5173](http://127.0.0.1:5173), forwarding `/api` to port 3000 |
| `npm run build` | Type-check the project and build the React app into `dist/` |
| `npm start` | Serve the built app and API together at [port 3000](http://127.0.0.1:3000) |

Use **Ctrl+C** to stop a server before starting another on the same port. The default database is `data/frontrow.sqlite`. It survives restarts. Set `DB_PATH` consistently for the server, seed and admin commands to choose a different file. The Express port can be set with `PORT` for a single-server build. The development proxy expects port 3000.

## Using the app

- **Explore** lists upcoming events in date order. Combine a search term with a category, venue, local date range or price range. The date and price limits are inclusive.
- **Book** shows the quantity, available seats and total before confirmation. The receipt stores the price paid even if an admin changes the event later. This kata records reservations without processing payments.
- **My bookings** shows confirmed, past and cancelled bookings. Only the owner can cancel, and only before the event starts.
- **Manage events** separates event edits from seat additions. Removing an event with a confirmed booking returns a conflict. Cancelled receipts remain visible after removal.

## API

Send JSON to `http://127.0.0.1:3000/api`. Registration and login return `{ user, token }`. Send `Authorization: Bearer <token>` on all other routes. Sessions expire after 24 hours. The browser keeps the token in session storage.

| Method and path | Access | Body or result |
| --- | --- | --- |
| `POST /auth/register` | Public | `name`, `email`, `password` → 201 |
| `POST /auth/login` | Public | `email`, `password` → 200 |
| `GET /auth/me` | Member | Current profile |
| `POST /auth/logout` | Member | Revoke this token → 204 |
| `GET /events` | Member | Upcoming events, including sold-out events |
| `GET /events/search` | Member | Combine the filters below |
| `POST /events` | Admin | Create an event → 201 |
| `PUT /events/:id` | Admin | Supply the changed fields. Include `version` to reject a stale edit |
| `DELETE /events/:id` | Admin | Remove an event → 204 |
| `POST /events/:id/add-seats` | Admin | `{"seats": 50}` |
| `POST /events/:id/book` | Member | `{"tickets": 2}` → 201. Optional `expectedPrice` protects the displayed quote |
| `GET /bookings/me` | Member | Current user's receipts, newest first |
| `POST /bookings/:id/cancel` | Booking owner | Cancel and release the reserved seats |

### Event example

```json
{
  "code": "JAZZ-35",
  "name": "Jazz at Sundown",
  "venue": "Blue Room, Pune",
  "category": "Music",
  "startsAt": "2035-09-12T19:30:00+05:30",
  "price": 499.50,
  "seatsAvailable": 80,
  "artwork": "jazz"
}
```

Event codes are trimmed and normalized to uppercase. Prices use INR with at most two decimal places. Event times require an explicit UTC offset or `Z`. The optional `artwork` key selects one of the [bundled covers](shared/types.ts).

Use `q` for a general search, `name` and `venue` for partial matches, and `category` for an exact category. Add `minPrice`, `maxPrice`, `from` and `to` as needed. Date-only API values cover whole UTC days. The browser sends local day boundaries converted to UTC.

```http
GET /api/events/search?venue=Pune&category=Music&from=2035-09-01&to=2035-09-30&maxPrice=500
Authorization: Bearer <token>
```

Errors have the shape `{"error":"Not enough seats available."}`. Common statuses are 400 for invalid data, 401 for an absent or expired session, 403 for insufficient permissions, 404 for missing records and 409 for conflicts such as duplicate codes or insufficient seats.

## Implementation

The [React client](src/) uses TypeScript, HTML5, Tailwind CSS and component styles. The [Express API](server/app.ts) validates input with Zod. Authentication uses salted scrypt password hashes and random tokens. SQLite stores a hash of each token. The server reads the current role from the database for every authenticated request.

The most important invariant is that one booking must reserve its seats exactly once. In [bookings.ts](server/bookings.ts), a SQLite `BEGIN IMMEDIATE` transaction acquires the writer lock before reading the event. A conditional update deducts seats only when enough remain. A failed insert rolls back the deduction. The same transaction pattern protects cancellation. Money is stored as integer paise, and the database checks the booked total against unit price times quantity.

SQLite serializes writes. This works for a local, single-server kata. A deployment with several independent servers would need a shared transactional database. The supplied servers bind to loopback for local use.

## Testing

```sh
npm test
npm run coverage
npm run build
npx playwright install chromium
npm run e2e
```

With Google Chrome already installed, PowerShell users can set `$env:BROWSER_CHANNEL = "chrome"` and skip the Chromium download. Run the build before browser tests. Playwright starts its own server on port 4189, seeds a separate SQLite file under `.local/` and exercises the built client. Set `SCREENSHOTS=1` in the environment to refresh the images in `docs/`.

The [recorded test report](docs/test-report.md) includes **25 passing API tests and 5 passing browser tests**. The coverage run measured 99.42% of lines in the API and shared modules it instruments. Open `coverage/index.html` after a local coverage run for the file-level breakdown.

The Git history records failing tests followed by implementation and refactoring. For example, the catalog tests precede the event routes, then the database operations move into [catalog.ts](server/catalog.ts). The checkout regression test captures an admin changing a price between ticket selection and confirmation.

## Screenshots

| Sign in | Ticket selection |
| --- | --- |
| [![Sign-in screen](docs/sign-in.png)](docs/sign-in.png) | [![Choosing two tickets](docs/checkout.png)](docs/checkout.png) |
| **My bookings** | **Manage events** |
| [![Confirmed ticket receipt](docs/bookings.png)](docs/bookings.png) | [![Admin event list](docs/manage.png)](docs/manage.png) |

[Mobile Explore](docs/mobile.png) · [Edit an event](docs/admin.png)

## My AI Usage

I provided the assessment and asked OpenAI Codex to build and test the application. Codex wrote the API, SQLite schema, React client, automated tests and documentation. It used OpenAI image generation for the concert banner and event cover photos, then captured the running app in Chrome with Playwright.

The useful part of this workflow was being able to turn a business rule into a failing test and check the implementation against it. For example, the booking tests force an insert failure after the seat count changes. They verify that no seats disappear. The first browser checks still missed an admin photo that rendered only 16 pixels wide. Inspecting screenshots led to a new layout assertion. A separate test caught a price change during checkout, which now prompts the member to review the new price.

AI sped up the feedback loop. It also made it easy to accept assumptions about deletion, time zones and inventory without examining them. Those decisions are documented above so they can be checked against the behavior of the app.

The [prompts folder](prompts/) contains the visible user and assistant messages from both Codex sessions through the packaging update. Local attachment paths and private session metadata are redacted. The two identical pasted attachments share one copy. AI-created commits identify OpenAI Codex as the Git author. They omit the separate co-author trailer required by the assessment.
