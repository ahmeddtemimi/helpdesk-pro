# HelpDesk Pro — Bug Reports

**Honesty statement:** during the manual verification cycle actually performed
(backend on SQLite, ~35 curl checks — see Test-Execution-Report.md), **no defects
were found**. Every executed check behaved as specified. This file therefore
contains no invented bug reports.

What it does contain is the list of **known limitations / observations** found by
reviewing the implementation — recorded so recruiters and future maintainers see
them stated plainly instead of disguised as finished features. When real defects
are found in the browser/UAT cycle, they will be logged here in full format
(Bug ID, title, environment, preconditions, steps to reproduce, expected vs
actual, severity, priority, status, evidence).

---

## Observations (known limitations, not defects)

### OBS-01 — Attachments are metadata only
- **Area:** Ticket attachments
- **Observation:** `POST /api/tickets/:id/attachments` stores fileName, mimeType,
  sizeBytes and storageUrl. Binary upload and file storage are not implemented.
- **Impact:** Users can register that a file exists but cannot upload/download it.
- **Severity:** Medium (feature limitation) · **Priority:** Medium
- **Status:** Known limitation, documented in README. Planned: multipart upload to
  object storage.

### OBS-02 — Schema applied with `prisma db push`, no migrations folder
- **Area:** Database / deployment
- **Observation:** The Docker image runs `prisma db push` on boot; no committed
  Prisma migrations exist.
- **Impact:** Fine for a portfolio demo; a production system needs
  `prisma migrate deploy` with versioned migrations for safe schema evolution.
- **Severity:** Low · **Priority:** Medium · **Status:** Known limitation.

### OBS-03 — Search case sensitivity differs by database
- **Area:** Ticket/asset search
- **Observation:** Search uses Prisma `contains` without `mode:"insensitive"`
  (unsupported on SQLite). Result: case-insensitive for ASCII on SQLite,
  case-sensitive on PostgreSQL.
- **Impact:** Same query can return different results between local demo and
  production. TC-SEARCH-02 must be executed on PostgreSQL to confirm behaviour.
- **Severity:** Low · **Priority:** Low · **Status:** Known limitation.

### OBS-04 — Demo mode data lives in browser localStorage
- **Area:** Frontend demo mode (Vercel)
- **Observation:** When the backend is unreachable or demo mode is forced, the
  frontend implements the API contract in-browser; data persists only in that
  browser's localStorage and is not shared between users/devices.
- **Impact:** Demo only — clearly banner-labelled in the UI. Real multi-user use
  requires the hosted backend.
- **Severity:** Low · **Priority:** Low · **Status:** By design, documented.

### OBS-05 — Unverified areas (testing gaps, not defects)
- Frontend in a real browser; frontend against the live backend end-to-end.
- PostgreSQL runtime (only client generation + typecheck verified).
- Docker build and Render/Vercel deployment.
- **Status:** Open — covered by Not Executed cases in Manual-Test-Cases.md and
  the UAT plan in UAT-Report.md.

---

## Defect log
| Bug ID | Title | Severity | Priority | Status |
|---|---|---|---|---|
| — | No defects found in the executed manual cycle | — | — | — |
