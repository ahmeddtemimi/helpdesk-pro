import prisma from "../lib/prisma";

// Every mutation writes an ActivityLog row (architecture business rule).
// `details` is stored as a JSON string: that is valid for both the
// PostgreSQL Json column and the SQLite String column, and serializers
// parse it back to an object on the way out.
export async function logActivity(
  actorId: string,
  action: string,
  entityType: string,
  entityId: string,
  details?: Record<string, unknown>
): Promise<void> {
  await prisma.activityLog.create({
    data: {
      actorId,
      action,
      entityType,
      entityId,
      details: details ? JSON.stringify(details) : null,
    } as any,
  });
}
