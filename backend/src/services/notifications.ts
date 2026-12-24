import prisma from "../lib/prisma";

// Creates in-app notifications for the given users, never for the actor
// who caused the event, and de-duplicated (creator == assignee gets one).
export async function notifyUsers(
  recipientIds: Array<string | null | undefined>,
  actorId: string,
  notification: { type: string; title: string; body: string; ticketId?: string }
): Promise<void> {
  const recipients = [...new Set(recipientIds.filter(Boolean) as string[])].filter(
    (id) => id !== actorId
  );
  if (recipients.length === 0) return;

  await prisma.notification.createMany({
    data: recipients.map((userId) => ({
      userId,
      type: notification.type,
      title: notification.title,
      body: notification.body,
      ticketId: notification.ticketId ?? null,
    })),
  });
}
