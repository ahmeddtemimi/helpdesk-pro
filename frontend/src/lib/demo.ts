/**
 * In-browser demo mock implementing the exact API contract
 * (docs/api-contract.md) so the Vercel deployment works without a backend.
 * State lives in localStorage; business-rule visibility is enforced here the
 * same way the backend enforces it: employees see only their own tickets,
 * agents see assigned + unassigned queue, admins see all, internal comments
 * are hidden from employees. Demo passwords are plaintext seed data only —
 * the real backend hashes with bcrypt.
 */
import type {
  ActivityEntry, Asset, AssetDetail, AssetQuery, Attachment, AuthResponse,
  Category, DashboardStats, Notification, Paged, Priority, Role, Ticket,
  TicketComment, TicketDetail, TicketQuery, User,
} from "./types";
import { CATEGORIES, PRIORITIES, isOverdue } from "./types";

export class DemoError extends Error { constructor(public status: number, message: string) { super(message); } }
const fail = (status: number, message: string): never => { throw new DemoError(status, message); };

/** SLA policy (hours) per priority — mirrors the backend SlaPolicy seed. */
export const SLA_POLICY: Record<Priority, { responseHours: number; resolutionHours: number }> = {
  CRITICAL: { responseHours: 1, resolutionHours: 8 },
  HIGH: { responseHours: 4, resolutionHours: 24 },
  MEDIUM: { responseHours: 8, resolutionHours: 72 },
  LOW: { responseHours: 24, resolutionHours: 120 },
};

interface DbUser extends User { password: string }
interface DbTicket extends Omit<Ticket, "creator" | "assignee" | "commentCount"> { creatorId: string; assigneeId: string | null }
interface DbComment extends Omit<TicketComment, "author"> { ticketId: string; authorId: string }
interface DbAttachment extends Omit<Attachment, "uploader"> { ticketId: string; uploaderId: string }
interface DbAsset extends Omit<Asset, "assignedTo"> { assignedToId: string | null }
interface DbAssignment { id: string; assetId: string; userId: string; assignedAt: string; returnedAt: string | null; note: string | null }
interface DbActivity extends Omit<ActivityEntry, "actor"> { actorId: string; entityType: string; entityId: string }
interface Db {
  users: DbUser[]; tickets: DbTicket[]; comments: DbComment[]; attachments: DbAttachment[];
  assets: DbAsset[]; assignments: DbAssignment[]; notifications: (Notification & { userId: string })[];
  activity: DbActivity[]; seq: { ticket: number; asset: number; id: number };
}

const DB_KEY = "helpdesk-pro-demo-db-v1";
const hoursAgo = (h: number) => new Date(Date.now() - h * 3600_000).toISOString();
const addHours = (iso: string, h: number) => new Date(new Date(iso).getTime() + h * 3600_000).toISOString();

function seed(): Db {
  const u = (id: string, name: string, email: string, role: Role, password: string): DbUser =>
    ({ id, name, email, role, password, isActive: true, createdAt: hoursAgo(24 * 90) });
  const users = [
    u("u-admin", "Alice Admin", "admin@helpdesk.local", "ADMIN", "admin123"),
    u("u-agent1", "Adam Agent", "agent@helpdesk.local", "AGENT", "agent123"),
    u("u-agent2", "Sara Support", "sara@helpdesk.local", "AGENT", "agent123"),
    u("u-emp1", "Emma Employee", "employee@helpdesk.local", "EMPLOYEE", "employee123"),
    u("u-emp2", "Liam Martin", "liam@helpdesk.local", "EMPLOYEE", "employee123"),
    u("u-emp3", "Nora Chen", "nora@helpdesk.local", "EMPLOYEE", "employee123"),
  ];
  let n = 1000;
  const t = (title: string, description: string, category: Category, priority: Priority,
    status: Ticket["status"], creatorId: string, assigneeId: string | null, createdH: number,
    resolvedH?: number): DbTicket => {
    const createdAt = hoursAgo(createdH);
    return {
      id: `t-${++n}`, code: `HD-${n}`, title, description, category, priority, status,
      creatorId, assigneeId, assetId: null,
      firstResponseAt: assigneeId ? addHours(createdAt, 2) : null,
      resolvedAt: resolvedH !== undefined ? hoursAgo(resolvedH) : null,
      slaResponseDue: addHours(createdAt, SLA_POLICY[priority].responseHours),
      slaResolutionDue: addHours(createdAt, SLA_POLICY[priority].resolutionHours),
      createdAt, updatedAt: createdAt,
    };
  };
  const tickets = [
    t("VPN drops every 10 minutes", "Since Monday the VPN disconnects repeatedly, blocking access to internal tools.", "NETWORK", "CRITICAL", "IN_PROGRESS", "u-emp1", "u-agent1", 30),
    t("Laptop will not boot", "Black screen after power-on, fan spins but no display. Asset AST-001.", "HARDWARE", "HIGH", "OPEN", "u-emp1", null, 5),
    t("Password reset for accounting app", "Locked out after three failed attempts, need access before month-end closing.", "ACCOUNT_ACCESS", "HIGH", "PENDING", "u-emp2", "u-agent2", 50),
    t("Printer on 3rd floor jams constantly", "Paper jam on every second job, error code 13.20.", "PRINTERS", "MEDIUM", "IN_PROGRESS", "u-emp3", "u-agent1", 26),
    t("Outlook crashes on startup", "Crashes when opening shared mailbox since last update.", "SOFTWARE", "MEDIUM", "OPEN", "u-emp1", null, 90),
    t("New starter needs accounts", "Create email, VPN and CRM accounts for the new sales hire starting Monday.", "ACCOUNT_ACCESS", "LOW", "OPEN", "u-emp2", null, 10),
    t("Wi-Fi dead zone in meeting room B", "No signal in room B, calls drop during client meetings.", "NETWORK", "HIGH", "RESOLVED", "u-emp3", "u-agent2", 120, 70),
    t("Monitor flickering", "External monitor flickers at 60Hz, tried another cable.", "HARDWARE", "LOW", "RESOLVED", "u-emp1", "u-agent1", 200, 150),
    t("Excel macro error in finance sheet", "Run-time error 1004 when running the monthly report macro.", "SOFTWARE", "MEDIUM", "CLOSED", "u-emp2", "u-agent2", 300, 240),
    t("Server room temperature alert", "Monitoring reported 29°C in the server room, investigate cooling.", "HARDWARE", "CRITICAL", "OPEN", "u-emp3", null, 2),
    t("Mouse not detected after docking", "USB mouse stops working after undocking/redocking the laptop.", "HARDWARE", "LOW", "IN_PROGRESS", "u-emp1", "u-agent2", 40),
    t("Access to shared drive for project X", "Need read/write access to \\\\files\\project-x for the audit.", "ACCOUNT_ACCESS", "MEDIUM", "RESOLVED", "u-emp1", "u-agent1", 160, 140),
  ];
  const asset = (code: string, name: string, category: Asset["category"], brand: string, model: string,
    serial: string, status: Asset["status"], assignedToId: string | null): DbAsset => ({
    id: `a-${code}`, code, name, category, brand, model, serialNumber: serial,
    purchaseDate: hoursAgo(24 * 400), warrantyExpiry: hoursAgo(-24 * 330),
    status, assignedToId, notes: null, createdAt: hoursAgo(24 * 400), updatedAt: hoursAgo(24 * 30),
  });
  const assets = [
    asset("AST-001", "ThinkPad T14", "LAPTOP", "Lenovo", "T14 Gen 3", "SN-LEN-001", "ASSIGNED", "u-emp1"),
    asset("AST-002", "MacBook Pro 14", "LAPTOP", "Apple", "M3 Pro", "SN-APP-002", "ASSIGNED", "u-emp3"),
    asset("AST-003", "Dell UltraSharp 27", "MONITOR", "Dell", "U2723QE", "SN-DEL-003", "AVAILABLE", null),
    asset("AST-004", "HP LaserJet Pro", "PRINTER", "HP", "M404dn", "SN-HP-004", "MAINTENANCE", null),
    asset("AST-005", "iPhone 15", "SMARTPHONE", "Apple", "iPhone 15", "SN-APP-005", "AVAILABLE", null),
    asset("AST-006", "OptiPlex 7010", "DESKTOP", "Dell", "7010 SFF", "SN-DEL-006", "ASSIGNED", "u-emp2"),
    asset("AST-007", "Cisco switch 24p", "NETWORKING", "Cisco", "CBS350", "SN-CIS-007", "AVAILABLE", null),
    asset("AST-008", "Logitech MX Master", "ACCESSORY", "Logitech", "MX Master 3S", "SN-LOG-008", "RETIRED", null),
  ];
  const assignments: DbAssignment[] = assets.filter((a) => a.assignedToId).map((a, i) => ({
    id: `asg-${i + 1}`, assetId: a.id, userId: a.assignedToId!, assignedAt: hoursAgo(24 * 60), returnedAt: null, note: "Issued at onboarding",
  }));
  const comments: DbComment[] = [
    { id: "c-1", ticketId: tickets[0].id, authorId: "u-agent1", body: "Reproduced the drop; checking gateway logs now.", isInternal: false, createdAt: hoursAgo(28) },
    { id: "c-2", ticketId: tickets[0].id, authorId: "u-agent1", body: "Internal: suspect MTU issue on the new firewall firmware.", isInternal: true, createdAt: hoursAgo(27) },
    { id: "c-3", ticketId: tickets[3].id, authorId: "u-agent1", body: "Ordered replacement rollers, ETA tomorrow.", isInternal: false, createdAt: hoursAgo(20) },
  ];
  const activity: DbActivity[] = tickets.slice(0, 6).map((tk, i) => ({
    id: `act-${i + 1}`, actorId: tk.creatorId, action: "ticket.created",
    details: { code: tk.code, title: tk.title }, entityType: "Ticket", entityId: tk.id, createdAt: tk.createdAt,
  }));
  const notifications = [
    { id: "n-1", userId: "u-emp1", type: "ticket.updated", title: "Ticket HD-1001 updated", body: "Adam Agent commented on your ticket.", ticketId: tickets[0].id, isRead: false, createdAt: hoursAgo(28) },
    { id: "n-2", userId: "u-agent1", type: "ticket.assigned", title: "Ticket assigned to you", body: "HD-1004 Printer on 3rd floor jams constantly", ticketId: tickets[3].id, isRead: false, createdAt: hoursAgo(26) },
  ];
  return { users, tickets, comments, attachments: [], assets, assignments, notifications, activity, seq: { ticket: n, asset: 8, id: 100 } };
}

function load(): Db {
  try {
    const raw = window.localStorage.getItem(DB_KEY);
    if (raw) return JSON.parse(raw) as Db;
  } catch { /* corrupted storage: reseed */ }
  const db = seed(); save(db); return db;
}
const save = (db: Db) => window.localStorage.setItem(DB_KEY, JSON.stringify(db));
const nextId = (db: Db, prefix: string) => `${prefix}-${++db.seq.id}`;

const publicUser = (u: DbUser): User => ({ id: u.id, name: u.name, email: u.email, role: u.role, isActive: u.isActive, createdAt: u.createdAt });
const ref = (db: Db, id: string | null) => {
  const u = db.users.find((x) => x.id === id);
  return u ? { id: u.id, name: u.name, email: u.email } : null;
};
function toTicket(db: Db, t: DbTicket): Ticket {
  return { ...t, creator: ref(db, t.creatorId)!, assignee: ref(db, t.assigneeId),
    commentCount: db.comments.filter((c) => c.ticketId === t.id).length };
}
const toAsset = (db: Db, a: DbAsset): Asset => ({ ...a, assignedTo: ref(db, a.assignedToId) });

/** Current demo user from the token api.ts stored ("demo-<userId>"). */
function currentUser(db: Db): DbUser {
  const token = window.localStorage.getItem("helpdesk-pro-token") ?? "";
  const user = db.users.find((u) => `demo-${u.id}` === token && u.isActive);
  if (!user) fail(401, "Not authenticated");
  return user!;
}
function log(db: Db, actorId: string, action: string, entityType: string, entityId: string, details: unknown) {
  db.activity.unshift({ id: nextId(db, "act"), actorId, action, entityType, entityId, details, createdAt: new Date().toISOString() });
}
function notify(db: Db, userId: string | null, type: string, title: string, body: string, ticketId: string | null) {
  if (!userId) return;
  db.notifications.unshift({ id: nextId(db, "n"), userId, type, title, body, ticketId, isRead: false, createdAt: new Date().toISOString() });
}

/** Business-rule visibility (architecture.md). */
function visible(db: Db, user: DbUser): DbTicket[] {
  if (user.role === "ADMIN") return db.tickets;
  if (user.role === "AGENT") return db.tickets.filter((t) => t.assigneeId === user.id || t.assigneeId === null);
  return db.tickets.filter((t) => t.creatorId === user.id);
}
function findVisible(db: Db, user: DbUser, id: string): DbTicket {
  const t = visible(db, user).find((x) => x.id === id);
  if (!t) fail(404, "Ticket not found");
  return t!;
}
const priorityRank: Record<Priority, number> = { LOW: 0, MEDIUM: 1, HIGH: 2, CRITICAL: 3 };

function filterTickets(db: Db, user: DbUser, q: TicketQuery): DbTicket[] {
  let items = visible(db, user);
  if (q.search) { const s = q.search.toLowerCase(); items = items.filter((t) => `${t.code} ${t.title} ${t.description}`.toLowerCase().includes(s)); }
  if (q.status) items = items.filter((t) => t.status === q.status);
  if (q.priority) items = items.filter((t) => t.priority === q.priority);
  if (q.category) items = items.filter((t) => t.category === q.category);
  if (q.assigneeId) items = items.filter((t) => t.assigneeId === q.assigneeId);
  const dir = q.order === "asc" ? 1 : -1;
  items = [...items].sort((a, b) => {
    if (q.sort === "priority") return dir * (priorityRank[a.priority] - priorityRank[b.priority]);
    if (q.sort === "status") return dir * a.status.localeCompare(b.status);
    return dir * (new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
  });
  return items;
}
function paginate<T>(items: T[], page = 1, pageSize = 10): Paged<T> {
  const totalPages = Math.max(1, Math.ceil(items.length / pageSize));
  const p = Math.min(Math.max(1, page), totalPages);
  return { items: items.slice((p - 1) * pageSize, p * pageSize), total: items.length, page: p, pageSize, totalPages };
}
const csvCell = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
export function ticketsToCsv(tickets: Ticket[]): string {
  const head = ["code", "title", "category", "priority", "status", "creator", "assignee", "slaResolutionDue", "createdAt"];
  const rows = tickets.map((t) => [t.code, t.title, t.category, t.priority, t.status, t.creator.email, t.assignee?.email ?? "", t.slaResolutionDue, t.createdAt].map(csvCell).join(","));
  return [head.join(","), ...rows].join("\n");
}

export const demoApi = {
  async login(email: string, password: string): Promise<AuthResponse> {
    const db = load();
    const user = db.users.find((u) => u.email.toLowerCase() === email.toLowerCase() && u.password === password && u.isActive);
    if (!user) fail(401, "Invalid email or password");
    return { user: publicUser(user!), token: `demo-${user!.id}` };
  },
  async register(name: string, email: string, password: string): Promise<AuthResponse> {
    const db = load();
    if (db.users.some((u) => u.email.toLowerCase() === email.toLowerCase())) fail(409, "Email already registered");
    const user: DbUser = { id: nextId(db, "u"), name, email, password, role: "EMPLOYEE", isActive: true, createdAt: new Date().toISOString() };
    db.users.push(user); save(db);
    return { user: publicUser(user), token: `demo-${user.id}` };
  },
  async logout() { return { ok: true }; },
  async me() { const db = load(); return { user: publicUser(currentUser(db)) }; },
  async updateProfile(name: string) {
    const db = load(); const user = currentUser(db); user.name = name; save(db);
    return { user: publicUser(user) };
  },
  async changePassword(currentPassword: string, newPassword: string) {
    const db = load(); const user = currentUser(db);
    if (user.password !== currentPassword) fail(400, "Current password is incorrect");
    user.password = newPassword; save(db); return { ok: true };
  },

  async users(role?: string, search?: string) {
    const db = load(); const me = currentUser(db);
    if (me.role === "EMPLOYEE") fail(403, "Forbidden");
    let items = db.users;
    if (role) items = items.filter((u) => u.role === role);
    if (search) items = items.filter((u) => `${u.name} ${u.email}`.toLowerCase().includes(search.toLowerCase()));
    return { items: items.map(publicUser) };
  },
  async updateUser(id: string, patch: { role?: Role; isActive?: boolean; name?: string }) {
    const db = load(); const me = currentUser(db);
    if (me.role !== "ADMIN") fail(403, "Forbidden");
    const user = db.users.find((u) => u.id === id); if (!user) fail(404, "User not found");
    Object.assign(user!, patch); save(db);
    return { user: publicUser(user!) };
  },

  async tickets(q: TicketQuery) {
    const db = load(); const me = currentUser(db);
    return paginate(filterTickets(db, me, q).map((t) => toTicket(db, t)), q.page, q.pageSize);
  },
  async createTicket(input: { title: string; description: string; category: Category; priority: Priority; assetId?: string }) {
    const db = load(); const me = currentUser(db);
    const now = new Date().toISOString();
    const ticket: DbTicket = {
      id: nextId(db, "t"), code: `HD-${++db.seq.ticket}`, ...input, assetId: input.assetId ?? null,
      status: "OPEN", creatorId: me.id, assigneeId: null, firstResponseAt: null, resolvedAt: null,
      slaResponseDue: addHours(now, SLA_POLICY[input.priority].responseHours),
      slaResolutionDue: addHours(now, SLA_POLICY[input.priority].resolutionHours),
      createdAt: now, updatedAt: now,
    };
    db.tickets.unshift(ticket);
    log(db, me.id, "ticket.created", "Ticket", ticket.id, { code: ticket.code, title: ticket.title });
    save(db);
    return { ticket: toTicket(db, ticket) };
  },
  async ticket(id: string): Promise<TicketDetail> {
    const db = load(); const me = currentUser(db);
    const t = findVisible(db, me, id);
    const comments = db.comments.filter((c) => c.ticketId === id)
      .filter((c) => me.role !== "EMPLOYEE" || !c.isInternal) // internal hidden from employees
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
      .map((c) => ({ id: c.id, body: c.body, isInternal: c.isInternal, createdAt: c.createdAt,
        author: { id: c.authorId, name: ref(db, c.authorId)?.name ?? "Unknown",
          role: db.users.find((u) => u.id === c.authorId)?.role ?? "EMPLOYEE" as Role } }));
    const attachments = db.attachments.filter((a) => a.ticketId === id)
      .map((a) => ({ ...a, uploader: { id: a.uploaderId, name: ref(db, a.uploaderId)?.name ?? "Unknown" } }));
    const history = db.activity.filter((a) => a.entityType === "Ticket" && a.entityId === id)
      .map((a) => ({ id: a.id, action: a.action, details: a.details, createdAt: a.createdAt,
        actor: { id: a.actorId, name: ref(db, a.actorId)?.name ?? "Unknown" } }));
    return { ticket: toTicket(db, t), comments, attachments, history };
  },
  async updateTicket(id: string, patch: Partial<{ title: string; description: string; category: Category; priority: Priority; status: Ticket["status"]; assigneeId: string | null }>) {
    const db = load(); const me = currentUser(db);
    const t = findVisible(db, me, id);
    if (me.role === "EMPLOYEE") {
      // Employees may edit their own ticket and reopen a resolved one only.
      if (patch.assigneeId !== undefined || patch.priority !== undefined) fail(403, "Only agents/admins can assign or reprioritise");
      if (patch.status && !(t.status === "RESOLVED" && patch.status === "OPEN")) fail(403, "Employees can only reopen a resolved ticket");
    }
    if (patch.status && ["RESOLVED", "CLOSED"].includes(patch.status) && me.role !== "ADMIN" && t.assigneeId !== me.id)
      fail(403, "Only the assignee or an admin can resolve/close");
    const before = { status: t.status, assigneeId: t.assigneeId };
    Object.assign(t, patch); t.updatedAt = new Date().toISOString();
    if (patch.status === "RESOLVED") t.resolvedAt = t.updatedAt;
    if (patch.status === "OPEN") t.resolvedAt = null;
    log(db, me.id, "ticket.updated", "Ticket", t.id, { code: t.code, patch });
    if (patch.assigneeId && patch.assigneeId !== before.assigneeId)
      notify(db, patch.assigneeId, "ticket.assigned", "Ticket assigned to you", `${t.code} ${t.title}`, t.id);
    if (patch.status && patch.status !== before.status)
      notify(db, t.creatorId === me.id ? t.assigneeId : t.creatorId, "ticket.status", `Ticket ${t.code} ${patch.status.toLowerCase().replace("_", " ")}`, t.title, t.id);
    save(db);
    return { ticket: toTicket(db, t) };
  },
  async deleteTicket(id: string) {
    const db = load(); const me = currentUser(db);
    const t = findVisible(db, me, id);
    if (!(me.role === "ADMIN" || (t.creatorId === me.id && t.status === "OPEN"))) fail(403, "Forbidden");
    db.tickets = db.tickets.filter((x) => x.id !== id);
    db.comments = db.comments.filter((c) => c.ticketId !== id);
    log(db, me.id, "ticket.deleted", "Ticket", id, { code: t.code }); save(db);
    return { ok: true };
  },
  async addComment(id: string, body: string, isInternal = false) {
    const db = load(); const me = currentUser(db);
    const t = findVisible(db, me, id);
    const comment: DbComment = { id: nextId(db, "c"), ticketId: id, authorId: me.id, body,
      isInternal: me.role === "EMPLOYEE" ? false : isInternal, createdAt: new Date().toISOString() };
    db.comments.push(comment);
    if (!t.firstResponseAt && me.role !== "EMPLOYEE") t.firstResponseAt = comment.createdAt;
    log(db, me.id, "ticket.commented", "Ticket", id, { code: t.code, isInternal: comment.isInternal });
    notify(db, me.id === t.creatorId ? t.assigneeId : t.creatorId, "ticket.comment", `New comment on ${t.code}`, body.slice(0, 120), id);
    save(db);
    return { comment: { id: comment.id, body, isInternal: comment.isInternal, createdAt: comment.createdAt,
      author: { id: me.id, name: me.name, role: me.role } } };
  },
  async addAttachment(id: string, input: { fileName: string; mimeType: string; sizeBytes: number; storageUrl: string }) {
    const db = load(); const me = currentUser(db); findVisible(db, me, id);
    const att: DbAttachment = { id: nextId(db, "att"), ticketId: id, uploaderId: me.id, ...input, createdAt: new Date().toISOString() };
    db.attachments.push(att);
    log(db, me.id, "ticket.attachment_added", "Ticket", id, { fileName: input.fileName }); save(db);
    return { attachment: { ...att, uploader: { id: me.id, name: me.name } } };
  },
  async exportCsv(q: TicketQuery): Promise<string> {
    const db = load(); const me = currentUser(db);
    return ticketsToCsv(filterTickets(db, me, q).map((t) => toTicket(db, t)));
  },

  async assets(q: AssetQuery) {
    const db = load(); currentUser(db);
    let items = db.assets;
    if (q.search) items = items.filter((a) => `${a.code} ${a.name} ${a.brand} ${a.model} ${a.serialNumber}`.toLowerCase().includes(q.search!.toLowerCase()));
    if (q.category) items = items.filter((a) => a.category === q.category);
    if (q.status) items = items.filter((a) => a.status === q.status);
    return paginate(items.map((a) => toAsset(db, a)), q.page, q.pageSize);
  },
  async createAsset(input: Omit<Asset, "id" | "code" | "assignedTo" | "createdAt" | "updatedAt">) {
    const db = load(); const me = currentUser(db);
    if (me.role === "EMPLOYEE") fail(403, "Forbidden");
    if (db.assets.some((a) => a.serialNumber === input.serialNumber)) fail(409, "Serial number already exists");
    const now = new Date().toISOString();
    const assetRow: DbAsset = { ...input, id: nextId(db, "a"), code: `AST-${String(++db.seq.asset).padStart(3, "0")}`,
      assignedToId: null, createdAt: now, updatedAt: now };
    db.assets.unshift(assetRow);
    log(db, me.id, "asset.created", "Asset", assetRow.id, { code: assetRow.code }); save(db);
    return { asset: toAsset(db, assetRow) };
  },
  async asset(id: string): Promise<AssetDetail> {
    const db = load(); currentUser(db);
    const a = db.assets.find((x) => x.id === id); if (!a) fail(404, "Asset not found");
    const assignments = db.assignments.filter((x) => x.assetId === id)
      .map((x) => ({ id: x.id, assignedAt: x.assignedAt, returnedAt: x.returnedAt, note: x.note,
        user: { id: x.userId, name: ref(db, x.userId)?.name ?? "Unknown" } }));
    return { asset: toAsset(db, a!), assignments };
  },
  async updateAsset(id: string, patch: Partial<Asset>) {
    const db = load(); const me = currentUser(db);
    if (me.role === "EMPLOYEE") fail(403, "Forbidden");
    const a = db.assets.find((x) => x.id === id); if (!a) fail(404, "Asset not found");
    const { assignedTo: _ignored, ...rest } = patch; void _ignored;
    Object.assign(a!, rest); a!.updatedAt = new Date().toISOString(); save(db);
    return { asset: toAsset(db, a!) };
  },
  async deleteAsset(id: string) {
    const db = load(); const me = currentUser(db);
    if (me.role !== "ADMIN") fail(403, "Forbidden");
    db.assets = db.assets.filter((a) => a.id !== id); save(db);
    return { ok: true };
  },
  async assignAsset(id: string, userId: string, note?: string) {
    const db = load(); const me = currentUser(db);
    if (me.role === "EMPLOYEE") fail(403, "Forbidden");
    const a = db.assets.find((x) => x.id === id); if (!a) fail(404, "Asset not found");
    if (a!.status === "ASSIGNED") fail(409, "Asset is already assigned; return it first");
    a!.status = "ASSIGNED"; a!.assignedToId = userId; a!.updatedAt = new Date().toISOString();
    db.assignments.unshift({ id: nextId(db, "asg"), assetId: id, userId, assignedAt: a!.updatedAt, returnedAt: null, note: note ?? null });
    log(db, me.id, "asset.assigned", "Asset", id, { code: a!.code, userId }); save(db);
    return { asset: toAsset(db, a!) };
  },
  async returnAsset(id: string, note?: string) {
    const db = load(); const me = currentUser(db);
    if (me.role === "EMPLOYEE") fail(403, "Forbidden");
    const a = db.assets.find((x) => x.id === id); if (!a) fail(404, "Asset not found");
    const open = db.assignments.find((x) => x.assetId === id && !x.returnedAt);
    if (open) { open.returnedAt = new Date().toISOString(); if (note) open.note = note; }
    a!.status = "AVAILABLE"; a!.assignedToId = null; a!.updatedAt = new Date().toISOString();
    log(db, me.id, "asset.returned", "Asset", id, { code: a!.code }); save(db);
    return { asset: toAsset(db, a!) };
  },

  async dashboard(): Promise<DashboardStats> {
    const db = load(); const me = currentUser(db);
    const items = visible(db, me).map((t) => toTicket(db, t));
    const count = (s: Ticket["status"]) => items.filter((t) => t.status === s).length;
    const resolved = items.filter((t) => t.resolvedAt);
    const byCategory = Object.fromEntries(CATEGORIES.map((c) => [c, items.filter((t) => t.category === c).length])) as DashboardStats["byCategory"];
    const byPriority = Object.fromEntries(PRIORITIES.map((p) => [p, items.filter((t) => t.priority === p).length])) as DashboardStats["byPriority"];
    const agents = db.users.filter((u) => u.role === "AGENT" || u.role === "ADMIN");
    const visibleIds = new Set(items.map((t) => t.id));
    return {
      total: items.length, open: count("OPEN"), inProgress: count("IN_PROGRESS"), pending: count("PENDING"),
      resolved: count("RESOLVED"), closed: count("CLOSED"),
      critical: items.filter((t) => t.priority === "CRITICAL" && !["RESOLVED", "CLOSED"].includes(t.status)).length,
      overdue: items.filter(isOverdue).length,
      avgResolutionHours: resolved.length
        ? Math.round((resolved.reduce((sum, t) => sum + (new Date(t.resolvedAt!).getTime() - new Date(t.createdAt).getTime()) / 3600_000, 0) / resolved.length) * 10) / 10
        : null,
      byCategory, byPriority,
      workload: agents.map((a) => ({ agent: { id: a.id, name: a.name },
        openTickets: db.tickets.filter((t) => t.assigneeId === a.id && !["RESOLVED", "CLOSED"].includes(t.status)).length }))
        .sort((x, y) => y.openTickets - x.openTickets),
      recentActivity: db.activity
        .filter((a) => a.entityType !== "Ticket" || visibleIds.has(a.entityId))
        .slice(0, 10)
        .map((a) => ({ id: a.id, action: a.action, details: a.details, createdAt: a.createdAt,
          actor: { id: a.actorId, name: ref(db, a.actorId)?.name ?? "Unknown" } })),
    };
  },
  async notifications() {
    const db = load(); const me = currentUser(db);
    const items = db.notifications.filter((n) => n.userId === me.id);
    return { items: items.map(({ userId: _u, ...n }) => { void _u; return n; }), unread: items.filter((n) => !n.isRead).length };
  },
  async markNotificationRead(id: string) {
    const db = load(); const me = currentUser(db);
    const n = db.notifications.find((x) => x.id === id && x.userId === me.id);
    if (n) n.isRead = true; save(db); return { ok: true };
  },
  async markAllNotificationsRead() {
    const db = load(); const me = currentUser(db);
    db.notifications.forEach((n) => { if (n.userId === me.id) n.isRead = true; }); save(db);
    return { ok: true };
  },
  async activity(limit = 20) {
    const db = load(); const me = currentUser(db);
    if (me.role === "EMPLOYEE") fail(403, "Forbidden");
    return { items: db.activity.slice(0, limit).map((a) => ({ id: a.id, action: a.action, details: a.details,
      createdAt: a.createdAt, actor: { id: a.actorId, name: ref(db, a.actorId)?.name ?? "Unknown" } })) };
  },
};
