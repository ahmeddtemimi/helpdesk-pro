# Backend notes (for the root README)

## Stack
Node + Express + TypeScript, Prisma ORM, JWT auth (httpOnly `token` cookie
and/or `Authorization: Bearer`), bcryptjs password hashing, zod validation,
centralized error handler returning `{ error: { code, message, details? } }`.
Layered structure: `src/routes → src/controllers → src/services`
(activity log, notifications, SLA) with `src/middleware/auth.ts`
(`authenticate`, `authorize`) and `src/middleware/error.ts`.

No automated testing frameworks anywhere — verification is manual
(curl/Postman), per the project rules. No test files exist in this backend.

## Database: PostgreSQL in production, SQLite fallback locally
Prisma does not allow switching the datasource provider from an env var, so
there are two schema files with identical models:

- `prisma/schema.prisma` — PostgreSQL, real Prisma enums, `ActivityLog.details`
  is a `Json` column. This is the production/Docker schema.
- `prisma/schema.sqlite.prisma` — SQLite for a zero-setup local demo. Enums
  become `String` columns (SQLite has no enum type) and `details` is a
  JSON-encoded string; zod validates the same enum values at the API layer
  and serializers normalize `details` back to an object, so API behaviour is
  identical. Application code treats enum fields as strings and compiles
  against a client generated from either schema (both verified with `tsc`).

Whichever database you run, generate the Prisma client from the matching
schema first — the generated client is what the code imports.

### Local demo with SQLite (no database server needed)
```bash
cd backend
npm install
export DATABASE_URL=file:./dev.db   # file lands in backend/prisma/dev.db
npm run db:push:sqlite              # creates tables (generates client too)
npm run seed:sqlite                 # demo users/tickets/assets (see below)
npm run dev                         # http://localhost:5001
```
(`npm run dev:sqlite` sets DATABASE_URL for you.)

### PostgreSQL
```bash
cd backend
npm install
cp .env.example .env                # set DATABASE_URL, JWT_SECRET, CLIENT_ORIGIN
npm run db:push                     # or: npx prisma migrate dev --name init
npm run db:seed
npm run build && npm start          # or npm run dev for watch mode
```

### Docker
`docker build -t helpdesk-pro-backend .` then run with `--env-file .env`
(PostgreSQL `DATABASE_URL`). The image runs `prisma db push` on boot because
this portfolio project ships without a migrations folder; a real production
system should use `prisma migrate deploy` with committed migrations.

## Demo accounts (seed)
| Email | Password | Role |
|---|---|---|
| admin@helpdesk.local | Admin123! | ADMIN |
| agent@helpdesk.local | Agent123! | AGENT |
| agent2@helpdesk.local | Agent123! | AGENT |
| employee@helpdesk.local | Employee123! | EMPLOYEE |
| employee2@helpdesk.local | Employee123! | EMPLOYEE |

Seed data: SLA policies (CRITICAL 1h/8h, HIGH 4h/24h, MEDIUM 8h/72h,
LOW 24h/120h response/resolution), 14 tickets (HD-1001…HD-1014, mixed
categories/priorities/statuses, some overdue, some resolved), public +
internal comments, 2 attachment-metadata rows, 10 assets (AST-001…AST-010)
with assignment history, notifications and activity logs. Dates are
relative to seed time, so overdue/resolved examples stay realistic.
Re-running the seed wipes and recreates the demo data.

## Business rules implemented
- Visibility: employees see/modify only their own tickets; agents see
  tickets assigned to them + the unassigned queue; admins see all.
  Invisible tickets return 404 (existence is not leaked).
- Internal comments: only ADMIN/AGENT can create them; hidden from employees.
- Assignment: only ADMIN/AGENT; assignee must be an active agent/admin.
- Resolve/close: only the assignee or an admin. The employee creator can
  reopen RESOLVED → OPEN (clears `resolvedAt`, history kept).
- Delete ticket: admin, or creator while the ticket is OPEN.
- SLA deadlines set at creation from `SlaPolicy` (fallback defaults in
  `src/services/sla.ts` mirror the seed if the table is empty).
  `firstResponseAt` = first agent/admin comment; `resolvedAt` set on RESOLVED.
- Every mutation writes an `ActivityLog`; assignment, status change and
  comments create notifications for the relevant users (never the actor;
  internal notes never notify the employee).
- Assets: assign only when AVAILABLE (409 otherwise), sets status ASSIGNED +
  opens an `AssetAssignment`; return closes it and frees the asset.
- Ticket codes `HD-####` and asset codes `AST-###` are generated from the
  highest existing code.
- Dashboard stats are real aggregates scoped by role. `critical` = critical
  tickets not resolved/closed; `overdue` = past SLA resolution deadline and
  not resolved/closed; `avgResolutionHours` = mean(resolvedAt − createdAt),
  `0` when nothing is resolved yet; workload counts each agent's
  not-resolved/closed assigned tickets.
- Ticket/asset search, filters, sort, pagination; `sort=priority` orders by
  severity (CRITICAL first), done in memory because alphabetical order would
  be wrong. CSV export uses the same filters/visibility, no pagination.
- Attachments are metadata + URL only (`POST /api/tickets/:id/attachments`);
  binary upload/storage is a documented limitation, not implemented.
- Admins cannot demote/deactivate their own account.
- Search uses Prisma `contains` without `mode: "insensitive"` (unsupported on
  SQLite): case-insensitive for ASCII on SQLite, case-sensitive on PostgreSQL.

## Environment variables
See `.env.example`: `DATABASE_URL`, `JWT_SECRET`, `PORT` (default 5001),
`CLIENT_ORIGIN` (comma-separated CORS allowlist, credentials enabled),
`NODE_ENV` (`production` makes the auth cookie `secure`).
