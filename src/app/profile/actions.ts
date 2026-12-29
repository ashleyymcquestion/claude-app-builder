"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { prisma } from "@/lib/db";
import bcrypt from "bcryptjs";
import { deleteAccount } from "@/lib/account";
import { destroySession, rateLimit, requireUser } from "@/lib/auth";
import { fail, firstIssue } from "@/lib/forms";
import { CITY_NAMES } from "@/lib/cities";
import { provider } from "@/lib/verification";

const genders = ["WOMAN", "MAN", "NONBINARY"] as const;

const profileSchema = z.object({
  name: z.string().trim().min(1, "Please enter your first name.").max(40),
  city: z.enum(CITY_NAMES, { message: "Pick a city spark is open in." }),
  bio: z.string().trim().max(500, "Keep your bio under 500 characters."),
  photoUrl: z
    .string()
    .trim()
    .max(500)
    .refine((v) => v === "" || /^https:\/\//.test(v), "Photo link must start with https://"),
  seeking: z.array(z.enum(genders)).min(1, "Choose at least one gender you're looking for."),
});

export async function updateProfile(formData: FormData) {
  const user = await requireUser();
  const parsed = profileSchema.safeParse({
    ...Object.fromEntries(formData),
    seeking: formData.getAll("seeking"),
  });
  if (!parsed.success) fail("/profile", firstIssue(parsed.error));
  const { photoUrl, ...rest } = parsed.data;
  await prisma.user.update({
    where: { id: user.id },
    data: { ...rest, photoUrl: photoUrl || null },
  });
  revalidatePath("/profile");
  redirect("/profile?saved=1");
}

export async function startVerification() {
  const user = await requireUser();
  if (user.verification === "UNVERIFIED" || user.verification === "REJECTED") {
    await provider.start(user.id);
  }
  revalidatePath("/profile");
}

const deleteSchema = z.object({
  password: z.string().min(1, "Enter your password."),
  confirm: z.literal("on", { message: "Tick the box to confirm." }),
});

/** Permanently delete the signed-in member's account after checking their password. */
export async function deleteAccountAction(formData: FormData) {
  const user = await requireUser();
  const back = "/profile/delete";
  if (!(await rateLimit(`delete:${user.id}`, 5, 15))) fail(back, "Too many tries. Wait 15 minutes.");
  const parsed = deleteSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) fail(back, firstIssue(parsed.error));
  const { passwordHash } = await prisma.user.findUniqueOrThrow({
    where: { id: user.id },
    select: { passwordHash: true },
  });
  if (!(await bcrypt.compare(parsed.data.password, passwordHash))) fail(back, "That password isn't right.");

  const result = await deleteAccount(user.id);
  if (!result.ok) fail(back, result.reason);
  await destroySession();
  redirect("/?deleted=1");
}
