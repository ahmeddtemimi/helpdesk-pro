# HelpDesk Pro — Manual Test Cases

**Execution honesty note:** Status is **Pass** only where the behaviour was actually
observed during the manual API verification cycle (backend on SQLite, curl).
All other cases are **Not Executed** — written and ready, awaiting the browser/UAT cycle.
Actual Result is filled only for executed cases.

Demo accounts: admin@helpdesk.local/Admin123! · agent@helpdesk.local/Agent123! ·
employee@helpdesk.local/Employee123! (plus agent2/employee2). Seed: 14 tickets, 10 assets.

## AUTH

| ID | Scenario | Preconditions | Steps | Test Data | Expected Result | Actual Result | Status | Comments |
|---|---|---|---|---|---|---|---|---|
| TC-AUTH-01 | Login succeeds for each role | Seeded DB | POST /api/auth/login for admin, agent, employee | admin@helpdesk.local/Admin123! etc. | 200 with {user,token}, correct role each | 200 for all three roles with correct role in user object | Pass | Manual curl cycle, SQLite |
| TC-AUTH-02 | Login with wrong password | Seeded DB | POST /api/auth/login with bad password | employee@helpdesk.local / WrongPass1 | 401 generic 'Invalid email or password' | 401 with generic message, no field hint | Pass | Negative test |
| TC-AUTH-03 | Session via cookie and Bearer | Logged in | GET /api/auth/me with cookie, then with Bearer token | token from TC-AUTH-01 | 200 {user} both ways | 200 both ways, same user | Pass |  |
| TC-AUTH-04 | Register new employee | — | POST /api/auth/register | name, new email, password >=8 | 201, role EMPLOYEE | — | Not Executed | Planned browser/API cycle |
| TC-AUTH-05 | Register duplicate email | Existing user | POST /api/auth/register with seeded email | employee@helpdesk.local | 409/422, account not duplicated | — | Not Executed | Negative test |
| TC-AUTH-06 | Password boundary 7 vs 8 chars | — | Register with 7-char then 8-char password | 'Abc123!' (7) / 'Abc123!x' (8) | 7 rejected 422; 8 accepted | — | Not Executed | Boundary value analysis |
| TC-AUTH-07 | Logout clears session | Logged in | POST /api/auth/logout then GET /me with cookie | — | 200 {ok:true}; /me then 401 | — | Not Executed |  |
| TC-AUTH-08 | Change password | Logged in | POST change-password wrong current, then correct | currentPassword, newPassword >=8 | Wrong: 401; correct: 200, old password no longer works | — | Not Executed |  |
| TC-AUTH-09 | Unauthenticated protected route | No token | GET /api/tickets without auth | — | 401 | — | Not Executed | Negative test |
## RBAC

| ID | Scenario | Preconditions | Steps | Test Data | Expected Result | Actual Result | Status | Comments |
|---|---|---|---|---|---|---|---|---|
| TC-RBAC-01 | Ticket visibility per role | Seeded 14 tickets + 1 created | GET /api/tickets as employee, agent, admin | pageSize=100 | Employee own only; agent assigned+queue; admin all | Totals: employee 8, agent 11, admin 15 | Pass | After TC-TICKET-01 creation |
| TC-RBAC-02 | Employee cannot assign ticket | Employee logged in, own ticket | PATCH ticket with assigneeId | assigneeId=agent id | 403 Forbidden | 403 returned, ticket unchanged | Pass | Negative test |
| TC-RBAC-03 | Internal comment hidden from employee | Ticket with internal note | GET ticket detail as employee creator | seeded internal comment | Internal comment absent from response | Absent; public comments present | Pass |  |
| TC-RBAC-04 | Invisible ticket returns 404 | Employee2's ticket | GET detail as employee1 | other employee ticket id | 404 (existence not leaked) | — | Not Executed |  |
| TC-RBAC-05 | Admin manages user roles | Admin logged in | PATCH /api/users/:id role EMPLOYEE->AGENT | user id | 200, role updated, activity logged | — | Not Executed |  |
| TC-RBAC-06 | Admin cannot demote self | Admin logged in | PATCH own user role to EMPLOYEE | own id | Rejected 400/403 | — | Not Executed | Negative test |
| TC-RBAC-07 | Employee cannot create asset | Employee logged in | POST /api/assets | valid asset body | 403 | — | Not Executed |  |
## TICKET

| ID | Scenario | Preconditions | Steps | Test Data | Expected Result | Actual Result | Status | Comments |
|---|---|---|---|---|---|---|---|---|
| TC-TICKET-01 | Create ticket with SLA deadlines | Employee logged in | POST /api/tickets | title, description, category, priority | 201, code HD-#### next in sequence, slaResponseDue/slaResolutionDue per policy | 201, code HD-1015, SLA deadlines correct for its priority | Pass |  |
| TC-TICKET-02 | Edit ticket title/priority | Own ticket OPEN | PATCH title and priority | new title, HIGH | 200, fields updated, history entry | — | Not Executed |  |
| TC-TICKET-03 | Assign ticket as agent | Agent, unassigned ticket | PATCH assigneeId=self | agent id | 200, assignee set, notification to creator | — | Not Executed | Notification part unverified |
| TC-TICKET-04 | Resolve gating | Ticket assigned to agent | Employee creator tries RESOLVED; assignee resolves | status=RESOLVED | Creator blocked; assignee 200, resolvedAt set | Gating enforced as expected; assignee resolve succeeded | Pass |  |
| TC-TICKET-05 | Employee reopens resolved ticket | Own ticket RESOLVED | PATCH status=OPEN as creator | status=OPEN | 200, resolvedAt cleared, history kept | Reopen succeeded, history preserved | Pass |  |
| TC-TICKET-06 | Delete ticket rules | OPEN ticket + IN_PROGRESS ticket | Creator deletes OPEN; creator tries IN_PROGRESS; admin deletes | — | OPEN delete 200; IN_PROGRESS blocked; admin 200 | — | Not Executed |  |
| TC-TICKET-07 | Title length boundaries | Employee logged in | Create with title 2, 3, 200, 201 chars | generated strings | 2 and 201 rejected 422; 3 and 200 accepted | — | Not Executed | Boundary value analysis |
| TC-TICKET-08 | Invalid category/priority enum | Employee logged in | POST ticket category=WRONG | category 'WRONG' | 422 validation error | — | Not Executed | Equivalence partitioning, invalid class |
| TC-TICKET-09 | Ticket detail completeness | Seeded ticket with comments | GET /api/tickets/:id as admin | HD-1001 id | Ticket + comments + attachments + history arrays | — | Not Executed | Partially covered by TC-RBAC-03 |
## COMMENT

| ID | Scenario | Preconditions | Steps | Test Data | Expected Result | Actual Result | Status | Comments |
|---|---|---|---|---|---|---|---|---|
| TC-COMMENT-01 | Public comment + notification | Ticket, agent logged in | POST comment; check creator notifications | body text | 201 comment; creator notified | — | Not Executed |  |
| TC-COMMENT-02 | Employee cannot post internal note | Employee, own ticket | POST comment isInternal=true | body, isInternal true | 403 or forced public per rules | — | Not Executed | Negative test |
| TC-COMMENT-03 | Attachment metadata | Ticket exists | POST attachments metadata; GET detail | fileName, mimeType, sizeBytes, storageUrl | 201; listed in detail attachments | — | Not Executed | Metadata only, see OBS-01 |
## ASSET

| ID | Scenario | Preconditions | Steps | Test Data | Expected Result | Actual Result | Status | Comments |
|---|---|---|---|---|---|---|---|---|
| TC-ASSET-01 | Assign and return asset | AVAILABLE asset, agent logged in | POST assign userId; POST return | AST-006 iPhone 14 | Assign: ASSIGNED + history; return: AVAILABLE, returnedAt set | Assign and return both succeeded with history updated | Pass |  |
| TC-ASSET-02 | Assign already-assigned asset | ASSIGNED asset | POST assign again | AST-001 | 409 conflict | 409 returned | Pass | Negative test |
| TC-ASSET-03 | Create asset unique serial | Agent logged in | POST asset; POST duplicate serial | serialNumber duplicate | First 201 AST-###; duplicate rejected | — | Not Executed |  |
| TC-ASSET-04 | Asset search/filter | Seeded 10 assets | GET assets?category=LAPTOP&status=ASSIGNED | filters | Only matching assets, correct total | — | Not Executed |  |
| TC-ASSET-05 | Delete asset admin only | Agent + admin | DELETE as agent; DELETE as admin | asset id | Agent 403; admin 200 | — | Not Executed |  |
## SEARCH

| ID | Scenario | Preconditions | Steps | Test Data | Expected Result | Actual Result | Status | Comments |
|---|---|---|---|---|---|---|---|---|
| TC-SEARCH-01 | Sort by priority severity order | Seeded tickets | GET tickets?sort=priority&order=asc | pageSize=100 | CRITICAL first, then HIGH, MEDIUM, LOW | Severity order correct (not alphabetical) | Pass |  |
| TC-SEARCH-02 | Search keyword + status filter | Seeded tickets | GET tickets?search=printer&status=OPEN | search term | Only matching OPEN tickets | — | Not Executed | Case sensitivity: see OBS-03 |
| TC-SEARCH-03 | Pagination boundaries | Seeded tickets | pageSize 0, 1, 100, 101; page beyond end | query params | 0/101 rejected or clamped per validation; totals consistent | — | Not Executed | Boundary value analysis |
| TC-SEARCH-04 | CSV export scoped per role | Seeded + created ticket | GET export.csv as employee and admin | — | CSV rows match each role's visibility | Employee CSV scoped to own; admin CSV complete | Pass |  |
## DASH

| ID | Scenario | Preconditions | Steps | Test Data | Expected Result | Actual Result | Status | Comments |
|---|---|---|---|---|---|---|---|---|
| TC-DASH-01 | Admin dashboard aggregates | Seeded + 1 created ticket | GET /api/dashboard/stats as admin | — | Totals/byCategory/byPriority/overdue/avgResolution correct | Total 15, overdue 4, avg resolution 17.67h | Pass | Real aggregates, not hardcoded |
| TC-DASH-02 | Employee dashboard scoped | Employee logged in | GET stats as employee | — | Counts reflect own tickets only | Scoped correctly | Pass |  |
| TC-DASH-03 | Agent workload | Seeded assignments | GET stats as admin, inspect workload | — | Per-agent open ticket counts correct | — | Not Executed |  |
## NOTIF

| ID | Scenario | Preconditions | Steps | Test Data | Expected Result | Actual Result | Status | Comments |
|---|---|---|---|---|---|---|---|---|
| TC-NOTIF-01 | Mark all notifications read | User with unread notifications | POST read-all; GET notifications | — | 200; unread=0 | Unread cleared to 0 | Pass |  |
| TC-NOTIF-02 | Mark single notification read | Unread notification | PATCH /:id/read | notification id | 200; unread decremented | — | Not Executed |  |
| TC-NOTIF-03 | Activity log admin/agent only | Mutations performed | GET /api/activity as agent and employee | limit=20 | Agent 200 with entries; employee 403 | — | Not Executed |  |
## SLA

| ID | Scenario | Preconditions | Steps | Test Data | Expected Result | Actual Result | Status | Comments |
|---|---|---|---|---|---|---|---|---|
| TC-SLA-01 | SLA deadlines per priority | Policies seeded | Create CRITICAL and LOW tickets, compare dues | priorities CRITICAL/LOW | Critical +1h/+8h; Low +24h/+120h | — | Not Executed | Single-priority case verified in TC-TICKET-01 |
| TC-SLA-02 | Overdue calculation | Seeded overdue tickets | GET dashboard overdue; resolve one overdue ticket | — | Overdue excludes resolved/closed | Overdue=4 in admin stats consistent with seed | Pass | Via TC-DASH-01 |
| TC-SLA-03 | First response timestamp | New ticket, agent comments | POST agent comment; GET detail | comment body | firstResponseAt set once | — | Not Executed |  |
## API

| ID | Scenario | Preconditions | Steps | Test Data | Expected Result | Actual Result | Status | Comments |
|---|---|---|---|---|---|---|---|---|
| TC-API-01 | Health endpoint | Backend running | GET /health | — | 200 {ok:true} | 200 {ok:true} | Pass | Smoke test |
| TC-API-02 | Consistent error shape | Any error case | Trigger 401/403/404/422, inspect bodies | — | All {error:{code,message}} | — | Not Executed | Shapes seen in passing negative cases; full sweep not executed |

**Totals: 48 cases — 18 Pass, 30 Not Executed, 0 Fail, 0 Blocked.**
