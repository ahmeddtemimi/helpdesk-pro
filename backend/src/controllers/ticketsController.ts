import { Request, Response } from "express";
import prisma from "../lib/prisma";
import { badRequest, forbidden, notFound } from "../lib/errors";
import {
  serializeActivity,
  serializeAttachment,
  serializeComment,
  serializeTicket,
} from "../lib/serializers";
import {
  PRIORITIES,
  TICKET_CATEGORIES,
  TICKET_STATUSES,
  createAttachmentSchema,
  createCommentSchema,
  createTicketSchema,
  paginationSchema,
  updateTicketSchema,
  type Priority,
} from "../lib/validation";
import type { AuthUser } from "../middleware/auth";
import { logActivity } from "../services/activity";
import { notifyUsers } from "../services/notifications";
import { computeSlaDeadlines } from "../services/sla";

const ticketInclude = {
  creator: { select: { id: true, name: true, email: true } },
  assignee: { select: { id: true, name: true, email: true } },
  _count: { select: { comments: true } },
} as const;

// Visibility rule (architecture): employees see only their own tickets,
// agents see tickets assigned to them plus the unassigned queue,
// admins see everything. Returned as a Prisma `where` fragment.
export function ticketVisibilityWhere(user: AuthUser): any {
  if (user.role === "ADMIN") return {};
  if (user.role === "AGENT") {
    return { OR: [{ assigneeId: user.id }, { assigneeId: null }] };
  }
  return { creatorId: user.id };
}

async function getVisibleTicket(user: AuthUser, ticketId: string): Promise<any> {
  const ticket = await prisma.ticket.findFirst({
    where: { id: ticketId, ...ticketVisibilityWhere(user) },
    include: ticketInclude,
  });
  // 404 (not 403) for tickets outside the caller's visibility, so the API
  // does not confirm that someone else's ticket exists.
  if (!ticket) throw notFound("Ticket not found");
  return ticket;
}

// Next human-readable code: HD-1001, HD-1002, ...
async function nextTicketCode(): Promise<string> {
  const last = await prisma.ticket.findFirst({
    orderBy: { code: "desc" },
    select: { code: true },
  });
  const lastNumber = last ? parseInt(last.code.replace("HD-", ""), 10) : 1000;
  return `HD-${(Number.isNaN(lastNumber) ? 1000 : lastNumber) + 1}`;
}

// Shared filter parsing for the list endpoint and the CSV export.
function parseTicketFilters(req: Request): any {
  const q = req.query as Record<string, string | undefined>;
  const where: any = { ...ticketVisibilityWhere(req.user!) };

  if (q.search) {
    where.AND = [
      {
        OR: [
          { title: { contains: q.search } },
          { description: { contains: q.search } },
          { code: { contains: q.search } },
        ],
      },
    ];
  }
  if (q.status) {
    if (!TICKET_STATUSES.includes(q.status as any)) throw badRequest(`Invalid status: ${q.status}`);
    where.status = q.status;
  }
  if (q.priority) {
    if (!PRIORITIES.includes(q.priority as any)) throw badRequest(`Invalid priority: ${q.priority}`);
    where.priority = q.priority;
  }
  if (q.category) {
    if (!TICKET_CATEGORIES.includes(q.category as any)) throw badRequest(`Invalid category: ${q.category}`);
    where.category = q.category;
  }
  if (q.assigneeId) {
    where.assigneeId = q.assigneeId === "unassigned" ? null : q.assigneeId;
  }
  return where;
}

// GET /api/tickets?search=&status=&priority=&category=&assigneeId=&sort=&order=&page=&pageSize=
export async function listTickets(req: Request, res: Response): Promise<void> {
  const where = parseTicketFilters(req);
  const { page, pageSize } = paginationSchema.parse(req.query);
  const sort = (req.query.sort as string) || "createdAt";
  const order = req.query.order === "asc" ? "asc" : "desc";
  if (!["createdAt", "priority", "status"].includes(sort)) {
    throw badRequest(`Invalid sort: ${sort}`);
  }

  const total = await prisma.ticket.count({ where });

  let items: any[];
  if (sort === "priority") {
    // Priority must sort by severity (CRITICAL first), not alphabetically,
    // so this one sort is done in memory after fetching the filtered set.
    const severity: Record<string, number> = { CRITICAL: 4, HIGH: 3, MEDIUM: 2, LOW: 1 };
    const all = await prisma.ticket.findMany({ where, include: ticketInclude });
    all.sort((a: any, b: any) => {
      const diff = severity[b.priority] - severity[a.priority];
      const byPriority = order === "desc" ? diff : -diff;
      return byPriority !== 0
        ? byPriority
        : new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
    items = all.slice((page - 1) * pageSize, page * pageSize);
  } else {
    items = await prisma.ticket.findMany({
      where,
      include: ticketInclude,
      orderBy: { [sort]: order } as any,
      skip: (page - 1) * pageSize,
      take: pageSize,
    });
  }

  res.json({
    items: items.map(serializeTicket),
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  });
}

// POST /api/tickets
export async function createTicket(req: Request, res: Response): Promise<void> {
  const data = createTicketSchema.parse(req.body);

  if (data.assetId) {
    const asset = await prisma.asset.findUnique({ where: { id: data.assetId } });
    if (!asset) throw badRequest("Linked asset does not exist");
  }

  const now = new Date();
  const sla = await computeSlaDeadlines(data.priority as Priority, now);

  const ticket = await prisma.ticket.create({
    data: {
      code: await nextTicketCode(),
      title: data.title,
      description: data.description,
      category: data.category as any,
      priority: data.priority as any,
      status: "OPEN" as any,
      creatorId: req.user!.id,
      assetId: data.assetId ?? null,
      slaResponseDue: sla.slaResponseDue,
      slaResolutionDue: sla.slaResolutionDue,
      createdAt: now,
    },
    include: ticketInclude,
  });

  await logActivity(req.user!.id, "TICKET_CREATED", "Ticket", ticket.id, {
    code: ticket.code,
    priority: ticket.priority,
    category: ticket.category,
  });

  res.status(201).json({ ticket: serializeTicket(ticket) });
}

// GET /api/tickets/:id — ticket + comments + attachments + history timeline.
// Internal comments are hidden from employees.
export async function getTicket(req: Request, res: Response): Promise<void> {
  const ticket = await getVisibleTicket(req.user!, req.params.id);

  const comments = await prisma.comment.findMany({
    where: {
      ticketId: ticket.id,
      ...(req.user!.role === "EMPLOYEE" ? { isInternal: false } : {}),
    },
    include: { author: { select: { id: true, name: true, role: true } } },
    orderBy: { createdAt: "asc" },
  });

  const attachments = await prisma.attachment.findMany({
    where: { ticketId: ticket.id },
    include: { uploader: { select: { id: true, name: true } } },
    orderBy: { createdAt: "asc" },
  });

  const history = await prisma.activityLog.findMany({
    where: { entityType: "Ticket", entityId: ticket.id },
    include: { actor: { select: { id: true, name: true } } },
    orderBy: { createdAt: "asc" },
  });

  res.json({
    ticket: serializeTicket(ticket),
    comments: comments.map(serializeComment),
    attachments: attachments.map(serializeAttachment),
    history: history.map(serializeActivity),
  });
}

// PATCH /api/tickets/:id { title?, description?, category?, priority?, status?, assigneeId? }
export async function updateTicket(req: Request, res: Response): Promise<void> {
  const data = updateTicketSchema.parse(req.body);
  const ticket = await getVisibleTicket(req.user!, req.params.id);
  const actor = req.user!;

  // Only ADMIN/AGENT may assign (including unassigning with assigneeId: null).
  const assignmentChanged =
    data.assigneeId !== undefined && data.assigneeId !== ticket.assigneeId;
  if (data.assigneeId !== undefined && actor.role === "EMPLOYEE") {
    throw forbidden("Only administrators and agents can assign tickets");
  }
  if (assignmentChanged && data.assigneeId) {
    const assignee = await prisma.user.findUnique({ where: { id: data.assigneeId } });
    if (!assignee || !assignee.isActive) throw badRequest("Assignee does not exist or is inactive");
    if (assignee.role === "EMPLOYEE") throw badRequest("Tickets can only be assigned to agents or administrators");
  }

  const statusChanged = data.status !== undefined && data.status !== ticket.status;
  if (statusChanged) {
    const isReopen =
      ticket.status === "RESOLVED" && data.status === "OPEN" && ticket.creatorId === actor.id;
    if (data.status === "RESOLVED" || data.status === "CLOSED") {
      // Only the assignee or an admin may resolve/close.
      if (actor.role !== "ADMIN" && ticket.assigneeId !== actor.id) {
        throw forbidden("Only the assignee or an administrator can resolve or close this ticket");
      }
    } else if (actor.role === "EMPLOYEE" && !isReopen) {
      // Employees may only reopen their own resolved ticket; other status
      // transitions belong to the support team.
      throw forbidden("Employees can only reopen a resolved ticket");
    }
  }

  const update: any = { ...data };
  if (statusChanged && data.status === "RESOLVED") {
    update.resolvedAt = new Date();
  }
  if (statusChanged && (data.status === "OPEN" || data.status === "IN_PROGRESS" || data.status === "PENDING")) {
    update.resolvedAt = null; // reopened / back in progress: no longer resolved
  }

  const updated = await prisma.ticket.update({
    where: { id: ticket.id },
    data: update,
    include: ticketInclude,
  });

  // Activity log + notifications for the meaningful changes.
  if (assignmentChanged) {
    await logActivity(actor.id, "TICKET_ASSIGNED", "Ticket", ticket.id, {
      code: ticket.code,
      fromAssigneeId: ticket.assigneeId,
      toAssigneeId: data.assigneeId ?? null,
    });
    if (data.assigneeId) {
      await notifyUsers([data.assigneeId], actor.id, {
        type: "TICKET_ASSIGNED",
        title: `Ticket ${ticket.code} assigned to you`,
        body: ticket.title,
        ticketId: ticket.id,
      });
    }
  }
  if (statusChanged) {
    await logActivity(actor.id, "TICKET_STATUS_CHANGED", "Ticket", ticket.id, {
      code: ticket.code,
      from: ticket.status,
      to: data.status,
    });
    await notifyUsers([ticket.creatorId, updated.assigneeId], actor.id, {
      type: "STATUS_CHANGED",
      title: `Ticket ${ticket.code} is now ${data.status}`,
      body: ticket.title,
      ticketId: ticket.id,
    });
  }
  const otherFields = ["title", "description", "category", "priority"].filter(
    (f) => (data as any)[f] !== undefined && (data as any)[f] !== (ticket as any)[f]
  );
  if (otherFields.length > 0) {
    await logActivity(actor.id, "TICKET_UPDATED", "Ticket", ticket.id, {
      code: ticket.code,
      fields: otherFields,
    });
  }

  res.json({ ticket: serializeTicket(updated) });
}

// DELETE /api/tickets/:id — ADMIN, or the creator while the ticket is OPEN.
export async function deleteTicket(req: Request, res: Response): Promise<void> {
  const ticket = await prisma.ticket.findUnique({ where: { id: req.params.id } });
  if (!ticket) throw notFound("Ticket not found");

  const isAdmin = req.user!.role === "ADMIN";
  const isCreatorOfOpen = ticket.creatorId === req.user!.id && ticket.status === "OPEN";
  if (!isAdmin && !isCreatorOfOpen) {
    throw forbidden("Only an administrator, or the creator of an open ticket, can delete it");
  }

  await logActivity(req.user!.id, "TICKET_DELETED", "Ticket", ticket.id, { code: ticket.code });
  await prisma.ticket.delete({ where: { id: ticket.id } });
  res.json({ ok: true });
}

// POST /api/tickets/:id/comments { body, isInternal? }
export async function createComment(req: Request, res: Response): Promise<void> {
  const data = createCommentSchema.parse(req.body);
  const ticket = await getVisibleTicket(req.user!, req.params.id);

  if (data.isInternal && req.user!.role === "EMPLOYEE") {
    throw forbidden("Only administrators and agents can add internal notes");
  }

  const comment = await prisma.comment.create({
    data: {
      ticketId: ticket.id,
      authorId: req.user!.id,
      body: data.body,
      isInternal: data.isInternal,
    },
    include: { author: { select: { id: true, name: true, role: true } } },
  });

  // First agent/admin reply stamps firstResponseAt (SLA first response).
  if (!ticket.firstResponseAt && req.user!.role !== "EMPLOYEE") {
    await prisma.ticket.update({
      where: { id: ticket.id },
      data: { firstResponseAt: comment.createdAt },
    });
  }

  await logActivity(req.user!.id, "COMMENT_ADDED", "Ticket", ticket.id, {
    code: ticket.code,
    isInternal: data.isInternal,
  });
  // Internal notes do not notify the employee creator.
  await notifyUsers(
    data.isInternal ? [ticket.assigneeId] : [ticket.creatorId, ticket.assigneeId],
    req.user!.id,
    {
      type: "COMMENT_ADDED",
      title: `New comment on ticket ${ticket.code}`,
      body: ticket.title,
      ticketId: ticket.id,
    }
  );

  res.status(201).json({ comment: serializeComment(comment) });
}

// POST /api/tickets/:id/attachments { fileName, mimeType, sizeBytes, storageUrl }
// Metadata + URL only; binary upload is a documented limitation.
export async function createAttachment(req: Request, res: Response): Promise<void> {
  const data = createAttachmentSchema.parse(req.body);
  const ticket = await getVisibleTicket(req.user!, req.params.id);

  const attachment = await prisma.attachment.create({
    data: { ticketId: ticket.id, uploaderId: req.user!.id, ...data },
    include: { uploader: { select: { id: true, name: true } } },
  });

  await logActivity(req.user!.id, "ATTACHMENT_ADDED", "Ticket", ticket.id, {
    code: ticket.code,
    fileName: data.fileName,
  });

  res.status(201).json({ attachment: serializeAttachment(attachment) });
}

// GET /api/tickets/export.csv — same filters as the list, no pagination.
export async function exportTicketsCsv(req: Request, res: Response): Promise<void> {
  const where = parseTicketFilters(req);
  const tickets = await prisma.ticket.findMany({
    where,
    include: ticketInclude,
    orderBy: { createdAt: "desc" },
  });

  const escape = (value: unknown): string => {
    const text = value == null ? "" : String(value);
    return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };

  const header = [
    "code", "title", "category", "priority", "status", "creator", "assignee",
    "createdAt", "slaResponseDue", "slaResolutionDue", "resolvedAt", "commentCount",
  ];
  const lines = tickets.map((t: any) =>
    [
      t.code, t.title, t.category, t.priority, t.status,
      t.creator?.email ?? "", t.assignee?.email ?? "",
      t.createdAt.toISOString(),
      t.slaResponseDue?.toISOString() ?? "",
      t.slaResolutionDue?.toISOString() ?? "",
      t.resolvedAt?.toISOString() ?? "",
      t._count?.comments ?? 0,
    ].map(escape).join(",")
  );

  await logActivity(req.user!.id, "TICKETS_EXPORTED", "Ticket", "export", {
    rows: tickets.length,
  });

  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", 'attachment; filename="tickets.csv"');
  res.send([header.join(","), ...lines].join("\n") + "\n");
}
