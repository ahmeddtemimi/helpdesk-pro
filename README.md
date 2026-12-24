# HelpDesk Pro — IT Help Desk Management Platform

A full-stack IT support management platform for small and medium-sized companies:
support tickets with SLA tracking, IT asset management, role-based dashboards,
notifications, and a full audit trail — plus a manual QA documentation set
showing how the application was tested by hand.

> **Honesty note:** this is a portfolio project. The backend was run locally
> (SQLite) and verified manually with curl — login for all three roles, ticket
> creation/assignment/comments, internal-comment privacy, dashboard aggregates,
> asset assign/return, notifications, and CSV export. The frontend typechecks
> and builds cleanly and ships with a clearly-labelled in-browser demo mode for
> the Vercel deployment. **No automated testing frameworks are used anywhere** —
> all QA is manual, documented in [`qa-documentation/`](qa-documentation/).

## Business problem

Small companies run IT support from inboxes and spreadsheets: requests get
lost, nobody knows who owns a problem, equipment is untracked, and there is no
visibility into response times. HelpDesk Pro gives employees one place to ask
for help, technicians a queue with priorities and deadlines, and managers real
numbers on support performance.

## Main features

- **Authentication & RBAC** — JWT (httpOnly cookie + Bearer), bcrypt hashing,
  three roles: Administrator, Support Agent, Employee. Employees see only
  their own tickets; agents see their assignments plus the unassigned queue;
  admins see everything.
- **Ticket management** — create/edit/assign, categories (Hardware, Software,
  Network, Account & Access, Printers, Other), priorities (Low → Critical,
  critical highlighted), statuses (Open → Closed, with employee reopen),
  public + internal comments (internal notes hidden from employees),
  attachment metadata, full history timeline, search/filter/sort/pagination,
  CSV export.
- **SLA management** — response/resolution deadlines set at creation from a
  per-priority policy (Critical 1h/8h, High 4h/24h, Medium 8h/72h, Low
  24h/120h); overdue tickets flagged in list, detail, and dashboard.
- **IT asset management** — equipment register (laptops, desktops, monitors,
  printers, phones, networking, accessories), serial numbers, warranty dates,
  assign/return workflow with complete assignment history.
- **Dashboard & analytics** — KPI cards (total/open/in-progress/resolved/
  critical/overdue, average resolution time), tickets by category and
  priority charts, technician workload, recent activity — all computed from
  the database and scoped to the viewer's role.
- **Notifications & activity logs** — in-app notifications on assignment,
  status change, and comments; every mutation written to an audit log.
- **UX** — sidebar SaaS layout, dark/light themes, loading skeletons, empty
  states, toasts, confirmation dialogs, responsive/mobile layout.

## Tech stack

| Layer | Technology |
| --- | --- |
| Frontend | Next.js (App Router), React, TypeScript, Tailwind CSS, shadcn-style local components |
| Backend | Node.js, Express, TypeScript, layered routes → controllers → services |
| Database | PostgreSQL via Prisma ORM (SQLite fallback for zero-setup local demo) |
| Auth | JWT, bcrypt, role-based authorization middleware, zod validation |
| Tooling | Docker Compose, GitHub Actions CI (build/typecheck), Vercel + Render deployment |

## Architecture

```mermaid
flowchart LR
    subgraph Client
        FE[Next.js frontend<br/>Vercel · demo-mode fallback]
    end
    subgraph Server
        API[Express REST API<br/>Render / Docker]
        AUTH[JWT auth + RBAC middleware]
        SVC[Services: SLA · notifications · activity log]
    end
    DB[(PostgreSQL<br/>Prisma ORM)]
    FE -->|REST / JSON| API
    API --> AUTH
    API --> SVC
    API --> DB
```

## Database ER diagram

```mermaid
erDiagram
    User ||--o{ Ticket : creates
    User ||--o{ Ticket : "assigned to"
    User ||--o{ Comment : writes
    User ||--o{ Asset : "assigned to"
    User ||--o{ AssetAssignment : receives
    User ||--o{ Notification : receives
    User ||--o{ ActivityLog : acts
    Ticket ||--o{ Comment : has
    Ticket ||--o{ Attachment : has
    Asset ||--o{ AssetAssignment : history
    Asset ||--o{ Ticket : "related to"
    SlaPolicy {
        string priority
        int responseHours
        int resolutionHours
    }
```

Full schema: [`backend/prisma/schema.prisma`](backend/prisma/schema.prisma).
Design decisions: [`docs/architecture.md`](docs/architecture.md) ·
API contract: [`docs/api-contract.md`](docs/api-contract.md).

## Screenshots

_Screenshots to be added after the live deployment is verified — placeholder
section, intentionally not filled with mock images._

## Demo accounts

| Role | Email | Password |
| --- | --- | --- |
| Administrator | `admin@helpdesk.local` | `Admin123!` |
| Support Agent | `agent@helpdesk.local` | `Agent123!` |
| Employee | `employee@helpdesk.local` | `Employee123!` |

## Installation

### Option A — Docker (PostgreSQL + backend)

```bash
docker compose up --build        # API on http://localhost:5001
cd frontend && npm install && npm run dev   # http://localhost:3001
```

### Option B — local backend with SQLite (zero setup)

```bash
cd backend
npm install
cp .env.example .env             # set DATABASE_URL=file:./dev.db
npm run db:push:sqlite
npm run seed:sqlite
npm run dev:sqlite               # http://localhost:5001
```

### Option C — local backend with PostgreSQL

```bash
cd backend
npm install
cp .env.example .env             # set DATABASE_URL=postgresql://...
npm run db:push && npm run seed
npm run dev
```

### Frontend only (demo mode, no backend)

```bash
cd frontend
npm install
NEXT_PUBLIC_DEMO_MODE=true npm run dev
```

Demo mode runs the full UI against seeded in-browser data (localStorage) with
an honest "Demo mode" banner — this is what the Vercel deployment uses.

## Environment configuration

Backend (`backend/.env`): `DATABASE_URL`, `JWT_SECRET`, `PORT` (5001),
`CLIENT_ORIGIN` (comma-separated CORS allowlist).
Frontend: `NEXT_PUBLIC_API_URL` (default `http://localhost:5001`),
`NEXT_PUBLIC_DEMO_MODE` (`true` forces demo mode).
See the `.env.example` files — no real credentials are committed.

## API documentation

REST under `/api`, JSON, errors as `{error:{code,message}}`. Highlights:

| Area | Endpoints |
| --- | --- |
| Auth | `POST /auth/register` · `POST /auth/login` · `GET /auth/me` · `PATCH /auth/profile` · `POST /auth/change-password` |
| Tickets | `GET/POST /tickets` · `GET/PATCH/DELETE /tickets/:id` · `POST /tickets/:id/comments` · `POST /tickets/:id/attachments` · `GET /tickets/export.csv` |
| Assets | `GET/POST /assets` · `GET/PATCH/DELETE /assets/:id` · `POST /assets/:id/assign` · `POST /assets/:id/return` |
| Users | `GET /users` · `PATCH /users/:id` (admin) |
| Insights | `GET /dashboard/stats` · `GET /notifications` · `GET /activity` |

Complete contract with request/response shapes:
[`docs/api-contract.md`](docs/api-contract.md).

## Manual QA documentation

All testing is manual — no Jest/Cypress/Playwright/Selenium anywhere.
The [`qa-documentation/`](qa-documentation/) folder contains the test plan,
scenarios, structured manual test cases, bug reports, regression checklist,
UAT report, and test execution report. Results are recorded only for checks
actually performed.

## Known limitations

- Attachments are metadata + URL records; binary upload storage (S3 etc.) is
  not wired up.
- Schema is applied with `prisma db push` in Docker instead of versioned
  migrations.
- Search is case-insensitive on SQLite, case-sensitive on PostgreSQL
  (Prisma `contains` behaviour).
- Demo mode stores seeded data (including demo passwords) in localStorage —
  demo only; the real backend hashes with bcrypt.
- Free-tier backend hosting sleeps when idle; first request may be slow.

## Future improvements

- Binary attachment uploads to object storage
- Email notifications and password-reset flow
- SLA breach escalation rules and business-hours calendars
- Knowledge-base articles linked to ticket categories
- Versioned Prisma migrations and a staging environment

## Author

Ahmed Temimi — Junior Full-Stack Developer / Manual QA Analyst, Montréal.
GitHub: [github.com/ahmeddtemimi](https://github.com/ahmeddtemimi)
