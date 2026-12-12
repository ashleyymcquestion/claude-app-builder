// Night, check-in and spark operations that touch the database.
import { Prisma } from "@prisma/client";
import { prisma } from "./db";
import { blockedIds } from "./auth";
import {
  canCheckIn,
  compatible,
  hasUnlimited,
  isSparkWindowOpen,
  pairKey,
  sparksLeft,
  sparkWindow,
} from "./rules";

type Result<T = object> = ({ ok: true } & T) | { ok: false; reason: string };

/** Run `fn` in a serializable transaction, retrying on write conflicts. */
export async function serializable<T>(fn: (tx: Prisma.TransactionClient) => Promise<T>) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await prisma.$transaction(fn, {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      });
    } catch (e) {
      if (attempt < 3 && e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2034") continue;
      throw e;
    }
  }
}

const VERIFY_FIRST = "Verify your selfie on your profile before you go to a night.";

/** Say you're going to a night. Anyone verified can go; there are no caps. */
export async function markGoing(userId: string, eventId: string): Promise<Result> {
  const [user, event] = await Promise.all([
    prisma.user.findUniqueOrThrow({ where: { id: userId } }),
    prisma.event.findUnique({ where: { id: eventId }, omit: { address: true, meetup: true } }),
  ]);
  if (!event || event.status !== "PUBLISHED") return { ok: false, reason: "This night isn't open." };
  if (event.endsAt <= new Date()) return { ok: false, reason: "This night has finished." };
  if (user.verification !== "VERIFIED") return { ok: false, reason: VERIFY_FIRST };
  await prisma.rsvp.upsert({
    where: { eventId_userId: { eventId, userId } },
    create: { eventId, userId, status: "GOING" },
    update: { status: "GOING" },
  });
  return { ok: true };
}

/** Stop going. A check-in is cleared too, so they drop out of the spark list. */
export async function cancelGoing(userId: string, eventId: string) {
  await prisma.rsvp.updateMany({
    where: { eventId, userId },
    data: { status: "CANCELLED", checkedInAt: null },
  });
}

/** "I'm here": self check-in on the night. Marks them going if they weren't. */
export async function checkIn(userId: string, eventId: string): Promise<Result> {
  const [user, event] = await Promise.all([
    prisma.user.findUniqueOrThrow({ where: { id: userId } }),
    prisma.event.findUnique({ where: { id: eventId }, omit: { address: true, meetup: true } }),
  ]);
  if (!event || event.status !== "PUBLISHED") return { ok: false, reason: "This night isn't open." };
  if (user.verification !== "VERIFIED") return { ok: false, reason: VERIFY_FIRST };
  if (!canCheckIn(event.startsAt, event.endsAt)) {
    return { ok: false, reason: "Check-in opens an hour before doors and closes when the night ends." };
  }
  const now = new Date();
  await prisma.rsvp.upsert({
    where: { eventId_userId: { eventId, userId } },
    create: { eventId, userId, status: "GOING", checkedInAt: now },
    update: { status: "GOING", checkedInAt: now },
  });
  return { ok: true };
}

/** The host can undo a check-in, for someone who clearly wasn't there. */
export async function clearCheckIn(rsvpId: string) {
  await prisma.rsvp.update({ where: { id: rsvpId }, data: { checkedInAt: null } });
}

/** Everything about one member's sparking at one night. */
export async function sparkStatus(
  user: { id: string; unlimitedUntil: Date | null },
  event: { id: string; endsAt: Date },
  db: Pick<typeof prisma, "rsvp" | "spark" | "purchase"> = prisma,
) {
  const now = new Date();
  const [rsvp, sent, extraTime] = await Promise.all([
    db.rsvp.findUnique({ where: { eventId_userId: { eventId: event.id, userId: user.id } } }),
    db.spark.count({ where: { eventId: event.id, fromId: user.id } }),
    db.purchase.findMany({
      where: { userId: user.id, eventId: event.id, kind: "EXTRA_TIME" },
      select: { createdAt: true },
    }),
  ]);
  const unlimited = hasUnlimited(user.unlimitedUntil, now);
  const window = sparkWindow({ endsAt: event.endsAt, unlimited, extraTimeBought: extraTime.map((p) => p.createdAt) });
  const checkedIn = rsvp?.status === "GOING" && !!rsvp.checkedInAt;
  return {
    checkedIn,
    unlimited,
    window,
    open: checkedIn && isSparkWindowOpen(window, now),
    sent,
    left: sparksLeft(sent, unlimited),
  };
}

/**
 * Send a spark. Both people must be checked in, compatible and not blocked.
 * Returns the match id only when the spark is mutual; otherwise nobody is told.
 */
export async function sendSpark(fromId: string, toId: string, eventId: string): Promise<Result<{ matchId?: string }>> {
  if (fromId === toId) return { ok: false, reason: "You can't spark yourself." };
  const blocked = await blockedIds(fromId);
  if (blocked.has(toId)) return { ok: false, reason: "You can't spark this person." };

  return serializable(async (tx) => {
    const [me, event, them] = await Promise.all([
      tx.user.findUniqueOrThrow({ where: { id: fromId } }),
      tx.event.findUnique({ where: { id: eventId }, omit: { address: true, meetup: true } }),
      tx.rsvp.findFirst({ where: { eventId, userId: toId, status: "GOING", checkedInAt: { not: null } }, include: { user: true } }),
    ]);
    if (!event) return { ok: false as const, reason: "This night doesn't exist." };
    const status = await sparkStatus(me, event, tx);
    if (!status.open) return { ok: false as const, reason: "Your sparks for this night are closed." };
    if (!them || !compatible(me, them.user)) return { ok: false as const, reason: "You can't spark this person." };

    const already = await tx.spark.findUnique({ where: { eventId_fromId_toId: { eventId, fromId, toId } } });
    if (!already) {
      if (status.left <= 0) {
        return { ok: false as const, reason: "You've used your 3 free sparks for this night. Go unlimited for more." };
      }
      await tx.spark.create({ data: { eventId, fromId, toId } });
    }

    // A match only exists when both people sparked each other at this night.
    const reverse = await tx.spark.findUnique({ where: { eventId_fromId_toId: { eventId, fromId: toId, toId: fromId } } });
    if (!reverse) return { ok: true as const };
    const [userAId, userBId] = pairKey(fromId, toId);
    const match = await tx.match.upsert({
      where: { userAId_userBId: { userAId, userBId } },
      create: { userAId, userBId, eventId },
      update: {},
    });
    return { ok: true as const, matchId: match.id };
  });
}
