"use client";
import { use, useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth, useToast } from "@/components/providers";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Badge, PriorityBadge, SlaBadge, StatusBadge } from "@/components/ui/badge";
import { Field, Input, Select, Textarea } from "@/components/ui/input";
import { ConfirmDialog, EmptyState, Skeleton } from "@/components/ui/feedback";
import { api, errorMessage } from "@/lib/api";
import {
  PRIORITIES, STATUSES, fmtDate, isOverdue, label,
  type Priority, type TicketDetail, type TicketStatus, type User,
} from "@/lib/types";

export default function TicketDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { user } = useAuth();
  const toast = useToast();
  const router = useRouter();
  const [detail, setDetail] = useState<TicketDetail | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [agents, setAgents] = useState<User[]>([]);
  const [comment, setComment] = useState("");
  const [internal, setInternal] = useState(false);
  const [attachment, setAttachment] = useState({ fileName: "", mimeType: "application/pdf", sizeBytes: "", storageUrl: "" });
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    api.ticket(id).then(setDetail).catch(() => setNotFound(true));
  }, [id]);
  useEffect(load, [load]);
  useEffect(() => {
    if (user && user.role !== "EMPLOYEE") {
      Promise.all([api.users("AGENT"), api.users("ADMIN")])
        .then(([a, b]) => setAgents([...a.items, ...b.items])).catch(() => {});
    }
  }, [user]);

  if (notFound) return <EmptyState title="Ticket not found" hint="It may not exist, or you may not have access to it." />;
  if (!detail || !user) {
    return <div className="space-y-3"><Skeleton className="h-10 w-1/2" /><Skeleton className="h-64" /></div>;
  }
  const t = detail.ticket;
  const isStaff = user.role !== "EMPLOYEE";
  const canResolve = user.role === "ADMIN" || t.assignee?.id === user.id;
  const canDelete = user.role === "ADMIN" || (t.creator.id === user.id && t.status === "OPEN");

  async function run(action: () => Promise<unknown>, success: string) {
    setBusy(true);
    try { await action(); toast(success); load(); }
    catch (e) { toast(errorMessage(e), "error"); } finally { setBusy(false); }
  }
  async function submitComment(e: FormEvent) {
    e.preventDefault();
    if (comment.trim().length < 1) return;
    await run(() => api.addComment(id, comment.trim(), internal), "Comment added");
    setComment(""); setInternal(false);
  }
  async function submitAttachment(e: FormEvent) {
    e.preventDefault();
    const size = Number(attachment.sizeBytes);
    if (!attachment.fileName.trim() || !attachment.storageUrl.trim() || !(size >= 0)) {
      toast("File name, URL and a valid size are required", "error"); return;
    }
    await run(() => api.addAttachment(id, {
      fileName: attachment.fileName.trim(), mimeType: attachment.mimeType,
      sizeBytes: size, storageUrl: attachment.storageUrl.trim(),
    }), "Attachment added");
    setAttachment({ fileName: "", mimeType: "application/pdf", sizeBytes: "", storageUrl: "" });
  }

  return (
    <div className="space-y-5">
      <Link href="/tickets" className="text-sm text-indigo-600 hover:underline dark:text-indigo-400">← Back to tickets</Link>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold"><span className="font-mono text-lg text-slate-500">{t.code}</span> {t.title}</h1>
          <div className="mt-2 flex flex-wrap gap-2">
            <StatusBadge status={t.status} /><PriorityBadge priority={t.priority} />
            <Badge>{label(t.category)}</Badge>{isOverdue(t) && <SlaBadge />}
          </div>
        </div>
        <div className="flex gap-2">
          {user.role === "EMPLOYEE" && t.status === "RESOLVED" && (
            <Button variant="secondary" disabled={busy}
              onClick={() => run(() => api.updateTicket(id, { status: "OPEN" }), "Ticket reopened")}>Reopen ticket</Button>
          )}
          {canDelete && <Button variant="danger" onClick={() => setConfirmDelete(true)}>Delete</Button>}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card><CardHeader title="Description" /><CardBody>
            <p className="whitespace-pre-wrap">{t.description}</p>
          </CardBody></Card>

          <Card><CardHeader title={`Comments (${detail.comments.length})`} /><CardBody className="space-y-4">
            {detail.comments.length === 0 && <EmptyState title="No comments yet" />}
            {detail.comments.map((c) => (
              <div key={c.id} className={`rounded-lg p-3 ${c.isInternal ? "bg-amber-50 dark:bg-amber-950/40" : "bg-slate-50 dark:bg-slate-800/60"}`}>
                <p className="flex flex-wrap items-center gap-2 text-sm">
                  <strong>{c.author.name}</strong>
                  <Badge tone="violet">{label(c.author.role)}</Badge>
                  {c.isInternal && <Badge tone="amber">Internal — hidden from employee</Badge>}
                  <span className="text-slate-500">{fmtDate(c.createdAt)}</span>
                </p>
                <p className="mt-1 whitespace-pre-wrap text-sm">{c.body}</p>
              </div>
            ))}
            <form onSubmit={submitComment} className="space-y-3 border-t border-slate-200 pt-4 dark:border-slate-800">
              <Textarea rows={3} value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Write a comment…" />
              <div className="flex items-center justify-between">
                {isStaff ? (
                  <label className="flex items-center gap-2 text-sm">
                    <input type="checkbox" checked={internal} onChange={(e) => setInternal(e.target.checked)} />
                    Internal note (agents/admins only)
                  </label>
                ) : <span />}
                <Button type="submit" disabled={busy || !comment.trim()}>Add comment</Button>
              </div>
            </form>
          </CardBody></Card>

          <Card><CardHeader title={`Attachments (${detail.attachments.length})`} /><CardBody className="space-y-4">
            {detail.attachments.length === 0
              ? <p className="text-sm text-slate-500">No attachments. Attachments are stored as metadata + URL (see architecture doc).</p>
              : (
                <ul className="space-y-2 text-sm">
                  {detail.attachments.map((a) => (
                    <li key={a.id} className="flex flex-wrap justify-between gap-2">
                      <a href={a.storageUrl} target="_blank" rel="noreferrer" className="text-indigo-600 hover:underline dark:text-indigo-400">📎 {a.fileName}</a>
                      <span className="text-slate-500">{a.mimeType} · {(a.sizeBytes / 1024).toFixed(1)} KB · {a.uploader.name} · {fmtDate(a.createdAt)}</span>
                    </li>
                  ))}
                </ul>
              )}
            <form onSubmit={submitAttachment} className="grid gap-3 border-t border-slate-200 pt-4 dark:border-slate-800 sm:grid-cols-2">
              <Field label="File name"><Input value={attachment.fileName} onChange={(e) => setAttachment({ ...attachment, fileName: e.target.value })} placeholder="screenshot.png" /></Field>
              <Field label="Storage URL"><Input value={attachment.storageUrl} onChange={(e) => setAttachment({ ...attachment, storageUrl: e.target.value })} placeholder="https://…" /></Field>
              <Field label="MIME type"><Input value={attachment.mimeType} onChange={(e) => setAttachment({ ...attachment, mimeType: e.target.value })} /></Field>
              <Field label="Size (bytes)"><Input type="number" min="0" value={attachment.sizeBytes} onChange={(e) => setAttachment({ ...attachment, sizeBytes: e.target.value })} /></Field>
              <Button type="submit" variant="secondary" disabled={busy} className="sm:col-span-2">Add attachment metadata</Button>
            </form>
          </CardBody></Card>
        </div>

        <div className="space-y-6">
          <Card><CardHeader title="Details" /><CardBody>
            <dl className="space-y-3 text-sm">
              <div><dt className="text-slate-500">Created by</dt><dd>{t.creator.name} ({t.creator.email})</dd></div>
              <div><dt className="text-slate-500">Assignee</dt><dd>{t.assignee?.name ?? "Unassigned"}</dd></div>
              <div><dt className="text-slate-500">Created</dt><dd>{fmtDate(t.createdAt)}</dd></div>
              <div><dt className="text-slate-500">First response</dt><dd>{fmtDate(t.firstResponseAt)}</dd></div>
              <div><dt className="text-slate-500">Resolved</dt><dd>{fmtDate(t.resolvedAt)}</dd></div>
              <div><dt className="text-slate-500">SLA response due</dt><dd>{fmtDate(t.slaResponseDue)}</dd></div>
              <div><dt className="text-slate-500">SLA resolution due</dt>
                <dd className={isOverdue(t) ? "font-semibold text-red-600" : ""}>{fmtDate(t.slaResolutionDue)}</dd></div>
              {t.assetId && <div><dt className="text-slate-500">Asset</dt>
                <dd><Link className="text-indigo-600 hover:underline" href={`/assets/${t.assetId}`}>View asset</Link></dd></div>}
            </dl>
          </CardBody></Card>

          {isStaff && (
            <Card><CardHeader title="Manage ticket" /><CardBody className="space-y-4">
              <Field label="Status">
                <Select value={t.status} disabled={busy}
                  onChange={(e) => run(() => api.updateTicket(id, { status: e.target.value as TicketStatus }), "Status updated")}>
                  {STATUSES.map((s) => (
                    <option key={s} value={s} disabled={["RESOLVED", "CLOSED"].includes(s) && !canResolve}>
                      {label(s)}{["RESOLVED", "CLOSED"].includes(s) && !canResolve ? " (assignee/admin only)" : ""}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Priority">
                <Select value={t.priority} disabled={busy}
                  onChange={(e) => run(() => api.updateTicket(id, { priority: e.target.value as Priority }), "Priority updated")}>
                  {PRIORITIES.map((p) => <option key={p} value={p}>{label(p)}</option>)}
                </Select>
              </Field>
              <Field label="Assignee">
                <Select value={t.assignee?.id ?? ""} disabled={busy}
                  onChange={(e) => run(() => api.updateTicket(id, { assigneeId: e.target.value || null }), "Assignee updated")}>
                  <option value="">Unassigned</option>
                  {agents.map((a) => <option key={a.id} value={a.id}>{a.name} ({label(a.role)})</option>)}
                </Select>
              </Field>
            </CardBody></Card>
          )}

          <Card><CardHeader title="History" /><CardBody>
            {detail.history.length === 0 ? <p className="text-sm text-slate-500">No history yet.</p> : (
              <ol className="relative space-y-4 border-l border-slate-200 pl-4 dark:border-slate-800">
                {detail.history.map((h) => (
                  <li key={h.id} className="text-sm">
                    <span className="absolute -left-1.5 mt-1 h-3 w-3 rounded-full bg-indigo-500" />
                    <p><strong>{h.actor.name}</strong> · {h.action.replace(/[._]/g, " ")}</p>
                    <p className="text-slate-500">{fmtDate(h.createdAt)}</p>
                  </li>
                ))}
              </ol>
            )}
          </CardBody></Card>
        </div>
      </div>

      <ConfirmDialog open={confirmDelete} title="Delete this ticket?"
        message={`${t.code} and its comments will be permanently deleted.`} confirmLabel="Delete"
        onCancel={() => setConfirmDelete(false)}
        onConfirm={async () => {
          setConfirmDelete(false);
          try { await api.deleteTicket(id); toast("Ticket deleted"); router.push("/tickets"); }
          catch (e) { toast(errorMessage(e), "error"); }
        }} />
    </div>
  );
}
