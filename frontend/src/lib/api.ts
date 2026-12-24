/**
 * Typed API client for docs/api-contract.md.
 * Demo mode: NEXT_PUBLIC_DEMO_MODE=true forces the in-browser mock
 * (src/lib/demo.ts); otherwise the real Express API is used and a network
 * failure (backend unreachable) falls back to demo mode. HTTP error
 * responses from a reachable backend are NOT masked.
 */
import { DemoError, demoApi } from "./demo";
import type {
  Asset, AssetDetail, AssetQuery, AuthResponse, Category, DashboardStats,
  Notification, Paged, Priority, Role, Ticket, TicketDetail, TicketQuery, User,
} from "./types";

const DEMO_FORCED = process.env.NEXT_PUBLIC_DEMO_MODE === "true";
let demoFallback = false;
export const isDemoMode = () => DEMO_FORCED || demoFallback;
export const DEMO_MODE_EVENT = "helpdesk-pro-demo-mode";

function activateDemoFallback() {
  if (!demoFallback) {
    demoFallback = true;
    if (typeof window !== "undefined") window.dispatchEvent(new Event(DEMO_MODE_EVENT));
  }
}
async function withFallback<T>(real: () => Promise<T>, demo: () => Promise<T>): Promise<T> {
  if (isDemoMode()) return demo();
  try {
    return await real();
  } catch (error) {
    if (error instanceof ApiError) throw error; // server answered: real error
    activateDemoFallback();
    return demo();
  }
}

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5001";
const TOKEN_KEY = "helpdesk-pro-token";
const USER_KEY = "helpdesk-pro-user";

export const getToken = () => (typeof window === "undefined" ? null : window.localStorage.getItem(TOKEN_KEY));
export function getStoredUser(): User | null {
  if (typeof window === "undefined") return null;
  const raw = window.localStorage.getItem(USER_KEY);
  try { return raw ? (JSON.parse(raw) as User) : null; } catch { return null; }
}
export function saveSession(auth: AuthResponse) {
  window.localStorage.setItem(TOKEN_KEY, auth.token);
  window.localStorage.setItem(USER_KEY, JSON.stringify(auth.user));
}
export function saveUser(user: User) { window.localStorage.setItem(USER_KEY, JSON.stringify(user)); }
export function clearSession() {
  window.localStorage.removeItem(TOKEN_KEY);
  window.localStorage.removeItem(USER_KEY);
}

export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message); }
}
/** Normalise demo + real errors to a displayable message. */
export const errorMessage = (e: unknown) =>
  e instanceof ApiError || e instanceof DemoError || e instanceof Error ? e.message : "Something went wrong";

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getToken();
  const response = await fetch(`${API_URL}${path}`, {
    ...init,
    credentials: "include", // httpOnly cookie auth, Bearer as well
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...init.headers,
    },
  });
  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    try {
      const body = (await response.json()) as { error?: { message?: string } };
      if (body.error?.message) message = body.error.message;
    } catch { /* non-JSON error body: keep generic message */ }
    throw new ApiError(response.status, message);
  }
  return (await response.json()) as T;
}
const qs = (params: Record<string, unknown>) => {
  const p = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => { if (v !== undefined && v !== "") p.set(k, String(v)); });
  const s = p.toString();
  return s ? `?${s}` : "";
};
const body = (data: unknown): RequestInit => ({ method: "POST", body: JSON.stringify(data) });
const patch = (data: unknown): RequestInit => ({ method: "PATCH", body: JSON.stringify(data) });

export const api = {
  login: (email: string, password: string) => withFallback(
    () => request<AuthResponse>("/api/auth/login", body({ email, password })),
    () => demoApi.login(email, password)),
  register: (name: string, email: string, password: string) => withFallback(
    () => request<AuthResponse>("/api/auth/register", body({ name, email, password })),
    () => demoApi.register(name, email, password)),
  logout: () => withFallback(
    () => request<{ ok: true }>("/api/auth/logout", body({})),
    () => demoApi.logout()),
  me: () => withFallback(() => request<{ user: User }>("/api/auth/me"), () => demoApi.me()),
  updateProfile: (name: string) => withFallback(
    () => request<{ user: User }>("/api/auth/profile", patch({ name })),
    () => demoApi.updateProfile(name)),
  changePassword: (currentPassword: string, newPassword: string) => withFallback(
    () => request<{ ok: true }>("/api/auth/change-password", body({ currentPassword, newPassword })),
    () => demoApi.changePassword(currentPassword, newPassword)),

  users: (role?: string, search?: string) => withFallback(
    () => request<{ items: User[] }>(`/api/users${qs({ role, search })}`),
    () => demoApi.users(role, search)),
  updateUser: (id: string, data: { role?: Role; isActive?: boolean; name?: string }) => withFallback(
    () => request<{ user: User }>(`/api/users/${id}`, patch(data)),
    () => demoApi.updateUser(id, data)),

  tickets: (q: TicketQuery = {}) => withFallback(
    () => request<Paged<Ticket>>(`/api/tickets${qs({ ...q })}`),
    () => demoApi.tickets(q)),
  createTicket: (data: { title: string; description: string; category: Category; priority: Priority; assetId?: string }) => withFallback(
    () => request<{ ticket: Ticket }>("/api/tickets", body(data)),
    () => demoApi.createTicket(data)),
  ticket: (id: string) => withFallback(
    () => request<TicketDetail>(`/api/tickets/${id}`),
    () => demoApi.ticket(id)),
  updateTicket: (id: string, data: Partial<{ title: string; description: string; category: Category; priority: Priority; status: Ticket["status"]; assigneeId: string | null }>) => withFallback(
    () => request<{ ticket: Ticket }>(`/api/tickets/${id}`, patch(data)),
    () => demoApi.updateTicket(id, data)),
  deleteTicket: (id: string) => withFallback(
    () => request<{ ok: true }>(`/api/tickets/${id}`, { method: "DELETE" }),
    () => demoApi.deleteTicket(id)),
  addComment: (id: string, commentBody: string, isInternal = false) => withFallback(
    () => request<{ comment: TicketDetail["comments"][number] }>(`/api/tickets/${id}/comments`, body({ body: commentBody, isInternal })),
    () => demoApi.addComment(id, commentBody, isInternal)),
  addAttachment: (id: string, data: { fileName: string; mimeType: string; sizeBytes: number; storageUrl: string }) => withFallback(
    () => request<{ attachment: TicketDetail["attachments"][number] }>(`/api/tickets/${id}/attachments`, body(data)),
    () => demoApi.addAttachment(id, data)),
  /** CSV export: real endpoint returns text/csv; demo generates it client-side. */
  exportTicketsCsv: async (q: TicketQuery = {}): Promise<Blob> => {
    if (isDemoMode()) return new Blob([await demoApi.exportCsv(q)], { type: "text/csv" });
    try {
      const token = getToken();
      const response = await fetch(`${API_URL}/api/tickets/export.csv${qs({ ...q, page: undefined, pageSize: undefined })}`, {
        credentials: "include",
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!response.ok) throw new ApiError(response.status, `Export failed (${response.status})`);
      return await response.blob();
    } catch (error) {
      if (error instanceof ApiError) throw error;
      activateDemoFallback();
      return new Blob([await demoApi.exportCsv(q)], { type: "text/csv" });
    }
  },

  assets: (q: AssetQuery = {}) => withFallback(
    () => request<Paged<Asset>>(`/api/assets${qs({ ...q })}`),
    () => demoApi.assets(q)),
  createAsset: (data: Omit<Asset, "id" | "code" | "assignedTo" | "createdAt" | "updatedAt">) => withFallback(
    () => request<{ asset: Asset }>("/api/assets", body(data)),
    () => demoApi.createAsset(data)),
  asset: (id: string) => withFallback(
    () => request<AssetDetail>(`/api/assets/${id}`),
    () => demoApi.asset(id)),
  updateAsset: (id: string, data: Partial<Asset>) => withFallback(
    () => request<{ asset: Asset }>(`/api/assets/${id}`, patch(data)),
    () => demoApi.updateAsset(id, data)),
  deleteAsset: (id: string) => withFallback(
    () => request<{ ok: true }>(`/api/assets/${id}`, { method: "DELETE" }),
    () => demoApi.deleteAsset(id)),
  assignAsset: (id: string, userId: string, note?: string) => withFallback(
    () => request<{ asset: Asset }>(`/api/assets/${id}/assign`, body({ userId, note })),
    () => demoApi.assignAsset(id, userId, note)),
  returnAsset: (id: string, note?: string) => withFallback(
    () => request<{ asset: Asset }>(`/api/assets/${id}/return`, body({ note })),
    () => demoApi.returnAsset(id, note)),

  dashboard: () => withFallback(
    () => request<DashboardStats>("/api/dashboard/stats"),
    () => demoApi.dashboard()),
  notifications: () => withFallback(
    () => request<{ items: Notification[]; unread: number }>("/api/notifications"),
    () => demoApi.notifications()),
  markNotificationRead: (id: string) => withFallback(
    () => request<{ ok: true }>(`/api/notifications/${id}/read`, patch({})),
    () => demoApi.markNotificationRead(id)),
  markAllNotificationsRead: () => withFallback(
    () => request<{ ok: true }>("/api/notifications/read-all", body({})),
    () => demoApi.markAllNotificationsRead()),
};
