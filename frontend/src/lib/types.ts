/** Types mirroring docs/api-contract.md exactly. */
export type Role = "ADMIN" | "AGENT" | "EMPLOYEE";
export type Category = "HARDWARE" | "SOFTWARE" | "NETWORK" | "ACCOUNT_ACCESS" | "PRINTERS" | "OTHER";
export type Priority = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
export type TicketStatus = "OPEN" | "IN_PROGRESS" | "PENDING" | "RESOLVED" | "CLOSED";
export type AssetCategory = "LAPTOP" | "DESKTOP" | "MONITOR" | "PRINTER" | "SMARTPHONE" | "NETWORKING" | "ACCESSORY";
export type AssetStatus = "AVAILABLE" | "ASSIGNED" | "MAINTENANCE" | "RETIRED";

export interface User { id: string; name: string; email: string; role: Role; isActive: boolean; createdAt: string }
export interface UserRef { id: string; name: string; email: string }

export interface Ticket {
  id: string; code: string; title: string; description: string;
  category: Category; priority: Priority; status: TicketStatus;
  creator: UserRef; assignee: UserRef | null; assetId: string | null;
  firstResponseAt: string | null; resolvedAt: string | null;
  slaResponseDue: string; slaResolutionDue: string;
  createdAt: string; updatedAt: string; commentCount: number;
}
export interface TicketComment { id: string; author: { id: string; name: string; role: Role }; body: string; isInternal: boolean; createdAt: string }
export interface Attachment { id: string; fileName: string; mimeType: string; sizeBytes: number; storageUrl: string; uploader: { id: string; name: string }; createdAt: string }
export interface ActivityEntry { id: string; action: string; details: unknown; actor: { id: string; name: string }; createdAt: string }
export interface TicketDetail { ticket: Ticket; comments: TicketComment[]; attachments: Attachment[]; history: ActivityEntry[] }

export interface Asset {
  id: string; code: string; name: string; category: AssetCategory; brand: string; model: string;
  serialNumber: string; purchaseDate: string | null; warrantyExpiry: string | null;
  status: AssetStatus; assignedTo: UserRef | null; notes: string | null;
  createdAt: string; updatedAt: string;
}
export interface AssetAssignment { id: string; user: { id: string; name: string }; assignedAt: string; returnedAt: string | null; note: string | null }
export interface AssetDetail { asset: Asset; assignments: AssetAssignment[] }

export interface Notification { id: string; type: string; title: string; body: string; ticketId: string | null; isRead: boolean; createdAt: string }

export interface DashboardStats {
  total: number; open: number; inProgress: number; pending: number; resolved: number; closed: number;
  critical: number; overdue: number; avgResolutionHours: number | null;
  byCategory: Record<Category, number>; byPriority: Record<Priority, number>;
  workload: { agent: { id: string; name: string }; openTickets: number }[];
  recentActivity: ActivityEntry[];
}

export interface Paged<T> { items: T[]; total: number; page: number; pageSize: number; totalPages: number }
export interface AuthResponse { user: User; token: string }

export interface TicketQuery { search?: string; status?: string; priority?: string; category?: string; assigneeId?: string; sort?: string; order?: string; page?: number; pageSize?: number }
export interface AssetQuery { search?: string; category?: string; status?: string; page?: number; pageSize?: number }

export const CATEGORIES: Category[] = ["HARDWARE", "SOFTWARE", "NETWORK", "ACCOUNT_ACCESS", "PRINTERS", "OTHER"];
export const PRIORITIES: Priority[] = ["LOW", "MEDIUM", "HIGH", "CRITICAL"];
export const STATUSES: TicketStatus[] = ["OPEN", "IN_PROGRESS", "PENDING", "RESOLVED", "CLOSED"];
export const ASSET_CATEGORIES: AssetCategory[] = ["LAPTOP", "DESKTOP", "MONITOR", "PRINTER", "SMARTPHONE", "NETWORKING", "ACCESSORY"];
export const ASSET_STATUSES: AssetStatus[] = ["AVAILABLE", "ASSIGNED", "MAINTENANCE", "RETIRED"];
export const ROLES: Role[] = ["ADMIN", "AGENT", "EMPLOYEE"];

/** Human labels: ACCOUNT_ACCESS -> "Account access". */
export const label = (v: string) => v.toLowerCase().replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase());
export const isOverdue = (t: Ticket) =>
  !["RESOLVED", "CLOSED"].includes(t.status) && new Date(t.slaResolutionDue).getTime() < Date.now();
export const fmtDate = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }) : "—";
export const fmtDay = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString(undefined, { dateStyle: "medium" }) : "—";
