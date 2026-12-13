# Eventful — Event Ticket Booking System

A full-stack **Event Ticket Booking System** built with **Test-Driven Development (TDD)** following a strict **Red → Green → Refactor** commit history, clean **SOLID** layering, atomic database transactions, and a modern React + Tailwind CSS single-page application.

---

## Architecture & Key Design Decisions

- **Strict Backend Layering (SOLID):**
  - `routes/` → HTTP route definitions & middleware composition
  - `controllers/` → Request/response translation only
  - `services/` → Business rules, Prisma queries, and atomic transactions
  - `middleware/` → JWT cookie authentication (`authenticate`), role checks (`requireAdmin`), Zod request validation (`validate`), and centralized `AppError` handling (`errorHandler`)
- **Authentication:** JWT stored in `httpOnly`, `SameSite=Strict` cookies to mitigate XSS token theft, with an `Authorization: Bearer <token>` fallback for cross-origin deployments, paired with `GET /api/auth/me` for active frontend route guards and `POST /api/auth/logout` for session teardown.
- **Atomic Bookings & Seat Integrity:** Ticket bookings (`POST /api/events/:id/book`) and cancellations (`POST /api/bookings/:id/cancel`) execute inside `prisma.$transaction()` using conditional `updateMany` checks (`dateTime > now`, `seatsAvailable >= tickets`) to prevent overbooking under concurrent requests.
- **Price Snapshotting:** `Booking.totalPrice` stores `ticketPrice * tickets` at booking time so later price updates by an admin never alter historical bookings.
- **Unified Event Listing & Search:** `GET /api/events` and `GET /api/events/search` share a single `EventService.listEvents(filters)` query builder, returning upcoming events by default (`dateTime > now`) with `?includePast=true` support.
- **Database:** **PostgreSQL (Neon)** via Prisma ORM (`@db.Decimal(10, 2)` precision and case-insensitive `ILIKE` search) for cloud-ready persistence and test isolation.

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Backend** | Node.js, TypeScript, Express, Prisma ORM, PostgreSQL (Neon), Zod, bcryptjs, jsonwebtoken |
| **Backend Testing & Quality** | Vitest, Supertest, `@vitest/coverage-v8`, ESLint, Prettier |
| **Frontend** | React 19, TypeScript, Vite, Tailwind CSS v4, React Router v7, Lucide Icons |
| **Frontend Testing** | Vitest, React Testing Library, `@testing-library/jest-dom`, jsdom |

---

## Local Setup & Running the Application

### Prerequisites
- **Node.js** `>= 20` (tested on `v24.16.0`) and **npm**

### 1. Backend Setup

```bash
cd backend
npm install

# Create local dev & test environment files
cp .env.example .env
cp .env.test.example .env.test

# Apply Prisma migrations to your PostgreSQL database
npx prisma migrate deploy

# Seed initial Admin, Demo User, and sample events
npm run prisma:seed

# Start the backend API server (http://localhost:4000)
npm run dev
```

### 2. Frontend Setup

```bash
cd frontend
npm install

# Start the Vite dev server (http://localhost:5173, proxies /api -> localhost:4000)
npm run dev
```

#### SPA Fallback Routing (Separate Frontend Deployment)
- `frontend/vercel.json` rewrites all non-file routes (`/(.*)`) to `/index.html` on Vercel.
- `frontend/public/_redirects` (`/* /index.html 200`) is copied by Vite into `dist/_redirects` for Netlify and Render Static Sites so direct reloads on `/bookings`, `/admin`, or `/login` never 404.

### Seeded Demo Accounts

| Role | Email | Password |
| :--- | :--- | :--- |
| **User** | `user@kataevents.com` | `User@123456` |
| **Admin** | `admin@kataevents.com` | `Admin@123456` |

*(Use `admin@kataevents.com` / `Admin@123456` or `user@kataevents.com` / `User@123456` on `/login`.)*

---

## API Endpoints Reference

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Public | Service & database connectivity check |
| `POST` | `/api/auth/register` | Public | Register a `USER` account and set `httpOnly` JWT cookie |
| `POST` | `/api/auth/login` | Public | Authenticate user and set `httpOnly` JWT cookie |
| `GET` | `/api/auth/me` | Protected | Return current authenticated user profile |
| `POST` | `/api/auth/logout` | Public | Clear session cookie |
| `GET` | `/api/events` | Protected | List upcoming events (`?includePast=true` for all) |
| `GET` | `/api/events/search` | Protected | Filter by `q` (name/venue), `name`, `venue`, `category`, `startDate`, `endDate`, `minPrice`, `maxPrice` |
| `POST` | `/api/events` | Admin | Create an event (enforces unique `eventCode`) |
| `PUT` | `/api/events/:id` | Admin | Update event details (preserves unique `eventCode`) |
| `DELETE` | `/api/events/:id` | Admin | Delete an event (`409` if bookings exist) |
| `POST` | `/api/events/:id/book` | Protected | Book `{ tickets }` atomically; snapshots `totalPrice` |
| `POST` | `/api/events/:id/add-seats` | Admin | Add `{ seats }` to an event |
| `GET` | `/api/bookings/me` | Protected | List logged-in user's bookings |
| `POST` | `/api/bookings/:id/cancel` | Protected | Owner-only pre-event cancellation; restores seats |

---

## Test Suite & Coverage Report

### Backend (`cd backend && npm run test:coverage`)
- **4 test files, 34 / 34 tests passed:**
  - `tests/health.test.ts` (2 tests) — `/api/health` connectivity & JSON 404 fallback
  - `tests/auth.test.ts` (11 tests) — registration, bcrypt hashing, duplicate email `409`, `httpOnly` `SameSite=Strict` cookies, `Authorization: Bearer` fallback, login rate limiting (`429`), `/api/auth/me`, expired/tampered token rejection, logout, `requireAdmin` guard
  - `tests/events.test.ts` (10 tests) — role guards, unique `eventCode` enforcement, input validation (including future-only `dateTime` checks), upcoming vs. past filtering, multi-criteria search, update conflicts, booking-protected deletion
  - `tests/bookings.test.ts` (11 tests) — atomic booking, price snapshot immutability, invalid/over-capacity rejection, 6-ticket single-purchase cap, past-event rejection, concurrent booking race protection, `add-seats`, user isolation, owner-only cancellation, double-cancel prevention, post-start cancellation block
- **V8 Coverage Summary:**
  - **All files:** `94.19%` Statements · `88.13%` Branches · `100%` Functions · `94.19%` Lines
  - `src/services/auth.service.ts`: `100%`
  - `src/services/event.service.ts`: `99.18%`
  - `src/services/booking.service.ts`: `91.26%`

### Frontend (`cd frontend && npm test`)
- **10 test files, 28 / 28 tests passed:**
  - `src/lib/api.test.ts` (2 tests) — `VITE_API_URL` `/api` suffix normalization and `Authorization: Bearer` fallback header attachment
  - `src/components/EventCard.test.tsx` (4 tests) — live time-status badges (`Event has started`, `About to start`, `Starts in Xh`), inline stepper (`Book` → `- 1 +` → `Confirm ($total)`), 6-ticket per-purchase cap, sold-out/past disabled states, and event detail modal trigger
  - `src/components/EventDateTimePicker.test.tsx` (3 tests) — `react-datepicker` day/time picking with **OK / Cancel**, `null` initialization, raw typing prevention, and `minDate` blocking past dates
  - `src/components/ProtectedRoute.test.tsx` (3 tests) — unauthenticated `/login` redirect and `ADMIN` role route enforcement
  - `src/components/AlertBanner.test.tsx` (2 tests) — 5-second auto-dismiss timeout and manual close behavior
  - `src/context/AuthContext.test.tsx` (3 tests) — `localStorage` session hint skipping unauthenticated `/api/auth/me` calls and clearing on `401`/logout
  - `src/components/Navbar.test.tsx` (1 test) — black `Sign Out` button and confirmation modal workflow
  - `src/pages/MyBookingsPage.test.tsx` (1 test) — red `Cancel Booking` button and confirmation modal workflow
  - `src/pages/AdminPage.test.tsx` (3 tests) — black `Delete` button, confirmation modal workflow, `409 Conflict` error handling, and `react-datepicker` **OK / Cancel** + backdrop persistence
  - `src/pages/AuthPage.test.tsx` (6 tests) — segmented `Sign In` / `Register` mode switching, password eye toggle, floating background collage, skipping `fetch` on validation failure + surfacing `401` errors, and locking submit with cooldown on `429` or 5 consecutive failures

---

## Application Screenshots

Run both servers (`backend` on `:4000`, `frontend` on `:5173`) and open `http://localhost:5173` to explore the 4 **Eventful** screens:
- **Sign In & Register (`/login`, `/register`):** Segmented Sign In / Register switcher with inline error feedback.
- **Explore Events (`/`):** Frosted-glass pill navigation, Upcoming / Past segmented control, debounced URL-synced filters (`useSearchParams`), live time-status badges, inline ticket stepper, and Event Details overlay modal.
- **My Bookings (`/bookings`):** Booking history cards with `CONFIRMED` / `CANCELLED` status pills, snapshotted totals, and pre-start cancellation.
- **Admin Dashboard (`/admin`):** Minimalist events table with rounded Add/Edit Event modal, Add Seats modal, and safe deletion.

*(You can add captured PNG screenshots into `docs/screenshots/` and embed them here prior to final submission.)*

---

## My AI Usage

- **AI Tool Used:** **Antigravity** (Google DeepMind agentic coding assistant), credited via `Co-authored-by: Antigravity <antigravity@users.noreply.github.com>` on commits and archived verbatim in [`prompts/antigravity-session.jsonl`](./prompts/antigravity-session.jsonl).
- **How AI Was Used:**
  - **Environment & Architecture Setup:** Scaffolded the `backend/` and `frontend/` TypeScript workspaces, Prisma schema, ESLint/Prettier config, and isolated test harness (`tests/setup.ts`).
  - **Strict TDD Workflow (Red → Green → Refactor):** Wrote failing Vitest + Supertest specs first for each slice (`health`, `auth`, `events`, `bookings`, and frontend `EventCard` / `ProtectedRoute`), verified the failing test output before writing implementation code, implemented minimal passing code, and refactored shared helpers (`createApp()`, `EventService.listEvents()`, `BookingService` guards, `AlertBanner`).
  - **Frontend Implementation:** Built the React + Tailwind CSS SPA (`AuthContext`, `ProtectedRoute`, debounced `useSearchParams` filtering, inline ticket stepper, `MyBookingsPage`, and `AdminPage`).
- **Reflection:** Using AI strictly within a Red → Green → Refactor cadence kept generated code focused, testable, and verifiable at every commit. Writing the failing behavioral tests first—including edge cases like concurrent booking `Promise.all` requests, historical price snapshots, and double-cancellation—ensured AI-generated service logic satisfied real invariants rather than happy-path assumptions.

---

## Future Improvements

| Feature | Proposed Implementation | Why Deferred from MVP |
| :--- | :--- | :--- |
| **Google Maps Venue Location Integration** | Add `latitude`, `longitude`, and `googlePlaceId` to the `Event` schema; integrate Google Places Autocomplete (`@vis.gl/react-google-maps`) in the Admin Add/Edit Event modal to pick exact coordinates; display an interactive map pin and "Get Directions" link inside the Event Details modal. | Keeps MVP free of Google Maps API key / billing setup while storing venue names cleanly in `Event.venue`. |
| **`PENDING` Booking Status & Payment Holds** | Add `PENDING` to `BookingStatus` + an `expiresAt` timestamp; integrate Stripe Checkout; run a background worker (BullMQ/Redis or cron) to release unpaid seats after 10 minutes. | Avoids orphaned seat-locks and keeps MVP aligned with the specification's two-state booking flow. |
| **Google OAuth 2.0** | Make `User.password` nullable, add `provider`/`providerId`, verify Google ID tokens via `google-auth-library` on `POST /api/auth/google`, and issue the same `httpOnly` JWT cookie. | Not required by the spec; avoids account-merging edge cases during TDD. |
| **Scalable Full-Text Search** | Replace `contains` queries with PostgreSQL `pg_trgm` GIN indexes or `tsvector` full-text search + cursor-based pagination. | Sequential scans are fast enough for kata-scale datasets. |
| **Server-Synced Countdown Clock** | Return a `serverTime` header/field from `/api/events` to compute clock offset on the client, preventing drift if a user's system clock is wrong. | The server-side transaction already enforces the hard cutoff; client offset is a UX polish item. |
