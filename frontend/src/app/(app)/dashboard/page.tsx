"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useAuth, useToast } from "@/components/providers";
import { BarChart, DonutChart } from "@/components/charts";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { EmptyState, Skeleton } from "@/components/ui/feedback";
import { api, errorMessage } from "@/lib/api";
import { CATEGORIES, PRIORITIES, fmtDate, label, type DashboardStats } from "@/lib/types";

export default function DashboardPage() {
  const { user } = useAuth();
  const toast = useToast();
  const [stats, setStats] = useState<DashboardStats | null>(null);

  useEffect(() => {
    api.dashboard().then(setStats).catch((e) => toast(errorMessage(e), "error"));
  }, [toast]);

  const kpis = stats ? [
    { label: "Total tickets", value: stats.total, href: "/tickets" },
    { label: "Open", value: stats.open, href: "/tickets?status=OPEN" },
    { label: "In progress", value: stats.inProgress, href: "/tickets?status=IN_PROGRESS" },
    { label: "Pending", value: stats.pending, href: "/tickets?status=PENDING" },
    { label: "Critical (active)", value: stats.critical, href: "/tickets?priority=CRITICAL" },
    { label: "SLA overdue", value: stats.overdue, href: "/tickets" },
    { label: "Resolved", value: stats.resolved, href: "/tickets?status=RESOLVED" },
    { label: "Avg resolution", value: stats.avgResolutionHours === null ? "—" : `${stats.avgResolutionHours} h`, href: "/tickets" },
  ] : [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Dashboard</h1>
        <p className="text-slate-500">
          {user?.role === "EMPLOYEE" ? "Your tickets at a glance."
            : user?.role === "AGENT" ? "Your assigned tickets plus the unassigned queue."
            : "All tickets across the help desk."}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        {!stats
          ? Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-24" />)
          : kpis.map((k) => (
            <Link key={k.label} href={k.href}>
              <Card className="transition hover:shadow-md">
                <CardBody>
                  <p className={`text-3xl font-bold ${k.label === "SLA overdue" && Number(k.value) > 0 ? "text-red-600" : ""}`}>{k.value}</p>
                  <p className="mt-1 text-sm text-slate-500">{k.label}</p>
                </CardBody>
              </Card>
            </Link>
          ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Tickets by category" />
          <CardBody>
            {!stats ? <Skeleton className="h-48" />
              : <BarChart data={CATEGORIES.map((c) => ({ label: label(c), value: stats.byCategory[c] ?? 0 }))} />}
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="Tickets by priority" />
          <CardBody>
            {!stats ? <Skeleton className="h-48" />
              : <DonutChart data={PRIORITIES.map((p) => ({ label: label(p), value: stats.byPriority[p] ?? 0 }))} />}
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="Agent workload (active tickets)" />
          <CardBody>
            {!stats ? <Skeleton className="h-32" />
              : stats.workload.length === 0 ? <EmptyState title="No agents yet" />
              : (
                <ul className="space-y-3">
                  {stats.workload.map((w) => (
                    <li key={w.agent.id} className="flex items-center justify-between text-sm">
                      <span className="flex items-center gap-2">
                        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-indigo-100 font-bold text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                          {w.agent.name.charAt(0)}
                        </span>{w.agent.name}
                      </span>
                      <strong>{w.openTickets}</strong>
                    </li>
                  ))}
                </ul>
              )}
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="Recent activity" />
          <CardBody>
            {!stats ? <Skeleton className="h-32" />
              : stats.recentActivity.length === 0 ? <EmptyState title="No activity yet" />
              : (
                <ul className="space-y-3 text-sm">
                  {stats.recentActivity.map((a) => (
                    <li key={a.id} className="flex justify-between gap-3">
                      <span><strong>{a.actor.name}</strong> · {a.action.replace(/[._]/g, " ")}</span>
                      <span className="shrink-0 text-slate-500">{fmtDate(a.createdAt)}</span>
                    </li>
                  ))}
                </ul>
              )}
          </CardBody>
        </Card>
      </div>
    </div>
  );
}
