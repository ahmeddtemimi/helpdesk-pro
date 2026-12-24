import prisma from "../lib/prisma";
import type { Priority } from "../lib/validation";

// Fallback policies if the SlaPolicy table has not been seeded yet.
// These mirror the seed values exactly.
export const DEFAULT_SLA: Record<Priority, { responseHours: number; resolutionHours: number }> = {
  CRITICAL: { responseHours: 1, resolutionHours: 8 },
  HIGH: { responseHours: 4, resolutionHours: 24 },
  MEDIUM: { responseHours: 8, resolutionHours: 72 },
  LOW: { responseHours: 24, resolutionHours: 120 },
};

// SLA deadlines are computed once, at ticket creation, from the policy for
// the ticket's priority: due = createdAt + policy hours.
export async function computeSlaDeadlines(
  priority: Priority,
  from: Date = new Date()
): Promise<{ slaResponseDue: Date; slaResolutionDue: Date }> {
  const policy =
    (await prisma.slaPolicy.findUnique({ where: { priority: priority as any } })) ??
    DEFAULT_SLA[priority];

  const addHours = (hours: number) => new Date(from.getTime() + hours * 60 * 60 * 1000);
  return {
    slaResponseDue: addHours(policy.responseHours),
    slaResolutionDue: addHours(policy.resolutionHours),
  };
}
