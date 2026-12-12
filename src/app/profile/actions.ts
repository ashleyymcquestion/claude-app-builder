"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { fail, firstIssue } from "@/lib/forms";
import { provider } from "@/lib/verification";

const genders = ["WOMAN", "MAN", "NONBINARY"] as const;

const profileSchema = z.object({
  name: z.string().trim().min(1, "Please enter your first name.").max(40),
  city: z.string().trim().min(1, "Please enter your city.").max(60),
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
