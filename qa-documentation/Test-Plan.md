# HelpDesk Pro — Manual Test Plan

**Author:** Ahmed Temimi, Junior QA Analyst / Manual Software Tester
**Project:** HelpDesk Pro — IT help desk management platform (tickets, IT assets, SLA, notifications)
**Testing type:** Manual only. No automated testing frameworks are used anywhere in this project.

## 1. Project overview
HelpDesk Pro lets a small or medium-sized company manage IT support requests, assign
tickets to technicians, track equipment, monitor SLA deadlines, and review support
performance. Three roles: **Administrator**, **Support Agent**, **Employee**.
Stack: Next.js/React/TypeScript/Tailwind frontend, Node.js/Express REST API,
PostgreSQL via Prisma (SQLite fallback for local demo), JWT + bcrypt, RBAC.

## 2. Testing objectives
- Verify authentication and role-based authorization behave per the business rules.
- Verify the ticket lifecycle (create → assign → progress → resolve → close/reopen)
  with correct history, notifications, and SLA deadlines.
- Verify IT asset registration, assignment, conflict handling, and return.
- Verify dashboard statistics are real aggregates, correctly scoped per role.
- Verify search, filtering, sorting, pagination, and CSV export.
- Identify defects and limitations honestly; never report unexecuted tests as passed.

## 3. Scope
### In scope
Authentication (register/login/logout/profile/password change), user management,
ticket CRUD, assignment, priority/status changes, comments (public + internal),
attachment metadata, asset CRUD/assign/return/history, dashboard aggregates,
notifications, activity log, SLA deadlines and overdue calculation, CSV export,
search/filter/sort/pagination, role visibility rules, validation and error handling.

### Out of scope
- Automated testing of any kind (explicit project rule).
- Load/performance and penetration testing.
- Binary file upload/storage (attachments are metadata + URL by design — see Bug-Reports.md OBS-01).
- Email delivery (notifications are in-app only).
- Production deployment verification (Render/Vercel) until Phase 9 is executed.

## 4. Features to be tested
See Test-Scenarios.md for the module breakdown and Manual-Test-Cases.md for the
48 structured cases (AUTH, RBAC, TICKET, COMMENT, ASSET, SEARCH, DASH, NOTIF, SLA, API).

## 5. Test environment
| Item | Detail |
|---|---|
| Backend | Express API on `http://localhost:5001`, routes under `/api` |
| Database (executed cycle) | SQLite fallback (`schema.sqlite.prisma`), seeded demo data |
| Database (production) | PostgreSQL via Prisma — **not yet runtime-verified** |
| Frontend | Next.js 15; `tsc --noEmit` and `next build` verified; **browser testing not yet performed** |
| Tools | curl / Postman (manual API testing), browser (planned UAT) |
| Demo accounts | admin@helpdesk.local / Admin123! · agent@helpdesk.local / Agent123! · agent2@helpdesk.local / Agent123! · employee@helpdesk.local / Employee123! · employee2@helpdesk.local / Employee123! |
| Seed data | 14 tickets (HD-1001…HD-1014), 10 assets (AST-001…AST-010), SLA policies, comments, notifications, activity logs |

## 6. Testing approach / techniques
- **Functional testing** — each feature against the API contract and business rules.
- **Smoke testing** — health check, login per role, dashboard load (Regression-Testing-Checklist.md).
- **Sanity testing** — targeted re-check of a fixed/changed area before wider regression.
- **Regression testing** — checklist mapped to test case IDs, run after changes.
- **Exploratory testing** — charter-based sessions per role (planned for browser UAT).
- **Positive / negative testing** — valid flows plus invalid credentials, forbidden
  actions (403), invisible resources (404), conflicts (409), validation errors (422).
- **Boundary value analysis** — title length 2/3/200/201 chars, password 7/8 chars,
  pageSize 0/1/100/101, SLA deadline exactly at due time.
- **Equivalence partitioning** — one representative per role, priority, status, category.
- **UAT** — role-based acceptance scenarios (UAT-Report.md), to be executed in browser by Ahmed.

## 7. Entry criteria
- Backend builds and starts; seed data loaded; demo accounts log in.
- API contract (docs/api-contract.md) and business rules (backend/NOTES.md) available.
- Frontend builds (`next build`) for UI testing phases.

## 8. Exit criteria
- All smoke cases pass.
- No open Critical/High severity defects.
- Executed cases documented with actual results; unexecuted cases explicitly marked
  **Not Executed** with the reason (never silently passed).
- Known limitations documented in Bug-Reports.md.

## 9. Defect management
Defects are logged in Bug-Reports.md with severity/priority/status. Only defects
actually observed during manual execution are recorded — none are invented.
Design limitations are recorded separately as observations (OBS-xx).

## 10. Risks
- Frontend↔backend integration not yet exercised in a browser.
- PostgreSQL runtime behaviour (enums, case-sensitive search) differs from SQLite.
- Docker image and hosted deployment unverified.
- Attachment storage is metadata-only; users may expect real uploads.
