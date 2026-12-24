"use client";
import { useEffect, useState, type FormEvent } from "react";
import { useAuth, useToast } from "@/components/providers";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Field, Input } from "@/components/ui/input";
import { api, errorMessage } from "@/lib/api";
import { fmtDay, label } from "@/lib/types";

export default function ProfilePage() {
  const { user, setUser } = useAuth();
  const toast = useToast();
  const [name, setName] = useState("");
  const [passwords, setPasswords] = useState({ current: "", next: "", confirm: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  useEffect(() => { if (user) setName(user.name); }, [user]);
  if (!user) return null;

  async function saveName(e: FormEvent) {
    e.preventDefault();
    if (name.trim().length < 2) { setErrors({ name: "Name must be at least 2 characters." }); return; }
    setBusy(true);
    try {
      const { user: updated } = await api.updateProfile(name.trim());
      setUser(updated); toast("Profile updated");
    } catch (err) { toast(errorMessage(err), "error"); } finally { setBusy(false); }
  }
  async function changePassword(e: FormEvent) {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!passwords.current) errs.current = "Enter your current password.";
    if (passwords.next.length < 8) errs.next = "New password must be at least 8 characters.";
    if (passwords.next !== passwords.confirm) errs.confirm = "Passwords do not match.";
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    try {
      await api.changePassword(passwords.current, passwords.next);
      setPasswords({ current: "", next: "", confirm: "" });
      toast("Password changed");
    } catch (err) { setErrors({ current: errorMessage(err) }); } finally { setBusy(false); }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <h1 className="text-2xl font-bold">Profile & settings</h1>
      <Card><CardHeader title="Account" /><CardBody>
        <dl className="grid gap-4 text-sm sm:grid-cols-2">
          <div><dt className="text-slate-500">Email</dt><dd>{user.email}</dd></div>
          <div><dt className="text-slate-500">Role</dt><dd><Badge tone="violet">{label(user.role)}</Badge></dd></div>
          <div><dt className="text-slate-500">Status</dt><dd>{user.isActive ? "Active" : "Deactivated"}</dd></div>
          <div><dt className="text-slate-500">Member since</dt><dd>{fmtDay(user.createdAt)}</dd></div>
        </dl>
      </CardBody></Card>

      <Card><CardHeader title="Edit name" /><CardBody>
        <form onSubmit={saveName} className="flex flex-wrap items-end gap-3">
          <div className="min-w-56 flex-1">
            <Field label="Full name" error={errors.name}>
              <Input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
            </Field>
          </div>
          <Button type="submit" disabled={busy || name.trim() === user.name}>Save</Button>
        </form>
      </CardBody></Card>

      <Card><CardHeader title="Change password" /><CardBody>
        <form onSubmit={changePassword} className="space-y-4">
          <Field label="Current password" error={errors.current}>
            <Input type="password" value={passwords.current} autoComplete="current-password"
              onChange={(e) => setPasswords({ ...passwords, current: e.target.value })} />
          </Field>
          <Field label="New password" error={errors.next}>
            <Input type="password" value={passwords.next} autoComplete="new-password"
              onChange={(e) => setPasswords({ ...passwords, next: e.target.value })} />
          </Field>
          <Field label="Confirm new password" error={errors.confirm}>
            <Input type="password" value={passwords.confirm} autoComplete="new-password"
              onChange={(e) => setPasswords({ ...passwords, confirm: e.target.value })} />
          </Field>
          <Button type="submit" disabled={busy}>Change password</Button>
        </form>
      </CardBody></Card>
    </div>
  );
}
