# HelpDesk Pro — Test Scenarios

Grouped by module. Each scenario maps to one or more cases in Manual-Test-Cases.md.

## Authentication (AUTH)
1. Login succeeds for each role (Admin, Agent, Employee) with seeded accounts.
2. Login fails with wrong password / unknown email — generic 401, no field hint.
3. Session works via httpOnly cookie and via Bearer token (`GET /api/auth/me`).
4. Registration creates an EMPLOYEE account; duplicate email is rejected.
5. Password validation: minimum 8 characters (boundary 7 vs 8).
6. Logout invalidates the session cookie.
7. Profile name update; password change with correct/incorrect current password.
8. Unauthenticated request to a protected route returns 401.

## Roles & permissions (RBAC)
9. Employee sees only own tickets; agent sees assigned + unassigned queue; admin sees all.
10. Employee cannot assign tickets (403); agent/admin can.
11. Internal comments are hidden from employees; only agent/admin can create them.
12. Only assignee or admin can resolve/close; employee creator can reopen.
13. Invisible ticket returns 404 (existence not leaked).
14. Only admin manages users/roles; admin cannot demote/deactivate own account.
15. Employee cannot create/edit/delete assets; agent can create/edit; admin can delete.

## Ticket management (TICKET)
16. Create ticket — unique code HD-#### generated, SLA deadlines set from policy.
17. Edit ticket fields; priority change recorded in history.
18. Status flow Open → In Progress → Pending → Resolved → Closed; reopen Resolved → Open.
19. Delete ticket: admin anytime; creator only while OPEN.
20. Ticket detail shows comments, attachments, history timeline.
21. Validation: title 3–200 chars, description 3–5000 chars (boundaries).

## Comments & attachments (COMMENT)
22. Public comment by creator/agent; notification created for the other party.
23. Internal note by agent; employee never sees it and is not notified.
24. Attachment metadata added to a ticket and listed in detail.

## IT assets (ASSET)
25. Register asset with unique code AST-### and unique serial number.
26. Assign available asset → status ASSIGNED + assignment history row.
27. Assign already-assigned asset → 409 conflict.
28. Return asset → status AVAILABLE, assignment closed with returnedAt.
29. Asset search/filter by category and status.

## Search, filter, sort, pagination (SEARCH)
30. Ticket search by keyword; filter by status/priority/category/assignee.
31. Sort by priority orders CRITICAL first (severity, not alphabetical).
32. Pagination page/pageSize boundaries (1, 100, 101, 0).
33. CSV export respects filters and role visibility, no pagination.

## Dashboard & analytics (DASH)
34. Admin dashboard totals match seeded data; overdue and critical counts correct.
35. Employee dashboard scoped to own tickets only.
36. Average resolution time computed from resolved tickets.
37. Workload per agent; recent activity feed.

## Notifications & activity (NOTIF)
38. Assignment/status/comment create notifications for relevant users, never the actor.
39. Mark one notification read; mark all read; unread count updates.
40. Activity log records every mutation (admin/agent only).

## SLA (SLA)
41. Deadlines per priority: Critical 1h/8h, High 4h/24h, Medium 8h/72h, Low 24h/120h.
42. Overdue = past resolution deadline and not resolved/closed.
43. First agent/admin comment sets firstResponseAt; resolve sets resolvedAt.

## API quality (API)
44. Health endpoint responds.
45. Error shape is consistently `{error:{code,message}}` with correct HTTP codes.
