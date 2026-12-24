"use client";
import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useToast } from "@/components/providers";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { PriorityBadge, SlaBadge, StatusBadge } from "@/components/ui/badge";
import { Input, Select } from "@/components/ui/input";
import { Pagination, TableWrap, Td, Th } from "@/components/ui/table";
import { EmptyState, TableSkeleton } from "@/components/ui/feedback";
import { api, errorMessage } from "@/lib/api";
import { CATEGORIES, PRIORITIES, STATUSES, fmtDay, isOverdue, label, type Paged, type Ticket } from "@/lib/types";

function TicketsList() {
  const params = useSearchParams();
  const toast = useToast();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState(params.get("status") ?? "");
  const [priority, setPriority] = useState(params.get("priority") ?? "");
  const [category, setCategory] = useState("");
  const [sort, setSort] = useState("createdAt");
  const [order, setOrder] = useState("desc");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<Paged<Ticket> | null>(null);
  const [exporting, setExporting] = useState(false);

  const query = { search, status, priority, category, sort, order };
  const load = useCallback(() => {
    setData(null);
    api.tickets({ ...query, page, pageSize: 10 })
      .then(setData)
      .catch((e) => { toast(errorMessage(e), "error"); setData({ items: [], total: 0, page: 1, pageSize: 10, totalPages: 1 }); });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, status, priority, category, sort, order, page, toast]);
  useEffect(() => { const t = setTimeout(load, search ? 300 : 0); return () => clearTimeout(t); }, [load, search]);

  async function exportCsv() {
    setExporting(true);
    try {
      const blob = await api.exportTicketsCsv(query);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url; a.download = "tickets.csv"; a.click();
      URL.revokeObjectURL(url);
      toast("CSV exported");
    } catch (e) { toast(errorMessage(e), "error"); } finally { setExporting(false); }
  }
  const resetPage = <T,>(setter: (v: T) => void) => (v: T) => { setter(v); setPage(1); };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Tickets</h1>
        <div className="flex gap-2">
          <Button variant="outline" onClick={exportCsv} disabled={exporting}>{exporting ? "Exporting…" : "⬇ Export CSV"}</Button>
          <Link href="/tickets/new"><Button>➕ New ticket</Button></Link>
        </div>
      </div>

      <Card>
        <div className="grid gap-3 border-b border-slate-200 p-4 dark:border-slate-800 sm:grid-cols-2 lg:grid-cols-6">
          <Input placeholder="Search code, title…" value={search} onChange={(e) => resetPage(setSearch)(e.target.value)} className="lg:col-span-2" />
          <Select value={status} onChange={(e) => resetPage(setStatus)(e.target.value)} aria-label="Status filter">
            <option value="">All statuses</option>
            {STATUSES.map((s) => <option key={s} value={s}>{label(s)}</option>)}
          </Select>
          <Select value={priority} onChange={(e) => resetPage(setPriority)(e.target.value)} aria-label="Priority filter">
            <option value="">All priorities</option>
            {PRIORITIES.map((p) => <option key={p} value={p}>{label(p)}</option>)}
          </Select>
          <Select value={category} onChange={(e) => resetPage(setCategory)(e.target.value)} aria-label="Category filter">
            <option value="">All categories</option>
            {CATEGORIES.map((c) => <option key={c} value={c}>{label(c)}</option>)}
          </Select>
          <div className="flex gap-2">
            <Select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort by">
              <option value="createdAt">Created</option><option value="priority">Priority</option><option value="status">Status</option>
            </Select>
            <Select value={order} onChange={(e) => setOrder(e.target.value)} aria-label="Sort order">
              <option value="desc">Desc</option><option value="asc">Asc</option>
            </Select>
          </div>
        </div>

        {!data ? <TableSkeleton />
          : data.items.length === 0 ? <EmptyState title="No tickets match" hint="Try clearing filters, or create a new ticket." />
          : (
            <>
              <TableWrap>
                <thead><tr><Th>Code</Th><Th>Title</Th><Th>Category</Th><Th>Priority</Th><Th>Status</Th><Th>Assignee</Th><Th>Created</Th></tr></thead>
                <tbody>
                  {data.items.map((t) => (
                    <tr key={t.id} className={`hover:bg-slate-50 dark:hover:bg-slate-800/50 ${t.priority === "CRITICAL" && !["RESOLVED", "CLOSED"].includes(t.status) ? "bg-red-50 dark:bg-red-950/30" : ""}`}>
                      <Td className="font-mono text-xs">{t.code}</Td>
                      <Td>
                        <Link href={`/tickets/${t.id}`} className="font-medium text-indigo-600 hover:underline dark:text-indigo-400">{t.title}</Link>
                        <span className="block text-xs text-slate-500">by {t.creator.name} · {t.commentCount} comment{t.commentCount === 1 ? "" : "s"}</span>
                        {isOverdue(t) && <span className="mt-1 inline-block"><SlaBadge /></span>}
                      </Td>
                      <Td>{label(t.category)}</Td>
                      <Td><PriorityBadge priority={t.priority} /></Td>
                      <Td><StatusBadge status={t.status} /></Td>
                      <Td>{t.assignee?.name ?? <span className="text-slate-400">Unassigned</span>}</Td>
                      <Td>{fmtDay(t.createdAt)}</Td>
                    </tr>
                  ))}
                </tbody>
              </TableWrap>
              <Pagination page={data.page} totalPages={data.totalPages} total={data.total} onPage={setPage} />
            </>
          )}
      </Card>
    </div>
  );
}

export default function TicketsPage() {
  return <Suspense fallback={<TableSkeleton />}><TicketsList /></Suspense>;
}
