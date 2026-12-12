// Event and RSVP operations that touch the database.
import { Prisma } from "@prisma/client";
import { prisma } from "./db";
import { blockedIds } from "./auth";
import { rsvpDecision } from "./rules";

export type RsvpResult =
  | { ok: true; status: "GOING" | "WAITLIST" }
  | { ok: false; reason: string };

/** Run `fn` in a serializable transaction, retrying on write conflicts. */
async function serializable<T>(fn: (tx: Prisma.TransactionClient) => Promise<T>) {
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

export async function rsvp(userId: string, eventId: string): Promise<RsvpResult> {
  const blocked = await blockedIds(userId);
  return serializable(async (tx) => {
    const [user, event] = await Promise.all([
      tx.user.findUniqueOrThrow({ where: { id: userId } }),
      tx.event.findUnique({
        where: { id: eventId },
        include: { rsvps: { where: { status: "GOING" }, include: { user: true } } },
      }),
    ]);
    if (!event || event.status !== "PUBLISHED") return { ok: false, reason: "This rave isn't open to join." };
    if (event.startsAt <= new Date()) return { ok: false, reason: "Doors have already opened for this rave." };
    if (user.verification !== "VERIFIED") {
      return { ok: false, reason: "Verify your selfie on your profile before you join a crew." };
    }
    if (event.rsvps.some((r) => r.userId === userId)) return { ok: true, status: "GOING" };
    // Don't put people who have blocked each other at the same table.
    if (event.rsvps.some((r) => blocked.has(r.userId))) {
      return { ok: false, reason: "This crew isn't available to you. Try another rave." };
    }
    const status = rsvpDecision({
      capacity: event.capacity,
      goingGenders: event.rsvps.map((r) => r.user.gender),
      gender: user.gender,
      attended: user.attended,
      noShows: user.noShows,
    });
    await tx.rsvp.upsert({
      where: { eventId_userId: { eventId, userId } },
      create: { eventId, userId, status },
      update: { status, attended: null },
    });
    return { ok: true, status };
  });
}

/** Cancel an RSVP and give the freed place to the first person on the waitlist who fits. */
export async function cancelRsvp(userId: string, eventId: string) {
  await serializable(async (tx) => {
    const mine = await tx.rsvp.findUnique({ where: { eventId_userId: { eventId, userId } } });
    if (!mine || mine.status === "CANCELLED") return;
    await tx.rsvp.update({ where: { id: mine.id }, data: { status: "CANCELLED" } });
    if (mine.status !== "GOING") return;

    const event = await tx.event.findUniqueOrThrow({
      where: { id: eventId },
      include: { rsvps: { where: { status: { in: ["GOING", "WAITLIST"] } }, include: { user: true }, orderBy: { createdAt: "asc" } } },
    });
    if (event.startsAt <= new Date()) return;
    const going = event.rsvps.filter((r) => r.status === "GOING");
    for (const w of event.rsvps.filter((r) => r.status === "WAITLIST")) {
      const decision = rsvpDecision({
        capacity: event.capacity,
        goingGenders: going.map((r) => r.user.gender),
        gender: w.user.gender,
        attended: w.user.attended,
        noShows: w.user.noShows,
      });
      if (decision === "GOING") {
        await tx.rsvp.update({ where: { id: w.id }, data: { status: "GOING" } });
        break;
      }
    }
  });
}

/**
 * Record whether someone showed up. Keeps the user's attended / no-show
 * counters in step even when an admin changes a mark later.
 */
export async function setAttendance(rsvpId: string, attended: boolean) {
  await prisma.$transaction(async (tx) => {
    const r = await tx.rsvp.findUniqueOrThrow({ where: { id: rsvpId } });
    if (r.status !== "GOING" || r.attended === attended) return;
    const inc = { attended: 0, noShows: 0 };
    if (r.attended === true) inc.attended--;
    if (r.attended === false) inc.noShows--;
    if (attended) inc.attended++;
    else inc.noShows++;
    await tx.rsvp.update({ where: { id: rsvpId }, data: { attended } });
    await tx.user.update({
      where: { id: r.userId },
      data: { attended: { increment: inc.attended }, noShows: { increment: inc.noShows } },
    });
  });
}
