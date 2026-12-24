"use client";
import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "@/components/providers";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Field, Input, Select, Textarea } from "@/components/ui/input";
import { api, errorMessage } from "@/lib/api";
import { CATEGORIES, PRIORITIES, label, type Asset, type Category, type Priority } from "@/lib/types";

export default function NewTicketPage() {
  const router = useRouter();
  const toast = useToast();
  const [form, setForm] = useState({ title: "", description: "", category: "SOFTWARE" as Category, priority: "MEDIUM" as Priority, assetId: "" });
  const [assets, setAssets] = useState<Asset[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  useEffect(() => { api.assets({ pageSize: 100 }).then((r) => setAssets(r.items)).catch(() => {}); }, []);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (form.title.trim().length < 5) errs.title = "Title must be at least 5 characters.";
    if (form.description.trim().length < 10) errs.description = "Describe the issue in at least 10 characters.";
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    try {
      const { ticket } = await api.createTicket({
        title: form.title.trim(), description: form.description.trim(),
        category: form.category, priority: form.priority,
        ...(form.assetId ? { assetId: form.assetId } : {}),
      });
      toast(`Ticket ${ticket.code} created`);
      router.push(`/tickets/${ticket.id}`);
    } catch (err) { toast(errorMessage(err), "error"); } finally { setBusy(false); }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <h1 className="text-2xl font-bold">New ticket</h1>
      <Card>
        <CardHeader title="Describe your issue" />
        <CardBody>
          <form onSubmit={submit} className="space-y-4">
            <Field label="Title" error={errors.title}>
              <Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g. VPN drops every 10 minutes" />
            </Field>
            <Field label="Description" error={errors.description}>
              <Textarea rows={5} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="What happens, since when, what you already tried…" />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Category">
                <Select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value as Category })}>
                  {CATEGORIES.map((c) => <option key={c} value={c}>{label(c)}</option>)}
                </Select>
              </Field>
              <Field label="Priority">
                <Select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value as Priority })}>
                  {PRIORITIES.map((p) => <option key={p} value={p}>{label(p)}</option>)}
                </Select>
              </Field>
            </div>
            <Field label="Related asset (optional)">
              <Select value={form.assetId} onChange={(e) => setForm({ ...form, assetId: e.target.value })}>
                <option value="">None</option>
                {assets.map((a) => <option key={a.id} value={a.id}>{a.code} — {a.name}</option>)}
              </Select>
            </Field>
            <p className="text-xs text-slate-500">SLA deadlines are set automatically from the priority policy.</p>
            <div className="flex gap-2">
              <Button type="submit" disabled={busy}>{busy ? "Creating…" : "Create ticket"}</Button>
              <Button type="button" variant="outline" onClick={() => router.push("/tickets")}>Cancel</Button>
            </div>
          </form>
        </CardBody>
      </Card>
    </div>
  );
}
