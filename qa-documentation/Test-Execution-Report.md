# HelpDesk Pro — Test Execution Report

## Cycle summary
- **Cycle:** Manual API verification during build (Phases 2–7), 23 December 2026.
- **Method:** Manual testing only — backend started locally, exercised with curl
  (~35 checks). No automated testing frameworks used, per project rules.
- **Environment:** Express API on localhost:5001, SQLite fallback schema, seeded
  demo data (5 users, 14 tickets, 10 assets, SLA policies). Frontend verified by
  `tsc --noEmit` and a successful `next build` (11 routes, demo mode) — build
  verification only, not browser testing.

## Results (consistent with Manual-Test-Cases.md)
| Metric | Count |
|---|---|
| Test cases written | 48 |
| Executed | 18 |
| Pass | 18 |
| Fail | 0 |
| Blocked | 0 |
| Not Executed | 30 |

Pass rate of executed cases: 100%. Coverage of written cases: 37.5% executed —
the remainder awaits the browser/UAT cycle and PostgreSQL runtime.

## What was actually verified
- Health endpoint; login for Admin/Agent/Employee; wrong password → generic 401.
- Session via httpOnly cookie and Bearer token (`/api/auth/me`).
- Ticket creation generated HD-1015 with correct SLA deadlines.
- Role visibility totals: employee 8, agent 11, admin 15 tickets.
- Employee assignment attempt → 403. Internal comment hidden from employee.
- Resolve gating (only assignee/admin) and employee reopen with history kept.
- Dashboard aggregates: admin total 15, overdue 4, average resolution 17.67h;
  employee-scoped stats correct.
- Asset assign → 409 on double-assign → return, with assignment history.
- Notifications mark-all-read clears unread count.
- CSV export scoped per role. Priority sort in severity order.
- TypeScript clean against both SQLite- and PostgreSQL-generated Prisma clients;
  backend `npm run build` clean; frontend `next build` clean.
- Database re-seeded pristine after the cycle.

## Defects
None found in the executed checks. Known limitations recorded as observations
OBS-01…OBS-05 in Bug-Reports.md (attachment metadata only, `db push` vs
migrations, search case-sensitivity difference, demo-mode localStorage,
unverified areas).

## Not verified / remaining risks
- Frontend in a real browser; frontend against the live backend end-to-end
  (built in parallel against docs/api-contract.md — one integrated run needed).
- PostgreSQL runtime behaviour. Docker build. Render/Vercel deployment.
- 30 written cases Not Executed, including registration, password change,
  user management, delete rules, boundary values, and notification creation flows.

## Recommendation
Backend core behaviour is verified and ready to publish. Before claiming the
application is fully tested: (1) execute the 30 remaining cases, prioritising
auth boundaries and notification creation; (2) run browser UAT per UAT-Report.md;
(3) repeat the smoke checklist on PostgreSQL and on the deployed environment.
