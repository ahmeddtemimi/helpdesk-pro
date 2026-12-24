# HelpDesk Pro — Shared API Contract (phases 2–7)

Base URL: `http://localhost:5001` (backend), all routes under `/api`.
Auth: JWT in httpOnly cookie `token` AND/OR `Authorization: Bearer <token>`.
Errors: `{ "error": { "code": string, "message": string, "details"?: any } }`.
Roles: `ADMIN | AGENT | EMPLOYEE`.
Enums: category `HARDWARE|SOFTWARE|NETWORK|ACCOUNT_ACCESS|PRINTERS|OTHER`;
priority `LOW|MEDIUM|HIGH|CRITICAL`; status `OPEN|IN_PROGRESS|PENDING|RESOLVED|CLOSED`;
assetCategory `LAPTOP|DESKTOP|MONITOR|PRINTER|SMARTPHONE|NETWORKING|ACCESSORY`;
assetStatus `AVAILABLE|ASSIGNED|MAINTENANCE|RETIRED`.

## Auth
- POST /api/auth/register {name,email,password} → 201 {user, token} (role EMPLOYEE)
- POST /api/auth/login {email,password} → 200 {user, token}; 401 generic
- POST /api/auth/logout → 200 {ok:true}
- GET /api/auth/me → {user}
- PATCH /api/auth/profile {name} → {user}
- POST /api/auth/change-password {currentPassword,newPassword} → {ok:true}
user = {id,name,email,role,isActive,createdAt}

## Users (ADMIN only except list for assign pickers: ADMIN|AGENT)
- GET /api/users?role=&search= → {items:[user]}
- PATCH /api/users/:id {role?,isActive?,name?} → {user}

## Tickets
ticket = {id,code,title,description,category,priority,status,creator:{id,name,email},
assignee:{id,name,email}|null,assetId,firstResponseAt,resolvedAt,slaResponseDue,
slaResolutionDue,createdAt,updatedAt,commentCount}
- GET /api/tickets?search=&status=&priority=&category=&assigneeId=&sort=createdAt|priority|status&order=asc|desc&page=1&pageSize=10
  → {items:[ticket],total,page,pageSize,totalPages} (visibility per role)
- POST /api/tickets {title,description,category,priority,assetId?} → 201 {ticket}
- GET /api/tickets/:id → {ticket, comments:[{id,author:{id,name,role},body,isInternal,createdAt}],
  attachments:[{id,fileName,mimeType,sizeBytes,storageUrl,uploader:{id,name},createdAt}],
  history:[{id,action,details,actor:{id,name},createdAt}]}
- PATCH /api/tickets/:id {title?,description?,category?,priority?,status?,assigneeId?} → {ticket}
- DELETE /api/tickets/:id (ADMIN, or creator if OPEN) → {ok:true}
- POST /api/tickets/:id/comments {body,isInternal?} → 201 {comment}
- POST /api/tickets/:id/attachments {fileName,mimeType,sizeBytes,storageUrl} → 201 {attachment}
- GET /api/tickets/export.csv (same filters, no pagination) → text/csv

## Assets
asset = {id,code,name,category,brand,model,serialNumber,purchaseDate,warrantyExpiry,
status,assignedTo:{id,name,email}|null,notes,createdAt,updatedAt}
- GET /api/assets?search=&category=&status=&page=&pageSize= → {items,total,page,pageSize,totalPages}
- POST /api/assets (ADMIN|AGENT) → 201 {asset}
- GET /api/assets/:id → {asset, assignments:[{id,user:{id,name},assignedAt,returnedAt,note}]}
- PATCH /api/assets/:id (ADMIN|AGENT) → {asset}
- DELETE /api/assets/:id (ADMIN) → {ok:true}
- POST /api/assets/:id/assign {userId,note?} (ADMIN|AGENT) → {asset}
- POST /api/assets/:id/return {note?} (ADMIN|AGENT) → {asset}

## Dashboard / notifications / activity
- GET /api/dashboard/stats → {total,open,inProgress,pending,resolved,closed,critical,overdue,
  avgResolutionHours,byCategory:{HARDWARE:n,...},byPriority:{LOW:n,...},
  workload:[{agent:{id,name},openTickets}],recentActivity:[{id,action,details,actor:{id,name},createdAt}]}
  (scoped: employee sees own tickets, agent assigned+queue, admin all)
- GET /api/notifications → {items:[{id,type,title,body,ticketId,isRead,createdAt}],unread}
- PATCH /api/notifications/:id/read → {ok:true}
- POST /api/notifications/read-all → {ok:true}
- GET /api/activity?limit=20 (ADMIN|AGENT) → {items:[...]}
- GET /health → {ok:true}
