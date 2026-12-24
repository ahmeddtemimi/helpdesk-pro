"use client";
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { api, clearSession, getStoredUser, getToken, saveSession, saveUser } from "@/lib/api";
import type { User } from "@/lib/types";

/* ---- Toasts (simple context, auto-dismiss) ---- */
interface Toast { id: number; message: string; kind: "success" | "error" }
const ToastContext = createContext<(message: string, kind?: Toast["kind"]) => void>(() => {});
export const useToast = () => useContext(ToastContext);

/* ---- Auth ---- */
interface AuthState {
  user: User | null; loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  setUser: (user: User) => void;
}
const AuthContext = createContext<AuthState | null>(null);
export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <Providers>");
  return ctx;
}

export function Providers({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [user, setUserState] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const toast = useCallback((message: string, kind: Toast["kind"] = "success") => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, message, kind }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4000);
  }, []);

  useEffect(() => {
    // Restore session: stored user first (instant), then verify with /auth/me.
    const stored = getStoredUser();
    if (stored && getToken()) {
      setUserState(stored);
      api.me().then(({ user: fresh }) => { setUserState(fresh); saveUser(fresh); })
        .catch(() => { clearSession(); setUserState(null); })
        .finally(() => setLoading(false));
    } else setLoading(false);
  }, []);

  const auth: AuthState = {
    user, loading,
    login: async (email, password) => { const res = await api.login(email, password); saveSession(res); setUserState(res.user); },
    register: async (name, email, password) => { const res = await api.register(name, email, password); saveSession(res); setUserState(res.user); },
    logout: async () => { try { await api.logout(); } finally { clearSession(); setUserState(null); } },
    setUser: (u) => { saveUser(u); setUserState(u); },
  };

  return (
    <AuthContext.Provider value={auth}>
      <ToastContext.Provider value={toast}>
        {children}
        <div className="fixed right-4 bottom-4 z-[60] space-y-2">
          {toasts.map((t) => (
            <div key={t.id} role="status"
              className={`rounded-lg px-4 py-3 text-sm text-white shadow-lg ${t.kind === "error" ? "bg-red-600" : "bg-slate-900 dark:bg-slate-700"}`}>
              {t.message}
            </div>
          ))}
        </div>
      </ToastContext.Provider>
    </AuthContext.Provider>
  );
}
