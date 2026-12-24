import { z } from "zod";

// Enum values from docs/api-contract.md. They are validated here with zod so
// the rules hold identically on PostgreSQL (real Prisma enums) and on the
// SQLite fallback (String columns).
export const ROLES = ["ADMIN", "AGENT", "EMPLOYEE"] as const;
export const TICKET_CATEGORIES = [
  "HARDWARE",
  "SOFTWARE",
  "NETWORK",
  "ACCOUNT_ACCESS",
  "PRINTERS",
  "OTHER",
] as const;
export const PRIORITIES = ["LOW", "MEDIUM", "HIGH", "CRITICAL"] as const;
export const TICKET_STATUSES = [
  "OPEN",
  "IN_PROGRESS",
  "PENDING",
  "RESOLVED",
  "CLOSED",
] as const;
export const ASSET_CATEGORIES = [
  "LAPTOP",
  "DESKTOP",
  "MONITOR",
  "PRINTER",
  "SMARTPHONE",
  "NETWORKING",
  "ACCESSORY",
] as const;
export const ASSET_STATUSES = [
  "AVAILABLE",
  "ASSIGNED",
  "MAINTENANCE",
  "RETIRED",
] as const;

export type Role = (typeof ROLES)[number];
export type Priority = (typeof PRIORITIES)[number];

// ---- Auth ----
export const registerSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(200),
  password: z.string().min(8).max(200),
});

export const loginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1),
});

export const profileSchema = z.object({
  name: z.string().trim().min(2).max(100),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8).max(200),
});

// ---- Users (admin) ----
export const updateUserSchema = z
  .object({
    role: z.enum(ROLES).optional(),
    isActive: z.boolean().optional(),
    name: z.string().trim().min(2).max(100).optional(),
  })
  .refine((v) => Object.keys(v).length > 0, { message: "Nothing to update" });

// ---- Tickets ----
export const createTicketSchema = z.object({
  title: z.string().trim().min(3).max(200),
  description: z.string().trim().min(3).max(5000),
  category: z.enum(TICKET_CATEGORIES),
  priority: z.enum(PRIORITIES),
  assetId: z.string().min(1).optional().nullable(),
});

export const updateTicketSchema = z
  .object({
    title: z.string().trim().min(3).max(200).optional(),
    description: z.string().trim().min(3).max(5000).optional(),
    category: z.enum(TICKET_CATEGORIES).optional(),
    priority: z.enum(PRIORITIES).optional(),
    status: z.enum(TICKET_STATUSES).optional(),
    // null explicitly unassigns the ticket
    assigneeId: z.string().min(1).nullable().optional(),
  })
  .refine((v) => Object.keys(v).length > 0, { message: "Nothing to update" });

export const createCommentSchema = z.object({
  body: z.string().trim().min(1).max(5000),
  isInternal: z.boolean().optional().default(false),
});

export const createAttachmentSchema = z.object({
  fileName: z.string().trim().min(1).max(255),
  mimeType: z.string().trim().min(1).max(150),
  sizeBytes: z.number().int().positive(),
  storageUrl: z.string().trim().min(1).max(2000),
});

// ---- Assets ----
const optionalDate = z
  .string()
  .datetime({ offset: true })
  .or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/))
  .optional()
  .nullable();

export const createAssetSchema = z.object({
  name: z.string().trim().min(2).max(200),
  category: z.enum(ASSET_CATEGORIES),
  brand: z.string().trim().max(100).optional().nullable(),
  model: z.string().trim().max(100).optional().nullable(),
  serialNumber: z.string().trim().min(1).max(100),
  purchaseDate: optionalDate,
  warrantyExpiry: optionalDate,
  status: z.enum(ASSET_STATUSES).optional(),
  notes: z.string().trim().max(2000).optional().nullable(),
});

export const updateAssetSchema = createAssetSchema
  .partial()
  .refine((v) => Object.keys(v).length > 0, { message: "Nothing to update" });

export const assignAssetSchema = z.object({
  userId: z.string().min(1),
  note: z.string().trim().max(500).optional().nullable(),
});

export const returnAssetSchema = z.object({
  note: z.string().trim().max(500).optional().nullable(),
});

// ---- Shared query helpers ----
export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(10),
});
