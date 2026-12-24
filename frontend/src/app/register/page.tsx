"use client";
import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth, useToast } from "@/components/providers";
import { DemoBanner } from "@/components/demo-banner";
import { Button } from "@/components/ui/button";
import { Card, CardBody } from "@/components/ui/card";
import { Field, Input } from "@/components/ui/input";
import { errorMessage } from "@/lib/api";

export default function RegisterPage() {
  const { register } = useAuth();
  const toast = useToast();
  const router = useRouter();
  const [form, setForm] = useState({ name: "", email: "", password: "", confirm: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (form.name.trim().length < 2) errs.name = "Name must be at least 2 characters.";
    if (!/^\S+@\S+\.\S+$/.test(form.email)) errs.email = "Enter a valid email address.";
    if (form.password.length < 8) errs.password = "Password must be at least 8 characters.";
    if (form.password !== form.confirm) errs.confirm = "Passwords do not match.";
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    try {
      await register(form.name.trim(), form.email, form.password);
      toast("Account created — welcome!");
      router.push("/dashboard");
    } catch (err) {
      setErrors({ email: errorMessage(err) });
    } finally { setBusy(false); }
  }

  return (
    <main>
      <DemoBanner />
      <div className="mx-auto flex min-h-[90vh] max-w-md flex-col justify-center px-4 py-10">
        <h1 className="text-center text-3xl font-bold">🎧 HelpDesk Pro</h1>
        <p className="mt-2 text-center text-slate-500">Create an employee account</p>
        <Card className="mt-6"><CardBody>
          <form onSubmit={submit} className="space-y-4">
            <Field label="Full name" error={errors.name}><Input value={form.name} onChange={set("name")} autoComplete="name" /></Field>
            <Field label="Email" error={errors.email}><Input type="email" value={form.email} onChange={set("email")} autoComplete="email" /></Field>
            <Field label="Password" error={errors.password}><Input type="password" value={form.password} onChange={set("password")} autoComplete="new-password" /></Field>
            <Field label="Confirm password" error={errors.confirm}><Input type="password" value={form.confirm} onChange={set("confirm")} autoComplete="new-password" /></Field>
            <Button type="submit" disabled={busy} className="w-full">{busy ? "Creating…" : "Create account"}</Button>
          </form>
          <p className="mt-4 text-center text-sm text-slate-500">
            Already registered? <Link href="/login" className="font-medium text-indigo-600 hover:underline">Sign in</Link>
          </p>
        </CardBody></Card>
      </div>
    </main>
  );
}
