/** Shared helper for persistent, recipient-specific Inbox notifications. */
export type InboxNotificationInput = {
  companyId: string;
  memberId: string;
  type: string;
  title: string;
  message: string;
  target: string;
  entityId: string;
  dedupeKey: string;
};

/**
 * Accepts PrismaClient or a Prisma transaction client. The unique dedupeKey
 * makes repeated calls for the same assignment event safe.
 */
export async function createInboxNotification(tx: any, input: InboxNotificationInput) {
  return tx.inboxNotification.upsert({
    where: { dedupeKey: input.dedupeKey },
    update: {},
    create: input,
  });
}
