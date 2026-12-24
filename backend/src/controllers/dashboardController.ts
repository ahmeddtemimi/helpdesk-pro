import { Request, Response } from "express";
import prisma from "../lib/prisma";
import { notFound } from "../lib/errors";
import { serializeActivity } from "../lib/serializers";
import { PRIORITIES, TICKET_CATEGORIES } from "../lib/validation";
import { ticketVisibilityWhere } from "./ticketsController";

// GET /api/dashboard/stats — real aggregates, scoped by role:
// employee = own tickets, agent = assigned + unassigned queue, admin = all.
export async function dashboardStats(req: Request, res: Response): Promise<void> {
  const scope = ticketVisibilityWhere(req.user!);
  const now = new Date();
  const active = { status: { notIn: ["RESOLVED", "CLOSED"] as any } };

  const [
    total,
    open,
    inProgress,
    pending,
    resolved,
    closed,
    critical,
    overdue,
    categoryGroups,
    priorityGroups,
    resolvedTickets,
    agents,
  ] = await Promise.all([
    prisma.ticket.count({ where: scope }),
    prisma.ticket.count({ where: { ...scope, status: "OPEN" as any } }),
    prisma.ticket.count({ where: { ...scope, status: "IN_PROGRESS" as any } }),
    prisma.ticket.count({ where: { ...scope, status: "PENDING" as any } }),
    prisma.ticket.count({ where: { ...scope, status: "RESOLVED" as any } }),
    prisma.ticket.count({ where: { ...scope, status: "CLOSED" as any } }),
    // "critical" KPI = critical tickets still needing work
    prisma.ticket.count({ where: { ...scope, priority: "CRITICAL" as any, ...active } }),
    // overdue = past the SLA resolution deadline and not resolved/closed
    prisma.ticket.count({
      where: { ...scope, slaResolutionDue: { lt: now }, ...active },
    }),
    prisma.ticket.groupBy({ by: ["category"], where: scope, _count: { _all: true } }),
    prisma.ticket.groupBy({ by: ["priority"], where: scope, _count: { _all: true } }),
    prisma.ticket.findMany({
      where: { ...scope, resolvedAt: { not: null } },
      select: { createdAt: true, resolvedAt: true },
    }),
    prisma.user.findMany({
      where: { role: "AGENT" as any, isActive: true },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
  ]);

  const byCategory: Record<string, number> = Object.fromEntries(
    TICKET_CATEGORIES.map((c) => [c, 0])
  );
  for (const g of categoryGroups) byCategory[g.category as string] = g._count._all;

  const byPriority: Record<string, number> = Object.fromEntries(
    PRIORITIES.map((p) => [p, 0])
  );
  for (const g of priorityGroups) byPriority[g.priority as string] = g._count._all;

  const avgResolutionHours =
    resolvedTickets.length === 0
      ? 0
      : Math.round(
          (resolvedTickets.reduce(
            (sum, t) => sum + (t.resolvedAt!.getTime() - t.createdAt.getTime()) / 3_600_000,
            0
          ) /
            resolvedTickets.length) *
            100
        ) / 100;

  // Workload: still-open (not resolved/closed) tickets per agent.
  const workload = await Promise.all(
    agents.map(async (agent) => ({
      agent: { id: agent.id, name: agent.name },
      openTickets: await prisma.ticket.count({
        where: { assigneeId: agent.id, ...active },
      }),
    }))
  );

  // Recent activity: support team sees everything; employees only see
  // activity they performed or that concerns their own tickets.
  let recentActivity: any[];
  if (req.user!.role === "EMPLOYEE") {
    const ownTicketIds = (
      await prisma.ticket.findMany({ where: scope, select: { id: true } })
    ).map((t) => t.id);
    recentActivity = await prisma.activityLog.findMany({
      where: {
        OR: [
          { actorId: req.user!.id },
          { entityType: "Ticket", entityId: { in: ownTicketIds } },
        ],
      },
      include: { actor: { select: { id: true, name: true } } },
      orderBy: { createdAt: "desc" },
      take: 10,
    });
  } else {
    recentActivity = await prisma.activityLog.findMany({
      include: { actor: { select: { id: true, name: true } } },
      orderBy: { createdAt: "desc" },
      take: 10,
    });
  }

  res.json({
    total,
    open,
    inProgress,
    pending,
    resolved,
    closed,
    critical,
    overdue,
    avgResolutionHours,
    byCategory,
    byPriority,
    workload,
    recentActivity: recentActivity.map(serializeActivity),
  });
}

// GET /api/notifications — latest 100 for the caller, plus unread count.
export async function listNotifications(req: Request, res: Response): Promise<void> {
  const [items, unread] = await Promise.all([
    prisma.notification.findMany({
      where: { userId: req.user!.id },
      orderBy: { createdAt: "desc" },
      take: 100,
    }),
    prisma.notification.count({ where: { userId: req.user!.id, isRead: false } }),
  ]);

  res.json({
    items: items.map((n) => ({
      id: n.id,
      type: n.type,
      title: n.title,
      body: n.body,
      ticketId: n.ticketId,
      isRead: n.isRead,
      createdAt: n.createdAt,
    })),
    unread,
  });
}

// PATCH /api/notifications/:id/read
export async function markNotificationRead(req: Request, res: Response): Promise<void> {
  const result = await prisma.notification.updateMany({
    where: { id: req.params.id, userId: req.user!.id },
    data: { isRead: true },
  });
  if (result.count === 0) throw notFound("Notification not found");
  res.json({ ok: true });
}

// POST /api/notifications/read-all
export async function markAllNotificationsRead(req: Request, res: Response): Promise<void> {
  await prisma.notification.updateMany({
    where: { userId: req.user!.id, isRead: false },
    data: { isRead: true },
  });
  res.json({ ok: true });
}

// GET /api/activity?limit=20 — ADMIN|AGENT
export async function listActivity(req: Request, res: Response): Promise<void> {
  const rawLimit = parseInt((req.query.limit as string) || "20", 10);
  const limit = Number.isNaN(rawLimit) ? 20 : Math.min(100, Math.max(1, rawLimit));

  const items = await prisma.activityLog.findMany({
    include: { actor: { select: { id: true, name: true } } },
    orderBy: { createdAt: "desc" },
    take: limit,
  });
  res.json({ items: items.map(serializeActivity) });
}
