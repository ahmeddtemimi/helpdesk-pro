// Shapes returned by the API, exactly as docs/api-contract.md defines them.
// Controllers query with Prisma `include`, then pass rows through here so no
// passwordHash (or other internal field) can ever leak into a response.

export function serializeUser(user: any) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    isActive: user.isActive,
    createdAt: user.createdAt,
  };
}

function briefUser(user: any) {
  return user ? { id: user.id, name: user.name, email: user.email } : null;
}

export function serializeTicket(ticket: any) {
  return {
    id: ticket.id,
    code: ticket.code,
    title: ticket.title,
    description: ticket.description,
    category: ticket.category,
    priority: ticket.priority,
    status: ticket.status,
    creator: briefUser(ticket.creator),
    assignee: briefUser(ticket.assignee),
    assetId: ticket.assetId ?? null,
    firstResponseAt: ticket.firstResponseAt ?? null,
    resolvedAt: ticket.resolvedAt ?? null,
    slaResponseDue: ticket.slaResponseDue ?? null,
    slaResolutionDue: ticket.slaResolutionDue ?? null,
    createdAt: ticket.createdAt,
    updatedAt: ticket.updatedAt,
    commentCount: ticket._count?.comments ?? ticket.comments?.length ?? 0,
  };
}

export function serializeComment(comment: any) {
  return {
    id: comment.id,
    author: { id: comment.author.id, name: comment.author.name, role: comment.author.role },
    body: comment.body,
    isInternal: comment.isInternal,
    createdAt: comment.createdAt,
  };
}

export function serializeAttachment(attachment: any) {
  return {
    id: attachment.id,
    fileName: attachment.fileName,
    mimeType: attachment.mimeType,
    sizeBytes: attachment.sizeBytes,
    storageUrl: attachment.storageUrl,
    uploader: { id: attachment.uploader.id, name: attachment.uploader.name },
    createdAt: attachment.createdAt,
  };
}

export function serializeAsset(asset: any) {
  return {
    id: asset.id,
    code: asset.code,
    name: asset.name,
    category: asset.category,
    brand: asset.brand ?? null,
    model: asset.model ?? null,
    serialNumber: asset.serialNumber,
    purchaseDate: asset.purchaseDate ?? null,
    warrantyExpiry: asset.warrantyExpiry ?? null,
    status: asset.status,
    assignedTo: briefUser(asset.assignedTo),
    notes: asset.notes ?? null,
    createdAt: asset.createdAt,
    updatedAt: asset.updatedAt,
  };
}

// ActivityLog.details is a Json column on PostgreSQL and a JSON-encoded
// string on SQLite; normalize both to a plain object (or null) here.
export function parseDetails(details: unknown): unknown {
  if (details == null) return null;
  if (typeof details === "string") {
    try {
      return JSON.parse(details);
    } catch {
      return details;
    }
  }
  return details;
}

export function serializeActivity(log: any) {
  return {
    id: log.id,
    action: log.action,
    entityType: log.entityType,
    entityId: log.entityId,
    details: parseDetails(log.details),
    actor: { id: log.actor.id, name: log.actor.name },
    createdAt: log.createdAt,
  };
}
