"use client";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useAuth, useToast } from "@/components/providers";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Field, Input, Select, Textarea } from "@/components/ui/input";
import { Pagination, TableWrap, Td, Th } from "@/components/ui/table";
import { EmptyState, TableSkeleton } from "@/components/ui/feedback";
import { api, errorMessage } from "@/lib/api";
import {
  ASSET_CATEGORIES, ASSET_STATUSES, fmtDay, label,
  type Asset, type AssetCategory, type AssetStatus, type Paged,
} from "@/lib/types";

const statusTone = { AVAILABLE: "green", ASSIGNED: "blue", MAINTENANCE: "amber", RETIRED: "slate" } as const;

export default function AssetsPage() {
  const { user } = useAuth();
  const toast = useToast();
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<Paged<Asset> | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    name: "", category: "LAPTOP" as AssetCategory, brand: "", model: "", serialNumber: "",
    purchaseDate: "", warrantyExpiry: "", status: "AVAILABLE" as AssetStatus, notes: "",
  });
  const [busy, setBusy] = useState(false);
  const canManage = user?.role !== "EMPLOYEE";

  const load = useCallback(() => {
    setData(null);
    api.assets({ search, category, status, page, pageSize: 10 }).then(setData)
      .catch((e) => { toast(errorMessage(e), "error"); setData({ items: [], total: 0, page: 1, pageSize: 10, totalPages: 1 }); });
  }, [search, category, status, page, toast]);
  useEffect(() => { const t = setTimeout(load, search ? 300 : 0); return () => clearTimeout(t); }, [load, search]);

  async function create(e: FormEvent) {
    e.preventDefault();
    if (!form.name.trim() || !form.serialNumber.trim()) { toast("Name and serial number are required", "error"); return; }
    setBusy(true);
    try {
      const { asset } = await api.createAsset({
        name: form.name.trim(), category: form.category, brand: form.brand.trim(), model: form.model.trim(),
        serialNumber: form.serialNumber.trim(),
        purchaseDate: form.purchaseDate ? new Date(form.purchaseDate).toISOString() : null,
        warrantyExpiry: form.warrantyExpiry ? new Date(form.warrantyExpiry).toISOString() : null,
        status: form.status, notes: form.notes.trim() || null,
      });
      toast(`Asset ${asset.code} created`);
      setShowForm(false); load();
    } catch (err) { toast(errorMessage(err), "error"); } finally { setBusy(false); }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">IT Assets</h1>
        {canManage && <Button onClick={() => setShowForm((s) => !s)}>{showForm ? "Close form" : "➕ New asset"}</Button>}
      </div>

      {showForm && canManage && (
        <Card><CardHeader title="Create asset" /><CardBody>
          <form onSubmit={create} className="grid gap-4 sm:grid-cols-2">
            <Field label="Name *"><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="ThinkPad T14" /></Field>
            <Field label="Serial number *"><Input value={form.serialNumber} onChange={(e) => setForm({ ...form, serialNumber: e.target.value })} /></Field>
            <Field label="Category">
              <Select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value as AssetCategory })}>
                {ASSET_CATEGORIES.map((c) => <option key={c} value={c}>{label(c)}</option>)}
              </Select>
            </Field>
            <Field label="Status">
              <Select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as AssetStatus })}>
                {ASSET_STATUSES.filter((s) => s !== "ASSIGNED").map((s) => <option key={s} value={s}>{label(s)}</option>)}
              </Select>
            </Field>
            <Field label="Brand"><Input value={form.brand} onChange={(e) => setForm({ ...form, brand: e.target.value })} /></Field>
            <Field label="Model"><Input value={form.model} onChange={(e) => setForm({ ...form, model: e.target.value })} /></Field>
            <Field label="Purchase date"><Input type="date" value={form.purchaseDate} onChange={(e) => setForm({ ...form, purchaseDate: e.target.value })} /></Field>
            <Field label="Warranty expiry"><Input type="date" value={form.warrantyExpiry} onChange={(e) => setForm({ ...form, warrantyExpiry: e.target.value })} /></Field>
            <div className="sm:col-span-2"><Field label="Notes">
              <Textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
            </Field></div>
            <Button type="submit" disabled={busy} className="sm:col-span-2">{busy ? "Creating…" : "Create asset"}</Button>
          </form>
        </CardBody></Card>
      )}

      <Card>
        <div className="grid gap-3 border-b border-slate-200 p-4 dark:border-slate-800 sm:grid-cols-3">
          <Input placeholder="Search code, name, serial…" value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
          <Select value={category} onChange={(e) => { setCategory(e.target.value); setPage(1); }} aria-label="Category filter">
            <option value="">All categories</option>
            {ASSET_CATEGORIES.map((c) => <option key={c} value={c}>{label(c)}</option>)}
          </Select>
          <Select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} aria-label="Status filter">
            <option value="">All statuses</option>
            {ASSET_STATUSES.map((s) => <option key={s} value={s}>{label(s)}</option>)}
          </Select>
        </div>
        {!data ? <TableSkeleton />
          : data.items.length === 0 ? <EmptyState title="No assets match" />
          : (
            <>
              <TableWrap>
                <thead><tr><Th>Code</Th><Th>Name</Th><Th>Category</Th><Th>Status</Th><Th>Assigned to</Th><Th>Warranty</Th></tr></thead>
                <tbody>
                  {data.items.map((a) => (
                    <tr key={a.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                      <Td className="font-mono text-xs">{a.code}</Td>
                      <Td>
                        <Link href={`/assets/${a.id}`} className="font-medium text-indigo-600 hover:underline dark:text-indigo-400">{a.name}</Link>
                        <span className="block text-xs text-slate-500">{a.brand} {a.model} · {a.serialNumber}</span>
                      </Td>
                      <Td>{label(a.category)}</Td>
                      <Td><Badge tone={statusTone[a.status]}>{label(a.status)}</Badge></Td>
                      <Td>{a.assignedTo?.name ?? <span className="text-slate-400">—</span>}</Td>
                      <Td>{fmtDay(a.warrantyExpiry)}</Td>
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
