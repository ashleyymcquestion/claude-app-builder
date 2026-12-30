// Deleting an account and everything that belongs to it.
import "server-only";
import { prisma } from "./db";
import { cancelSubscription } from "./billing";

export type DeleteResult = { ok: true } | { ok: false; reason: string };

/**
 * Permanently delete a member and their data. Cascades in the schema remove
 * their sessions, nights they said they were going to, sparks sent and
 * received, matches and every message in them, blocks, reports and purchases.
 * Nights a host created stay listed, with no creator.
 */
export async function deleteAccount(userId: string): Promise<DeleteResult> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, email: true, role: true, stripeSubscriptionId: true },
  });
  if (!user) return { ok: true };

  if (user.role === "ADMIN") {
    const admins = await prisma.user.count({ where: { role: "ADMIN" } });
    if (admins <= 1) return { ok: false, reason: "You're the only host. Make someone else a host before deleting your account." };
  }

  // Cancel a paid subscription first; if that fails, keep the account so the
  // member isn't left being charged with no way to cancel.
  if (user.stripeSubscriptionId) {
    try {
      await cancelSubscription(user.stripeSubscriptionId);
    } catch {
      return { ok: false, reason: "We couldn't cancel your Unlimited subscription. Try again in a minute." };
    }
  }

  await prisma.$transaction([
    // Rate-limit records name the email and member id; remove those too.
    prisma.authAttempt.deleteMany({
      where: { OR: [{ key: { startsWith: `login:${user.email}:` } }, { key: { startsWith: `checkout:${user.id}:` } }, { key: { startsWith: `delete:${user.id}:` } }, { key: { startsWith: `reset:${user.email}:` } }] },
    }),
    prisma.user.delete({ where: { id: user.id } }),
  ]);
  return { ok: true };
}
