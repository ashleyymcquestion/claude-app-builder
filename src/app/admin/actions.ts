"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { clearCheckIn } from "@/lib/events";
import { fail, firstIssue } from "@/lib/forms";
import { CITY_NAMES, launchCity } from "@/lib/cities";
import { parseLocalInput } from "@/lib/time";

const id = z.string().min(1).max(50);

const eventSchema = z
  .object({
    title: z.string().trim().min(3, "Give the night a title, like the artist or night.").max(100),
    category: z.string().trim().min(2, "Add a genre, like Techno or Indie rock.").max(40),
    description: z.string().trim().min(10, "Add a short description.").max(3000),
    venue: z.string().trim().min(2, "Add the venue name.").max(100),
    address: z.string().trim().min(2, "Add the address.").max(200),
    meetup: z.string().trim().max(200),
    secretLocation: z.preprocess((v) => v === "on", z.boolean()),
    city: z.enum(CITY_NAMES, { message: "Pick a city spark is open in." }),
    startsAt: z.string().min(1, "Add the doors time."),
    endsAt: z.string().min(1, "Add an end time."),
    price: z.coerce.number().min(0, "Price can't be negative.").max(500),
  })
  .transform((e, ctx) => {
    // The host types local times; store the real moment in that city.
    const timeZone = launchCity(e.city)!.timeZone;
    const startsAt = parseLocalInput(e.startsAt, timeZone);
    const endsAt = parseLocalInput(e.endsAt, timeZone);
    if (!startsAt || !endsAt) {
      ctx.addIssue({ code: "custom", message: "Check the doors and end times." });
      return z.NEVER;
    }
    if (endsAt <= startsAt) {
      ctx.addIssue({ code: "custom", message: "The end time must be after doors open." });
      return z.NEVER;
    }
    return { ...e, timeZone, startsAt, endsAt };
  });

function parseEvent(formData: FormData, back: string) {
  const parsed = eventSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) fail(back, firstIssue(parsed.error));
  const { price, ...rest } = parsed.data;
  return { ...rest, priceCents: Math.round(price * 100) };
}

export async function createEvent(formData: FormData) {
  const admin = await requireAdmin();
  const data = parseEvent(formData, "/admin/events/new");
  const event = await prisma.event.create({ data: { ...data, createdById: admin.id } });
  redirect(`/admin/events/${event.id}?saved=1`);
}

export async function updateEvent(formData: FormData) {
  await requireAdmin();
  const eventId = id.parse(formData.get("eventId"));
  const data = parseEvent(formData, `/admin/events/${eventId}`);
  await prisma.event.update({ where: { id: eventId }, data });
  revalidatePath(`/admin/events/${eventId}`);
  redirect(`/admin/events/${eventId}?saved=1`);
}

export async function setEventStatus(formData: FormData) {
  await requireAdmin();
  const eventId = id.parse(formData.get("eventId"));
  const status = z.enum(["DRAFT", "PUBLISHED", "CANCELLED"]).parse(formData.get("status"));
  await prisma.event.update({ where: { id: eventId }, data: { status } });
  revalidatePath(`/admin/events/${eventId}`);
  revalidatePath("/admin");
}

/** Undo a self check-in for someone who clearly wasn't at the night. */
export async function undoCheckIn(formData: FormData) {
  await requireAdmin();
  const rsvpId = id.parse(formData.get("rsvpId"));
  await clearCheckIn(rsvpId);
  const eventId = id.parse(formData.get("eventId"));
  revalidatePath(`/admin/events/${eventId}`);
}

export async function setVerification(formData: FormData) {
  await requireAdmin();
  const userId = id.parse(formData.get("userId"));
  const verification = z.enum(["VERIFIED", "REJECTED"]).parse(formData.get("verification"));
  await prisma.user.update({ where: { id: userId }, data: { verification } });
  revalidatePath("/admin");
}

export async function resolveReport(formData: FormData) {
  await requireAdmin();
  const reportId = id.parse(formData.get("reportId"));
  await prisma.report.update({ where: { id: reportId }, data: { status: "RESOLVED" } });
  revalidatePath("/admin");
}
