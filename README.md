# Peer Reviews

Host slots, sign-ups, attendance and minutes for the team's weekday peer reviews
(Mon–Fri, 11:00–12:00 WAT). Next.js App Router + Prisma on Neon + Auth.js,
deployed on Vercel.

## Rules enforced

| Rule | Where |
| --- | --- |
| One review per weekday, one host slot per member per month | DB unique constraints `Review.date`, `Review(hostId, monthKey)` + checks in `claimHostSlot` |
| Month locks at 23:59 WAT on the last day of the previous month | `src/lib/time.ts` (`lockInstant`), `src/lib/policy.ts`, checked in every member-facing server action and reflected in the UI |
| Admin override | Admins bypass locks for every action; they can also re-open a locked month for N hours (`MonthOverride`) |
| A host presents 1–5 projects in their session (no separate description) | `hostSlotSchema` in `src/lib/validation.ts`, stored as `Review.projects` |
| Attendee cap (default 8, admin-editable, per-session override) | `addAttendee` in `src/lib/actions/attendance.ts`: interactive transaction with `SELECT … FOR UPDATE` on the review row |
| 50% attendance (rounded up) | `src/lib/quota.ts`. No-shows don't count. Status: `Completed` (verified ≥ target), `On track` (booked ≥ target), `Below quota` |
| Slides link editable until the session starts; minutes after it starts | `updatePptLink`, `updateReviewDetails`, `saveMinutes` |
| Host/admin check-in after 11:00 WAT | `markAttendance`, `markAllAttended` |

All times use `Africa/Lagos` (UTC+1, no DST). Session dates are stored as Postgres `DATE`s.
Deadlines and session starts are computed as UTC instants.

## Calendar files

Each review has an **.ics** download (11:00–12:00 WAT, meeting link in LOCATION, stable UID per
review, so re-downloading updates the existing event). Email notifications are not implemented.

## Setup

```bash
cp .env.example .env          # fill in Neon URLs and AUTH_SECRET
npm install                   # also runs prisma generate
npm run db:deploy             # applies prisma/migrations (uses DIRECT_URL)
npm run db:seed               # creates Settings + the first admin from SEED_ADMIN_*
npm run dev
```

Sign in as the seeded admin, set the **Meeting link** under Admin, then add members under
Admin → Members. There's no public sign-up.

## Deploying to Vercel

1. Create a Neon project, then copy the **pooled** string into `DATABASE_URL` (add `pgbouncer=true`)
   and the **direct** string into `DIRECT_URL`.
2. In Vercel, set every variable from `.env.example`.
3. Run `npm run db:deploy` against production (locally or as a CI step) before or right after the
   first deploy. The build doesn't migrate, so preview deployments can't change the production schema.

## Layout

```
prisma/schema.prisma           Neon datasource (url + directUrl), models
prisma/migrations/             Initial SQL migration
src/proxy.ts                   Auth gate (Next 16 "proxy", formerly middleware)
src/auth.ts, auth.config.ts    Auth.js v5 credentials + JWT (role in token, re-checked in DB per request)
src/lib/time.ts                WAT date math, lock deadline, formatting
src/lib/actions/*              Server actions (reviews, attendance, admin, account)
src/app/api/reviews/[id]/ics   Calendar file download
src/app/(app)/calendar         Month grid + review drawer + claim drawer + quota tracker
src/app/(app)/me               Personal quota and sign-ups
src/app/(app)/team             Sortable team attendance dashboard
src/app/(app)/admin            Settings, month locks, members
```
