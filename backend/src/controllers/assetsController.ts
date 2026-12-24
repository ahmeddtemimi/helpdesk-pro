import { Request, Response } from "express";
import prisma from "../lib/prisma";
import { badRequest, conflict, notFound } from "../lib/errors";
import { serializeAsset } from "../lib/serializers";
import {
  ASSET_CATEGORIES,
  ASSET_STATUSES,
  assignAssetSchema,
  createAssetSchema,
  paginationSchema,
  returnAssetSchema,
  updateAssetSchema,
} from "../lib/validation";
import { logActivity } from "../services/activity";

const assetInclude = {
  assignedTo: { select: { id: true, name: true, email: true } },
} as const;

// Next human-readable code: AST-001, AST-002, ...
async function nextAssetCode(): Promise<string> {
  const last = await prisma.asset.findFirst({
    orderBy: { code: "desc" },
    select: { code: true },
  });
  const lastNumber = last ? parseInt(last.code.replace("AST-", ""), 10) : 0;
  const next = (Number.isNaN(lastNumber) ? 0 : lastNumber) + 1;
  return `AST-${String(next).padStart(3, "0")}`;
}

function toDate(value: string | null | undefined): Date | null | undefined {
  if (value === undefined) return undefined;
  return value === null ? null : new Date(value);
}

// GET /api/assets?search=&category=&status=&page=&pageSize=
export async function listAssets(req: Request, res: Response): Promise<void> {
  const q = req.query as Record<string, string | undefined>;
  const { page, pageSize } = paginationSchema.parse(req.query);

  const where: any = {};
  if (q.search) {
    where.OR = [
      { name: { contains: q.search } },
      { code: { contains: q.search } },
      { serialNumber: { contains: q.search } },
      { brand: { contains: q.search } },
      { model: { contains: q.search } },
    ];
  }
  if (q.category) {
    if (!ASSET_CATEGORIES.includes(q.category as any)) throw badRequest(`Invalid category: ${q.category}`);
    where.category = q.category;
  }
  if (q.status) {
    if (!ASSET_STATUSES.includes(q.status as any)) throw badRequest(`Invalid status: ${q.status}`);
    where.status = q.status;
  }

  const [total, items] = await Promise.all([
    prisma.asset.count({ where }),
    prisma.asset.findMany({
      where,
      include: assetInclude,
      orderBy: { code: "asc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
  ]);

  res.json({
    items: items.map(serializeAsset),
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  });
}

// POST /api/assets — ADMIN|AGENT
export async function createAsset(req: Request, res: Response): Promise<void> {
  const data = createAssetSchema.parse(req.body);

  const duplicate = await prisma.asset.findUnique({ where: { serialNumber: data.serialNumber } });
  if (duplicate) throw conflict("An asset with this serial number already exists");

  const asset = await prisma.asset.create({
    data: {
      code: await nextAssetCode(),
      name: data.name,
      category: data.category as any,
      brand: data.brand ?? null,
      model: data.model ?? null,
      serialNumber: data.serialNumber,
      purchaseDate: toDate(data.purchaseDate) ?? null,
      warrantyExpiry: toDate(data.warrantyExpiry) ?? null,
      status: (data.status ?? "AVAILABLE") as any,
      notes: data.notes ?? null,
    },
    include: assetInclude,
  });

  await logActivity(req.user!.id, "ASSET_CREATED", "Asset", asset.id, { code: asset.code });
  res.status(201).json({ asset: serializeAsset(asset) });
}

// GET /api/assets/:id — asset + assignment history
export async function getAsset(req: Request, res: Response): Promise<void> {
  const asset = await prisma.asset.findUnique({
    where: { id: req.params.id },
    include: {
      ...assetInclude,
      assignments: {
        include: { user: { select: { id: true, name: true } } },
        orderBy: { assignedAt: "desc" },
      },
    },
  });
  if (!asset) throw notFound("Asset not found");

  res.json({
    asset: serializeAsset(asset),
    assignments: asset.assignments.map((a: any) => ({
      id: a.id,
      user: { id: a.user.id, name: a.user.name },
      assignedAt: a.assignedAt,
      returnedAt: a.returnedAt,
      note: a.note,
    })),
  });
}

// PATCH /api/assets/:id — ADMIN|AGENT
export async function updateAsset(req: Request, res: Response): Promise<void> {
  const data = updateAssetSchema.parse(req.body);
  const existing = await prisma.asset.findUnique({ where: { id: req.params.id } });
  if (!existing) throw notFound("Asset not found");

  if (data.serialNumber && data.serialNumber !== existing.serialNumber) {
    const duplicate = await prisma.asset.findUnique({ where: { serialNumber: data.serialNumber } });
    if (duplicate) throw conflict("An asset with this serial number already exists");
  }

  const asset = await prisma.asset.update({
    where: { id: existing.id },
    data: {
      ...data,
      category: data.category as any,
      status: data.status as any,
      purchaseDate: toDate(data.purchaseDate),
      warrantyExpiry: toDate(data.warrantyExpiry),
    } as any,
    include: assetInclude,
  });

  await logActivity(req.user!.id, "ASSET_UPDATED", "Asset", asset.id, {
    code: asset.code,
    fields: Object.keys(data),
  });
  res.json({ asset: serializeAsset(asset) });
}

// DELETE /api/assets/:id — ADMIN only
export async function deleteAsset(req: Request, res: Response): Promise<void> {
  const asset = await prisma.asset.findUnique({ where: { id: req.params.id } });
  if (!asset) throw notFound("Asset not found");
  if (asset.status === "ASSIGNED") {
    throw conflict("Return the asset before deleting it");
  }
  await logActivity(req.user!.id, "ASSET_DELETED", "Asset", asset.id, { code: asset.code });
  await prisma.asset.delete({ where: { id: asset.id } });
  res.json({ ok: true });
}

// POST /api/assets/:id/assign { userId, note? } — ADMIN|AGENT
// Sets status ASSIGNED and opens an AssetAssignment history row.
export async function assignAsset(req: Request, res: Response): Promise<void> {
  const data = assignAssetSchema.parse(req.body);
  const asset = await prisma.asset.findUnique({ where: { id: req.params.id } });
  if (!asset) throw notFound("Asset not found");
  if (asset.status !== "AVAILABLE") {
    throw conflict(`Asset is ${asset.status.toLowerCase()} and cannot be assigned`);
  }

  const user = await prisma.user.findUnique({ where: { id: data.userId } });
  if (!user || !user.isActive) throw badRequest("User does not exist or is inactive");

  const [updated] = await prisma.$transaction([
    prisma.asset.update({
      where: { id: asset.id },
      data: { status: "ASSIGNED" as any, assignedToId: user.id },
      include: assetInclude,
    }),
    prisma.assetAssignment.create({
      data: { assetId: asset.id, userId: user.id, note: data.note ?? null },
    }),
  ]);

  await logActivity(req.user!.id, "ASSET_ASSIGNED", "Asset", asset.id, {
    code: asset.code,
    userId: user.id,
  });
  res.json({ asset: serializeAsset(updated) });
}

// POST /api/assets/:id/return { note? } — ADMIN|AGENT
// Closes the open AssetAssignment row and frees the asset.
export async function returnAsset(req: Request, res: Response): Promise<void> {
  const data = returnAssetSchema.parse(req.body ?? {});
  const asset = await prisma.asset.findUnique({ where: { id: req.params.id } });
  if (!asset) throw notFound("Asset not found");
  if (asset.status !== "ASSIGNED") {
    throw conflict("Asset is not currently assigned");
  }

  const openAssignment = await prisma.assetAssignment.findFirst({
    where: { assetId: asset.id, returnedAt: null },
    orderBy: { assignedAt: "desc" },
  });

  const [updated] = await prisma.$transaction([
    prisma.asset.update({
      where: { id: asset.id },
      data: { status: "AVAILABLE" as any, assignedToId: null },
      include: assetInclude,
    }),
    ...(openAssignment
      ? [
          prisma.assetAssignment.update({
            where: { id: openAssignment.id },
            data: {
              returnedAt: new Date(),
              note: data.note ?? openAssignment.note,
            },
          }),
        ]
      : []),
  ]);

  await logActivity(req.user!.id, "ASSET_RETURNED", "Asset", asset.id, {
    code: asset.code,
    fromUserId: asset.assignedToId,
  });
  res.json({ asset: serializeAsset(updated) });
}
