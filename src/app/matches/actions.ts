"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { blockedIds, requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { fail, firstIssue } from "@/lib/forms";

const id = z.string().min(1).max(50);

/** Load a match the current user belongs to, or null. */
async function myMatch(userId: string, matchId: string) {
  const match = await prisma.match.findUnique({ where: { id: matchId } });
  if (!match || (match.userAId !== userId && match.userBId !== userId)) return null;
  const otherId = match.userAId === userId ? match.userBId : match.userAId;
  if ((await blockedIds(userId)).has(otherId)) return null;
  return { match, otherId };
}

export async function sendMessage(formData: FormData) {
  const me = await requireUser();
  const matchId = id.parse(formData.get("matchId"));
  const body = z
    .string()
    .trim()
    .min(1, "Write a message first.")
    .max(2000, "Keep messages under 2,000 characters.")
    .safeParse(formData.get("body"));
  if (!body.success) fail(`/matches/${matchId}`, firstIssue(body.error));
  if (!(await myMatch(me.id, matchId))) redirect("/matches");
  await prisma.message.create({ data: { matchId, senderId: me.id, body: body.data } });
  revalidatePath(`/matches/${matchId}`);
}

export async function blockUser(formData: FormData) {
  const me = await requireUser();
  const matchId = id.parse(formData.get("matchId"));
  const found = await myMatch(me.id, matchId);
  if (!found) redirect("/matches");
  await prisma.block.upsert({
    where: { blockerId_blockedId: { blockerId: me.id, blockedId: found.otherId } },
    create: { blockerId: me.id, blockedId: found.otherId },
    update: {},
  });
  redirect("/matches?blocked=1");
}

const reportSchema = z.object({
  reason: z.enum(["Harassment", "Fake profile", "Unsafe behaviour at an event", "Spam or scam", "Other"], {
    message: "Choose a reason.",
  }),
  details: z.string().trim().max(2000),
});

export async function reportUser(formData: FormData) {
  const me = await requireUser();
  const matchId = id.parse(formData.get("matchId"));
  const found = await myMatch(me.id, matchId);
  if (!found) redirect("/matches");
  const parsed = reportSchema.safeParse({
    reason: formData.get("reason"),
    details: formData.get("details") ?? "",
  });
  if (!parsed.success) fail(`/matches/${matchId}/report`, firstIssue(parsed.error));
  await prisma.report.create({
    data: { reporterId: me.id, reportedId: found.otherId, ...parsed.data },
  });
  // Reporting also blocks, so the person can't keep contacting you.
  await prisma.block.upsert({
    where: { blockerId_blockedId: { blockerId: me.id, blockedId: found.otherId } },
    create: { blockerId: me.id, blockedId: found.otherId },
    update: {},
  });
  redirect("/matches?reported=1");
}
