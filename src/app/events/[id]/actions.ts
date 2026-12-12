"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { cancelGoing, checkIn, markGoing, sendSpark } from "@/lib/events";
import { fail } from "@/lib/forms";

const id = z.string().min(1).max(50);

function eventIdFrom(formData: FormData) {
  return id.parse(formData.get("eventId"));
}

export async function goingAction(formData: FormData) {
  const user = await requireUser();
  const eventId = eventIdFrom(formData);
  const result = await markGoing(user.id, eventId);
  if (!result.ok) fail(`/events/${eventId}`, result.reason);
  revalidatePath(`/events/${eventId}`);
  redirect(`/events/${eventId}?done=going`);
}

export async function cancelGoingAction(formData: FormData) {
  const user = await requireUser();
  const eventId = eventIdFrom(formData);
  await cancelGoing(user.id, eventId);
  revalidatePath(`/events/${eventId}`);
  redirect(`/events/${eventId}`);
}

export async function checkInAction(formData: FormData) {
  const user = await requireUser();
  const eventId = eventIdFrom(formData);
  const result = await checkIn(user.id, eventId);
  if (!result.ok) fail(`/events/${eventId}`, result.reason);
  revalidatePath(`/events/${eventId}`);
  redirect(`/events/${eventId}?done=here`);
}

export async function sparkAction(formData: FormData) {
  const me = await requireUser();
  const eventId = eventIdFrom(formData);
  const toId = id.parse(formData.get("toId"));
  const back = `/events/${eventId}/spark`;
  const result = await sendSpark(me.id, toId, eventId);
  if (!result.ok) fail(back, result.reason);
  if (result.matchId) redirect(`/matches/${result.matchId}?new=1`);
  revalidatePath(back);
  redirect(back);
}
