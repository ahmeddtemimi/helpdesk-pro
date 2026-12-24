# HelpDesk Pro — Regression Testing Checklist

Run the smoke set after every deployment or significant change; run the full
regression set before a release. IDs map to Manual-Test-Cases.md.
Record date, tester, environment, and result per run — do not pre-tick.

## Smoke checklist (≈10 minutes)
- [ ] TC-API-01 — `GET /health` returns 200
- [ ] TC-AUTH-01 — Login works for Admin, Agent, Employee
- [ ] TC-AUTH-02 — Wrong password rejected with generic 401
- [ ] TC-RBAC-01 — Ticket visibility totals correct per role
- [ ] TC-TICKET-01 — Create ticket, code + SLA deadlines correct
- [ ] TC-DASH-01 — Admin dashboard aggregates load and match data
- [ ] TC-ASSET-01 — Assign and return an asset
- [ ] TC-NOTIF-01 — Mark all notifications read

## Full regression checklist
### Authentication & RBAC
- [ ] TC-AUTH-03 cookie + Bearer session · TC-AUTH-04 register · TC-AUTH-05 duplicate email
- [ ] TC-AUTH-06 password boundary · TC-AUTH-07 logout · TC-AUTH-08 change password
- [ ] TC-AUTH-09 unauthenticated 401
- [ ] TC-RBAC-02 employee assign 403 · TC-RBAC-03 internal comment hidden
- [ ] TC-RBAC-04 invisible ticket 404 · TC-RBAC-05 admin role management
- [ ] TC-RBAC-06 admin self-demote blocked · TC-RBAC-07 employee asset create 403

### Tickets, comments, attachments
- [ ] TC-TICKET-02 edit · TC-TICKET-03 assign + notification · TC-TICKET-04 resolve gating
- [ ] TC-TICKET-05 reopen · TC-TICKET-06 delete rules · TC-TICKET-07 title boundaries
- [ ] TC-TICKET-08 invalid enum · TC-TICKET-09 detail completeness
- [ ] TC-COMMENT-01 public comment · TC-COMMENT-02 internal note restriction
- [ ] TC-COMMENT-03 attachment metadata

### Assets
- [ ] TC-ASSET-02 assign conflict 409 · TC-ASSET-03 unique serial
- [ ] TC-ASSET-04 search/filter · TC-ASSET-05 delete permissions

### Search, dashboard, notifications, SLA, API
- [ ] TC-SEARCH-01 priority sort · TC-SEARCH-02 search/filter
- [ ] TC-SEARCH-03 pagination boundaries · TC-SEARCH-04 CSV scope
- [ ] TC-DASH-02 employee scope · TC-DASH-03 workload
- [ ] TC-NOTIF-02 single read · TC-NOTIF-03 activity log permissions
- [ ] TC-SLA-01 deadlines per priority · TC-SLA-02 overdue · TC-SLA-03 first response
- [ ] TC-API-02 error shape consistency

## Sign-off
| Date | Tester | Environment | Smoke | Regression | Defects found | Notes |
|---|---|---|---|---|---|---|
| 2026-12-23 | Manual API cycle (build verification) | Backend SQLite, curl | Pass (executed subset) | Partial — 18/48 cases Pass, 30 Not Executed | None | See Test-Execution-Report.md |
| | | | | | | |
