"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useToast } from "@/components/providers";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EmptyState, TableSkeleton } from "@/components/ui/feedback";
import { api, errorMessage } from "@/lib/api";
import { fmtDate, type Notification } from "@/lib/types";

export default function NotificationsPage() {
  const toast = useToast();
  const [items, setItems] = useState<Notification[] | null>(null);
  const [unread, setUnread] = useState(0);

  const load = useCallback(() => {
    api.notifications().then((r) => { setItems(r.items); setUnread(r.unread); })
      .catch((e) => { toast(errorMessage(e), "error"); setItems([]); });
  }, [toast]);
  useEffect(load, [load]);

  async function markRead(n: Notification) {
    if (n.isRead) return;
    try { await api.markNotificationRead(n.id); load(); }
    catch (e) { toast(errorMessage(e), "error"); }
  }
  async function markAll() {
    try { await api.markAllNotificationsRead(); toast("All notifications marked as read"); load(); }
    catch (e) { toast(errorMessage(e), "error"); }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Notifications {unread > 0 && <Badge tone="red">{unread} unread</Badge>}</h1>
        <Button variant="outline" onClick={markAll} disabled={unread === 0}>Mark all as read</Button>
      </div>
      <Card>
        {!items ? <TableSkeleton />
          : items.length === 0 ? <EmptyState title="No notifications" hint="Ticket assignments, comments and status changes will appear here." />
          : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {items.map((n) => (
                <li key={n.id} className={`flex items-start justify-between gap-3 px-5 py-4 ${n.isRead ? "opacity-60" : "bg-indigo-50/50 dark:bg-indigo-950/20"}`}>
                  <div>
                    <p className="font-medium">{!n.isRead && <span className="mr-2 inline-block h-2 w-2 rounded-full bg-indigo-600" />}{n.title}</p>
                    <p className="text-sm text-slate-600 dark:text-slate-400">{n.body}</p>
                    <p className="mt-1 text-xs text-slate-500">{fmtDate(n.createdAt)}</p>
                  </div>
                  <div className="flex shrink-0 gap-2">
                    {n.ticketId && (
                      <Link href={`/tickets/${n.ticketId}`} onClick={() => markRead(n)}>
                        <Button variant="secondary">View ticket</Button>
                      </Link>
                    )}
                    {!n.isRead && <Button variant="outline" onClick={() => markRead(n)}>Mark read</Button>}
                  </div>
                </li>
              ))}
            </ul>
          )}
      </Card>
    </div>
  );
}
