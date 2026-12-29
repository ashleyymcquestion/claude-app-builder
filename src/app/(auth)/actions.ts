"use server";

import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { createSession, destroySession, rateLimit } from "@/lib/auth";
import { fail, firstIssue } from "@/lib/forms";
import { CITY_NAMES } from "@/lib/cities";
import { age } from "@/lib/rules";

const genders = ["WOMAN", "MAN", "NONBINARY"] as const;

const signupSchema = z.object({
  name: z.string().trim().min(1, "Please enter your first name.").max(40),
  email: z.string().trim().toLowerCase().email("Please enter a valid email."),
  password: z.string().min(8, "Password must be at least 8 characters.").max(200),
  birthdate: z.coerce.date({ message: "Please enter your birthdate." }),
  gender: z.enum(genders, { message: "Please choose your gender." }),
  seeking: z.array(z.enum(genders)).min(1, "Choose at least one gender you're looking for."),
  city: z.enum(CITY_NAMES, { message: "Pick a city spark is open in." }),
});

export async function signup(formData: FormData) {
  if (!(await rateLimit("signup", 5, 60))) {
    fail("/signup", "Too many sign-up attempts. Please try again later.");
  }
  const parsed = signupSchema.safeParse({
    ...Object.fromEntries(formData),
    seeking: formData.getAll("seeking"),
  });
  if (!parsed.success) fail("/signup", firstIssue(parsed.error));
  const data = parsed.data;
  if (Number.isNaN(data.birthdate.getTime()) || age(data.birthdate) < 18) {
    fail("/signup", "You must be 18 or older to join.");
  }
  const existing = await prisma.user.findUnique({ where: { email: data.email } });
  if (existing) fail("/signup", "An account with that email already exists.");

  const { password, ...profile } = data;
  const user = await prisma.user.create({
    data: { ...profile, passwordHash: await bcrypt.hash(password, 12) },
  });
  await createSession(user.id);
  redirect("/profile?welcome=1");
}

const DUMMY_HASH = bcrypt.hashSync("not-a-real-password", 12);

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Please enter a valid email."),
  password: z.string().min(1, "Please enter your password."),
});

export async function login(formData: FormData) {
  const parsed = loginSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) fail("/login", firstIssue(parsed.error));
  const { email, password } = parsed.data;
  if (!(await rateLimit(`login:${email}`, 10, 15))) {
    fail("/login", "Too many login attempts. Please wait 15 minutes.");
  }
  const user = await prisma.user.findUnique({ where: { email }, omit: { passwordHash: false } });
  // Compare against a dummy hash when the user doesn't exist, so timing
  // doesn't reveal which emails have accounts.
  const ok = await bcrypt.compare(
    password,
    user?.passwordHash ?? DUMMY_HASH,
  );
  if (!user || !ok) fail("/login", "Wrong email or password.");
  await createSession(user.id);
  redirect("/events");
}

export async function logout() {
  await destroySession();
  redirect("/");
}
