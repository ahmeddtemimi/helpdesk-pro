# HelpDesk Pro — System Architecture (Phase 1)

## Overview
IT help desk SaaS for SMEs: tickets, IT assets, SLA tracking, notifications,
activity logs, role-based dashboards. Roles: Administrator, Support Agent, Employee.
Manual QA only — no automated testing frameworks anywhere in this project.

## Stack
- Frontend: Next.js (App Router) + React + TypeScript + Tailwind CSS.
  shadcn/ui-style components built locally (button/card/table/badge) to keep the
  repo dependency-light and explainable in interviews.
- Backend: Node.js + Express REST API, layered routes → controllers → services.
- Database: PostgreSQL via Prisma ORM (migrations + seed). SQLite fallback for
  zero-setup local demo, documented honestly.
- Auth: JWT (httpOnly cookie + Bearer support), bcrypt password hashing, RBAC middleware.
- Deployment: Vercel (frontend, demo mode fallback like ecommerce-api),
  Render (backend Docker), GitHub Actions CI build check only.

## Architecture
```
Browser ── Next.js frontend (Vercel)
              │ REST/JSON, JWT
           Express API (Render / Docker)
              │ Prisma
           PostgreSQL
```
Cross-cutting: zod validation, centralized error handler {error:{code,message}},
auth + authorize(role) middleware, activity-log service writing on every mutation,
notification service, SLA computed from policy per priority.

## Database schema (Prisma models)
- User(id, name, email unique, passwordHash, role ADMIN|AGENT|EMPLOYEE, isActive, timestamps)
- Ticket(id, code HD-1001 unique, title, description, category, priority, status,
  creatorId→User, assigneeId→User?, assetId→Asset?, firstResponseAt, resolvedAt,
  slaResponseDue, slaResolutionDue, timestamps; indexes status/priority/assignee/creator)
- Comment(id, ticketId, authorId, body, isInternal, createdAt)
- Attachment(id, ticketId, uploaderId, fileName, mimeType, sizeBytes, storageUrl, createdAt)
  — metadata + URL; binary upload via multipart to local disk in dev, documented limitation.
- Asset(id, code AST-001 unique, name, category, brand, model, serialNumber unique,
  purchaseDate, warrantyExpiry, status AVAILABLE|ASSIGNED|MAINTENANCE|RETIRED,
  assignedToId→User?, notes, timestamps)
- AssetAssignment(id, assetId, userId, assignedAt, returnedAt, note)
- Notification(id, userId, type, title, body, ticketId?, isRead, createdAt)
- ActivityLog(id, actorId, action, entityType, entityId, details JSON, createdAt)
- SlaPolicy(id, priority unique, responseHours, resolutionHours)

## Business rules
- Employees see/modify only their own tickets; agents see assigned + unassigned queue;
  admins see all. Internal comments hidden from employees.
- Only admin/agent assign tickets; only assignee or admin resolve/close;
  employee can reopen a resolved ticket within the flow (status back to Open, history kept).
- SLA deadlines set at creation from policy; overdue = now > due and not resolved/closed.
- Every mutation writes ActivityLog; assignment/status/comment create Notifications.
- Assets: assigning sets status ASSIGNED + AssetAssignment row; return closes it.

## Screens
Login/Register · Role dashboard (KPIs, charts, workload, recent activity) ·
Tickets list (search/filter/sort/paginate, CSV export) · Ticket detail
(comments, attachments, history timeline, SLA badge) · New ticket ·
Assets list/detail · Users (admin) · Notifications · Profile/settings · Dark/light.

## Folder structure
```
helpdesk-pro/
  frontend/   Next.js app (src/app, src/components, src/lib)
  backend/    Express API (src/routes, controllers, services, middleware, prisma/)
  qa-documentation/  Test-Plan, Scenarios, Manual-Test-Cases, Bug-Reports,
                     Regression checklist, UAT, Test-Execution-Report
  docs/       architecture, API reference
  docker-compose.yml, README.md, .env.example
```

## Roadmap status
Phase 1 requirements/architecture — this document.
Phase 2 UI/UX + DB modeling → Prisma schema + seed.
Phase 3 backend REST API. Phase 4 frontend. Phase 5 auth/RBAC (built into 3–4, verified).
Phase 6 tickets + assets. Phase 7 dashboard/SLA/notifications/logs/CSV/themes.
Phase 8 manual QA documentation (honest: cases written from real behaviour;
execution results only where actually verified by running the API locally).
Phase 9 Docker + deployment config. Phase 10 README + GitHub.
