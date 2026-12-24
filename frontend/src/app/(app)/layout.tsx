"use client";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/components/providers";
import { DemoBanner } from "@/components/demo-banner";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/feedback";
import { api } from "@/lib/api";
import { label, type Role } from "@/lib/types";

const NAV: { href: string; label: string; icon: string; roles?: Role[] }[] = [
  { href: "/dashboard", label: "Dashboard", icon: "📊" },
  { href: "/tickets", label: "Tickets", icon: "🎫" },
  { href: "/tickets/new", label: "New ticket", icon: "➕" },
  { href: "/assets", label: "Assets", icon: "💻" },
  { href: "/users", label: "Users", icon: "👥", roles: ["ADMIN"] },
  { href: "/notifications", label: "Notifications", icon: "🔔" },
  { href: "/profile", label: "Profile", icon: "👤" },
];

function ThemeToggle() {
  const [dark, setDark] = useState(false);
  useEffect(() => setDark(document.documentElement.classList.contains("dark")), []);
  const toggle = () => {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle("dark", next);
    window.localStorage.setItem("helpdesk-pro-theme", next ? "dark" : "light");
  };
  return (
    <button onClick={toggle} aria-label="Toggle dark mode"
      className="rounded-md p-2 hover:bg-slate-100 dark:hover:bg-slate-800">{dark ? "☀️" : "🌙"}</button>
  );
}

export default function AppLayout({ children }: { children: ReactNode }) {
  const { user, loading, logout } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [unread, setUnread] = useState(0);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => { if (!loading && !user) router.replace("/login"); }, [user, loading, router]);
  const refreshUnread = useCallback(() => {
    api.notifications().then((r) => setUnread(r.unread)).catch(() => {});
  }, []);
  useEffect(() => {
    if (!user) return;
    refreshUnread();
    const timer = setInterval(refreshUnread, 30_000);
    return () => clearInterval(timer);
  }, [user, pathname, refreshUnread]);

  if (loading || !user) {
    return <div className="mx-auto max-w-3xl space-y-3 p-10"><Skeleton className="h-10" /><Skeleton className="h-64" /></div>;
  }
  const nav = NAV.filter((item) => !item.roles || item.roles.includes(user.role));

  return (
    <div className="min-h-screen">
      <DemoBanner />
      <div className="flex">
        {/* Sidebar: static on desktop, slide-over on mobile */}
        {sidebarOpen && <div className="fixed inset-0 z-30 bg-black/40 lg:hidden" onClick={() => setSidebarOpen(false)} />}
        <aside className={`fixed inset-y-0 left-0 z-40 w-60 shrink-0 border-r border-slate-200 bg-white transition-transform dark:border-slate-800 dark:bg-slate-900 lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 ${sidebarOpen ? "translate-x-0" : "-translate-x-full"}`}>
          <div className="px-5 py-5 text-lg font-bold">🎧 HelpDesk Pro</div>
          <nav className="space-y-1 px-3">
            {nav.map((item) => (
              <Link key={item.href} href={item.href} onClick={() => setSidebarOpen(false)}
                className={`flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium ${
                  pathname === item.href || (item.href === "/tickets" && pathname.startsWith("/tickets/") && pathname !== "/tickets/new")
                    ? "bg-indigo-50 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300"
                    : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"}`}>
                <span>{item.icon}</span>{item.label}
                {item.href === "/notifications" && unread > 0 && <Badge tone="red">{unread}</Badge>}
              </Link>
            ))}
          </nav>
        </aside>

        <div className="min-w-0 flex-1">
          <header className="sticky top-0 z-20 flex items-center gap-2 border-b border-slate-200 bg-white/90 px-4 py-3 backdrop-blur dark:border-slate-800 dark:bg-slate-900/90">
            <button className="rounded-md p-2 hover:bg-slate-100 dark:hover:bg-slate-800 lg:hidden"
              aria-label="Open menu" onClick={() => setSidebarOpen(true)}>☰</button>
            <div className="flex-1" />
            <ThemeToggle />
            <Link href="/notifications" aria-label={`Notifications (${unread} unread)`}
              className="relative rounded-md p-2 hover:bg-slate-100 dark:hover:bg-slate-800">
              🔔
              {unread > 0 && (
                <span className="absolute -top-0.5 -right-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1 text-xs font-bold text-white">{unread}</span>
              )}
            </Link>
            <div className="relative">
              <button onClick={() => setMenuOpen((o) => !o)}
                className="flex items-center gap-2 rounded-md px-2 py-1 hover:bg-slate-100 dark:hover:bg-slate-800">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-indigo-600 text-sm font-bold text-white">
                  {user.name.charAt(0).toUpperCase()}
                </span>
                <span className="hidden text-left sm:block">
                  <span className="block text-sm font-medium">{user.name}</span>
                  <span className="block text-xs text-slate-500">{label(user.role)}</span>
                </span>
              </button>
              {menuOpen && (
                <div className="absolute right-0 mt-2 w-48 rounded-lg border border-slate-200 bg-white py-1 shadow-lg dark:border-slate-700 dark:bg-slate-900">
                  <Link href="/profile" onClick={() => setMenuOpen(false)}
                    className="block px-4 py-2 text-sm hover:bg-slate-100 dark:hover:bg-slate-800">Profile & settings</Link>
                  <button onClick={async () => { await logout(); router.push("/login"); }}
                    className="block w-full px-4 py-2 text-left text-sm hover:bg-slate-100 dark:hover:bg-slate-800">Log out</button>
                </div>
              )}
            </div>
          </header>
          <main className="mx-auto max-w-6xl px-4 py-6">{children}</main>
        </div>
      </div>
    </div>
  );
}
