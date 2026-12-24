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

const DEMO_ACCOUNTS = [
  { role: "Admin", email: "admin@helpdesk.local", password: "admin123" },
  { role: "Agent", email: "agent@helpdesk.local", password: "agent123" },
  { role: "Employee", email: "employee@helpdesk.local", password: "employee123" },
];

export default function LoginPage() {
  const { login } = useAuth();
  const toast = useToast();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    if (!/^\S+@\S+\.\S+$/.test(email)) return setError("Enter a valid email address.");
    if (!password) return setError("Enter your password.");
    setBusy(true);
    try {
      await login(email, password);
      toast("Welcome back!");
      router.push("/dashboard");
    } catch (err) {
      setError(errorMessage(err));
    } finally { setBusy(false); }
  }

  return (
    <main>
      <DemoBanner />
      <div className="mx-auto flex min-h-[90vh] max-w-md flex-col justify-center px-4 py-10">
        <h1 className="text-center text-3xl font-bold">🎧 HelpDesk Pro</h1>
        <p className="mt-2 text-center text-slate-500">Sign in to your support workspace</p>
        <Card className="mt-6">
          <CardBody>
            <form onSubmit={submit} className="space-y-4">
              <Field label="Email"><Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" /></Field>
              <Field label="Password"><Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" /></Field>
              {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}
              <Button type="submit" disabled={busy} className="w-full">{busy ? "Signing in…" : "Sign in"}</Button>
            </form>
            <p className="mt-4 text-center text-sm text-slate-500">
              No account? <Link href="/register" className="font-medium text-indigo-600 hover:underline">Register</Link>
            </p>
          </CardBody>
        </Card>
        <Card className="mt-4">
          <CardBody>
            <p className="text-sm font-medium">Demo accounts (click to fill)</p>
            <ul className="mt-2 space-y-1 text-sm">
              {DEMO_ACCOUNTS.map((a) => (
                <li key={a.email}>
                  <button className="text-indigo-600 hover:underline dark:text-indigo-400"
                    onClick={() => { setEmail(a.email); setPassword(a.password); }}>
                    {a.role}: {a.email} / {a.password}
                  </button>
                </li>
              ))}
            </ul>
          </CardBody>
        </Card>
      </div>
    </main>
  );
}
