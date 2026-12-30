"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { appUrl } from "@/lib/app-url";
import { createSession, rateLimit } from "@/lib/auth";
import { fail, firstIssue } from "@/lib/forms";
import { requestPasswordReset, resetPassword } from "@/lib/password-reset";

const emailSchema = z.object({ email: z.string().trim().toLowerCase().email("Please enter a valid email.") });

export async function requestResetAction(formData: FormData) {
  const back = "/forgot-password";
  const parsed = emailSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) fail(back, firstIssue(parsed.error));
  const { email } = parsed.data;
  // Limits apply whether or not the email has an account, so they give nothing away.
  if (!(await rateLimit(`reset:${email}`, 3, 60)) || !(await rateLimit("reset", 10, 60))) {
    fail(back, "Too many reset requests. Please try again in an hour.");
  }
  try {
    await requestPasswordReset(email, await appUrl());
  } catch {
    fail(back, "Password reset isn't available right now. Please try again later.");
  }
  redirect(`${back}?sent=1`);
}

const resetSchema = z
  .object({
    token: z.string().min(1).max(100),
    password: z.string().min(8, "Password must be at least 8 characters.").max(200),
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, { message: "The two passwords don't match." });

export async function resetPasswordAction(formData: FormData) {
  const raw = Object.fromEntries(formData);
  const token = typeof raw.token === "string" ? raw.token : "";
  const back = `/reset-password?token=${encodeURIComponent(token)}`;
  if (!(await rateLimit("reset-submit", 10, 15))) fail(back, "Too many tries. Wait 15 minutes.");
  const parsed = resetSchema.safeParse(raw);
  if (!parsed.success) fail(back, firstIssue(parsed.error));
  const userId = await resetPassword(parsed.data.token, parsed.data.password);
  if (!userId) fail(back, "This link has expired or was already used.");
  await createSession(userId);
  redirect("/profile?reset=1");
}
