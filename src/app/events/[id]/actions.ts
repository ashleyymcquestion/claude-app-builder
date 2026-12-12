"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { blockedIds, requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { cancelRsvp, rsvp } from "@/lib/events";
import { fail } from "@/lib/forms";
import { compatible, isSparkWindowOpen, pairKey } from "@/lib/rules";

const id = z.string().min(1).max(50);

export async function rsvpAction(formData: FormData) {
  const user = await requireUser();
  const eventId = id.parse(formData.get("eventId"));
  const result = await rsvp(user.id, eventId);
  if (!result.ok) fail(`/events/${eventId}`, result.reason);
  revalidatePath(`/events/${eventId}`);
  redirect(`/events/${eventId}?rsvp=${result.status.toLowerCase()}`);
}

export async function cancelRsvpAction(formData: FormData) {
  const user = await requireUser();
  const eventId = id.parse(formData.get("eventId"));
  await cancelRsvp(user.id, eventId);
  revalidatePath(`/events/${eventId}`);
  redirect(`/events/${eventId}`);
}

export async function sparkAction(formData: FormData) {
  const me = await requireUser();
  const eventId = id.parse(formData.get("eventId"));
  const toId = id.parse(formData.get("toId"));
  const back = `/events/${eventId}/spark`;
  if (toId === me.id) fail(back, "You can't spark yourself.");

  const [event, rsvps, blocked] = await Promise.all([
    prisma.event.findUnique({ where: { id: eventId } }),
    prisma.rsvp.findMany({
      where: { eventId, userId: { in: [me.id, toId] }, attended: true },
      include: { user: true },
    }),
    blockedIds(me.id),
  ]);
  if (!event || !isSparkWindowOpen(event.endsAt)) fail(back, "Sparks for this event are closed.");
  const them = rsvps.find((r) => r.userId === toId)?.user;
  if (!rsvps.some((r) => r.userId === me.id) || !them || blocked.has(toId) || !compatible(me, them)) {
    fail(back, "You can't spark this person.");
  }

  await prisma.spark.upsert({
    where: { eventId_fromId_toId: { eventId, fromId: me.id, toId } },
    create: { eventId, fromId: me.id, toId },
    update: {},
  });

  // A match only exists when both people sparked each other at this event.
  const reverse = await prisma.spark.findUnique({
    where: { eventId_fromId_toId: { eventId, fromId: toId, toId: me.id } },
  });
  if (reverse) {
    const [userAId, userBId] = pairKey(me.id, toId);
    const match = await prisma.match.upsert({
      where: { userAId_userBId: { userAId, userBId } },
      create: { userAId, userBId, eventId },
      update: {},
    });
    redirect(`/matches/${match.id}?new=1`);
  }
  revalidatePath(back);
  redirect(back);
}
