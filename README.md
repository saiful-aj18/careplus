# CarePlus — Diagnostic Centre Management

A full-stack web app for a growing diagnostic centre business in Bangladesh.
Patients book doctor appointments and track test reports; receptionists manage
the day's queue; lab techs move reports through the pipeline; admins see
revenue, outstanding payments and an audit trail.

Built as the job task for Borno Code (Full Stack Developer), 29 Dec 2026.

**Live app:** https://careplus-web-three.vercel.app
**Live API:** https://careplus-api.vercel.app · **API docs (Swagger):** https://careplus-api.vercel.app/api-docs
**Approach doc:** see the Google Doc linked in the submission (approach, trade-offs, limitations)

> All data is fictional seed data — no real patient information.

## The three problems this solves

1. **Double bookings and long waits.** Appointments are guarded by a database
   unique constraint on `(doctorId, date, slotTime)` inside a transaction, so
   the same slot can never be booked twice — the second attempt fails with
   `409 SLOT_TAKEN`. A live queue board shows the current serial, how many
   patients are ahead, and the estimated wait.
2. **Lost test reports.** Every test order moves through a visible pipeline —
   Ordered → Sample Collected → Processing → Ready → Delivered — and a
   patient can see the status and past reports from any branch.
3. **Wrong hands and no accountability.** Five roles (Patient, Doctor,
   Receptionist, Lab Tech, Admin) with role-checked endpoints, an audit log
   of every change, and small payment tracking (fees, discounts, partial
   payment, outstanding balance).

Deliberately left out (documented as limitations in the approach doc): SMS
notifications, payment gateway (bKash/Nagad), video consultation, and
multi-branch inventory.

## Demo accounts

| Role | Email | Password |
| --- | --- | --- |
| Admin | admin@careplus.test | Admin123! |
| Doctor | doctor@careplus.test | Doctor123! |
| Receptionist | reception@careplus.test | Recep123! |
| Lab Tech | lab@careplus.test | Lab123! |
| Patient | patient@careplus.test | Patient123! |

Seed data: 2 branches (Dhanmondi, Chattogram), 6 doctors, 5 patients,
11 appointments and 8 test orders for 29 Dec 2026.

## Tech stack

- **Frontend:** Next.js (App Router) + Tailwind CSS, deployed on Vercel
- **Backend:** Express 5 + TypeScript, deployed on Vercel (serverless)
- **Database:** PostgreSQL (Neon free tier) via Prisma 7 with the Neon HTTP
  driver adapter (`engineType = "client"` — no binary engine download)
- **Auth:** JWT + bcryptjs, Zod request validation, Swagger (OpenAPI) docs
- **Tests:** Vitest — 12 tests (slot generation, double-booking, queue
  ordering, payment math), all passing

Design follows a small spec (`design-spec.md` in the task folder, not in this
repo): off-white background, deep teal accent, Inter, real Bangladeshi copy —
modelled on real Dribbble healthcare dashboards (CuraNet, Ronas IT patient
portal, Medynex), with no purple gradients, no glassmorphism, no emoji icons.

## Run locally

### Backend (`backend/`)

```bash
cd backend
cp .env.example .env        # set DATABASE_URL (Postgres) and JWT_SECRET
npm install
npm run db:push             # apply schema (Prisma)
npm run db:seed             # fictional seed data
npm run dev                 # http://localhost:4000
```

Useful scripts: `npm test` (Vitest), `npm run build` (`tsc`),
`npm run db:studio`. The seed is idempotent — run it again to reset the demo
data. `prisma/apply-schema.mjs` applies the generated `prisma/schema.sql`
through the Neon HTTP driver when a direct TCP connection is unavailable.

### Frontend (`frontend/`)

```bash
cd frontend
cp .env.local.example .env.local   # NEXT_PUBLIC_API_URL=http://localhost:4000/api
npm install
npm run dev                        # http://localhost:3000
```

## API (all under `/api`, JSON, `{ data }` envelope)

| Method | Endpoint | Role | Notes |
| --- | --- | --- | --- |
| POST | `/auth/register` | public | patient sign-up |
| POST | `/auth/login` | public | returns JWT + user |
| GET | `/doctors` | any | filter `?specialization=&branchId=` |
| GET | `/doctors/:id/slots?date=` | any | 15-min slots; booked and past slots unavailable; Friday closed |
| POST | `/appointments` | patient | 409 `SLOT_TAKEN` on double booking |
| GET | `/appointments/my` | patient | own appointments |
| PATCH | `/appointments/:id/status` | staff | Booked → In Progress → Completed / Cancelled / No Show |
| GET | `/queue/:doctorId` | any | current serial, waiting list, avg wait |
| POST | `/tests` | patient | order a test |
| GET | `/tests/my` | patient | own reports with status |
| GET | `/tests` | lab/admin | filter `?status=` |
| PATCH | `/tests/:id/status` | lab | pipeline + result summary |
| POST | `/payments` | staff | record a payment (cash/bKash/Nagad) |
| GET | `/admin/overview` | admin | today's appointments, revenue, outstanding, patients this month |
| GET | `/audit-logs` | admin | last 100 changes with actor |
| GET | `/health` | public | liveness |

Full request/response shapes are in Swagger at `/api-docs`.

## Database

```
Branch      1───* Doctor ───* DoctorSchedule
User        1───? Doctor / Patient (role decides which profile)
Appointment *───1 Doctor, *───1 Patient   UNIQUE(doctorId, date, slotTime)
TestOrder   *───1 Patient
Payment     *───1 Appointment | TestOrder
AuditLog    *───1 User (actor)
```

See `backend/prisma/schema.prisma` for the full schema.

## Verified live (29 Dec 2026)

- Patient + admin login, booking, queue board and report tracker checked
  end-to-end in a real browser against the deployed app.
- Double booking: the slot greys out after booking, and the API returns
  `409 SLOT_TAKEN` (proven by the booking test against the live database).
- Past slots for today are not bookable; total-patients on the admin
  overview counts distinct patients with appointments this month.

## Known limitations

- No SMS/email notifications; no payment gateway (payments are recorded
  manually); no video consultation; single-inventory, no stock tracking.
- Reports are a status + summary text, not generated PDF files yet.
- Seed data is fixed to 29 Dec 2026; re-seed to reset the demo day.
