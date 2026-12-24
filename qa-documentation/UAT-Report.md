# HelpDesk Pro — UAT Report

**Status: UAT scenarios defined; browser UAT not yet performed by Ahmed.**
The backend behaviours underlying these scenarios were partially verified by
manual API testing (see Test-Execution-Report.md). UAT acceptance requires
executing each scenario in the real UI with the demo accounts and recording
the outcome — that step is still open and is not claimed as done.

Demo accounts: admin@helpdesk.local/Admin123! · agent@helpdesk.local/Agent123! ·
employee@helpdesk.local/Employee123!

## Employee acceptance scenarios
| ID | Scenario | Expected outcome | API-level evidence | UAT status |
|---|---|---|---|---|
| UAT-E1 | Employee logs in and sees only own tickets | Ticket list and dashboard scoped to own tickets | Verified (TC-RBAC-01, TC-DASH-02) | Not Executed in browser |
| UAT-E2 | Employee creates a ticket (e.g. printer issue) | Ticket appears with HD code, SLA badge, status Open | Verified creation + SLA (TC-TICKET-01) | Not Executed in browser |
| UAT-E3 | Employee comments and follows status changes | Public comments visible; internal notes never shown | Internal hiding verified (TC-RBAC-03) | Not Executed in browser |
| UAT-E4 | Employee reopens a resolved ticket | Status back to Open, history preserved | Verified (TC-TICKET-05) | Not Executed in browser |
| UAT-E5 | Employee receives notifications on status change | Bell shows unread; mark-all clears | Read-all verified (TC-NOTIF-01); creation flow pending | Not Executed in browser |

## Support Agent acceptance scenarios
| ID | Scenario | Expected outcome | API-level evidence | UAT status |
|---|---|---|---|---|
| UAT-A1 | Agent sees assigned tickets + unassigned queue | Queue visible, other agents' tickets hidden | Verified totals (TC-RBAC-01) | Not Executed in browser |
| UAT-A2 | Agent assigns a ticket to self and starts work | Assignee set, status In Progress, creator notified | Assignment gating verified; notification pending (TC-TICKET-03) | Not Executed in browser |
| UAT-A3 | Agent adds internal note | Note visible to staff only | Hiding verified (TC-RBAC-03) | Not Executed in browser |
| UAT-A4 | Agent resolves assigned ticket | Resolved with resolvedAt; employee can reopen | Verified (TC-TICKET-04/05) | Not Executed in browser |
| UAT-A5 | Agent assigns/returns equipment | Asset status and history update; conflict on double-assign | Verified incl. 409 (TC-ASSET-01/02) | Not Executed in browser |

## Administrator acceptance scenarios
| ID | Scenario | Expected outcome | API-level evidence | UAT status |
|---|---|---|---|---|
| UAT-AD1 | Admin dashboard shows company-wide KPIs | Totals, overdue, critical, avg resolution, workload | Aggregates verified (TC-DASH-01); workload pending | Not Executed in browser |
| UAT-AD2 | Admin manages users and roles | Role change takes effect; cannot demote self | Not yet executed (TC-RBAC-05/06) | Not Executed |
| UAT-AD3 | Admin exports tickets to CSV | CSV matches filters and full visibility | Verified scope (TC-SEARCH-04) | Not Executed in browser |
| UAT-AD4 | Admin reviews activity log | Every mutation recorded with actor | Not yet executed (TC-NOTIF-03) | Not Executed |

## Acceptance criteria
- All UAT scenarios executed in browser by Ahmed with demo accounts.
- No Critical/High defects open; observations in Bug-Reports.md accepted or scheduled.
- **Current verdict: NOT YET ACCEPTED — pending browser UAT.** Backend API
  behaviour for the core flows is verified; UI acceptance remains open.
