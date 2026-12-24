"use client";
import { use, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth, useToast } from "@/components/providers";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Field, Input, Select } from "@/components/ui/input";
import { ConfirmDialog, EmptyState, Skeleton } from "@/components/ui/feedback";
import { api, errorMessage } from "@/lib/api";
import { ASSET_STATUSES, fmtDate, fmtDay, label, type AssetDetail, type AssetStatus, type User } from "@/lib/types";

export default function AssetDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { user } = useAuth();
  const toast = useToast();
  const router = useRouter();
  const [detail, setDetail] = useState<AssetDetail | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [users, setUsers] = useState<User[]>([]);
  const [assignTo, setAssignTo] = useState("");
  const [note, setNote] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const canManage = user?.role !== "EMPLOYEE";

  const load = useCallback(() => { api.asset(id).then(setDetail).catch(() => setNotFound(true)); }, [id]);
  useEffect(load, [load]);
  useEffect(() => {
    if (canManage) api.users().then((r) => setUsers(r.items.filter((u) => u.isActive))).catch(() => {});
  }, [canManage]);

  if (notFound) return <EmptyState title="Asset not found" />;
  if (!detail || !user) return <div className="space-y-3"><Skeleton className="h-10 w-1/2" /><Skeleton className="h-64" /></div>;
  const a = detail.asset;

  async function run(action: () => Promise<unknown>, success: string) {
    setBusy(true);
    try { await action(); toast(success); load(); }
    catch (e) { toast(errorMessage(e), "error"); } finally { setBusy(false); }
  }

  return (
    <div className="space-y-5">
      <Link href="/assets" className="text-sm text-indigo-600 hover:underline dark:text-indigo-400">← Back to assets</Link>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold"><span className="font-mono text-lg text-slate-500">{a.code}</span> {a.name}</h1>
          <div className="mt-2 flex gap-2">
            <Badge tone={a.status === "AVAILABLE" ? "green" : a.status === "ASSIGNED" ? "blue" : a.status === "MAINTENANCE" ? "amber" : "slate"}>{label(a.status)}</Badge>
            <Badge>{label(a.category)}</Badge>
          </div>
        </div>
        {user.role === "ADMIN" && <Button variant="danger" onClick={() => setConfirmDelete(true)}>Delete</Button>}
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2"><CardHeader title="Details" /><CardBody>
          <dl className="grid gap-4 text-sm sm:grid-cols-2">
            <div><dt className="text-slate-500">Brand / model</dt><dd>{a.brand} {a.model}</dd></div>
            <div><dt className="text-slate-500">Serial number</dt><dd className="font-mono">{a.serialNumber}</dd></div>
            <div><dt className="text-slate-500">Assigned to</dt><dd>{a.assignedTo ? `${a.assignedTo.name} (${a.assignedTo.email})` : "—"}</dd></div>
            <div><dt className="text-slate-500">Purchase date</dt><dd>{fmtDay(a.purchaseDate)}</dd></div>
            <div><dt className="text-slate-500">Warranty expiry</dt><dd>{fmtDay(a.warrantyExpiry)}</dd></div>
            <div><dt className="text-slate-500">Notes</dt><dd>{a.notes ?? "—"}</dd></div>
          </dl>
          {canManage && a.status !== "ASSIGNED" && (
            <div className="mt-5 max-w-xs">
              <Field label="Change status">
                <Select value={a.status} disabled={busy}
                  onChange={(e) => run(() => api.updateAsset(id, { status: e.target.value as AssetStatus }), "Status updated")}>
                  {ASSET_STATUSES.filter((s) => s !== "ASSIGNED").map((s) => <option key={s} value={s}>{label(s)}</option>)}
                </Select>
              </Field>
            </div>
          )}
        </CardBody></Card>

        {canManage && (
          <Card><CardHeader title={a.status === "ASSIGNED" ? "Return asset" : "Assign asset"} /><CardBody className="space-y-4">
            {a.status !== "ASSIGNED" && (
              <Field label="Assign to">
                <Select value={assignTo} onChange={(e) => setAssignTo(e.target.value)}>
                  <option value="">Select user…</option>
                  {users.map((u) => <option key={u.id} value={u.id}>{u.name} ({u.email})</option>)}
                </Select>
              </Field>
            )}
            <Field label="Note (optional)">
              <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Issued with charger" />
            </Field>
            {a.status === "ASSIGNED"
              ? <Button disabled={busy} className="w-full" onClick={() => run(() => api.returnAsset(id, note || undefined), "Asset returned")}>Mark as returned</Button>
              : <Button disabled={busy || !assignTo} className="w-full"
                  onClick={() => run(() => api.assignAsset(id, assignTo, note || undefined), "Asset assigned")}>Assign</Button>}
          </CardBody></Card>
        )}
      </div>

      <Card><CardHeader title="Assignment history" /><CardBody>
        {detail.assignments.length === 0 ? <EmptyState title="Never assigned" /> : (
          <ol className="relative space-y-4 border-l border-slate-200 pl-4 dark:border-slate-800">
            {detail.assignments.map((asg) => (
              <li key={asg.id} className="text-sm">
                <span className="absolute -left-1.5 mt-1 h-3 w-3 rounded-full bg-indigo-500" />
                <p><strong>{asg.user.name}</strong> · assigned {fmtDate(asg.assignedAt)}
                  {asg.returnedAt ? ` · returned ${fmtDate(asg.returnedAt)}` : " · currently holding"}</p>
                {asg.note && <p className="text-slate-500">{asg.note}</p>}
              </li>
            ))}
          </ol>
        )}
      </CardBody></Card>

      <ConfirmDialog open={confirmDelete} title="Delete this asset?"
        message={`${a.code} ${a.name} will be permanently deleted.`} confirmLabel="Delete"
        onCancel={() => setConfirmDelete(false)}
        onConfirm={async () => {
          setConfirmDelete(false);
          try { await api.deleteAsset(id); toast("Asset deleted"); router.push("/assets"); }
          catch (e) { toast(errorMessage(e), "error"); }
        }} />
    </div>
  );
}
