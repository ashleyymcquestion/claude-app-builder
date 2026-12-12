"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { rateLimit, requireUser } from "@/lib/auth";
import { billingPortalUrl, completeTestPurchase, extraTimeProblem, paymentProvider } from "@/lib/billing";
import { fail } from "@/lib/forms";

const purchase = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("EXTRA_TIME"), eventId: z.string().min(1).max(50) }),
  z.object({ kind: z.literal("UNLIMITED_MONTH"), eventId: z.string().max(50).optional() }),
]);

function read(formData: FormData) {
  return purchase.safeParse({
    kind: formData.get("kind"),
    eventId: formData.get("eventId") || undefined,
  });
}

const backFor = (eventId?: string) => (eventId ? `/events/${eventId}/spark` : "/plan");

async function baseUrl() {
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/$/, "");
  const h = await headers();
  return `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}`;
}

/** Start paying for extra time or unlimited. Amounts are set on the server. */
export async function startCheckoutAction(formData: FormData) {
  const user = await requireUser();
  const parsed = read(formData);
  if (!parsed.success) fail("/plan", "Pick something to buy.");
  const { kind, eventId } = parsed.data;
  const back = backFor(eventId);
  if (!(await rateLimit(`checkout:${user.id}`, 10, 15))) fail(back, "Too many tries. Wait a few minutes.");
  if (kind === "EXTRA_TIME") {
    const problem = await extraTimeProblem(user.id, parsed.data.eventId);
    if (problem) fail(back, problem);
  }
  const provider = paymentProvider();
  if (!provider) fail(back, "Payments aren't available yet.");
  const url = await provider.startCheckout({
    user: { id: user.id, email: user.email, stripeCustomerId: user.stripeCustomerId },
    kind,
    eventId: kind === "EXTRA_TIME" ? eventId : undefined,
    baseUrl: await baseUrl(),
  });
  redirect(url);
}

/** The "Pay" button on the simulated checkout. Only works with test payments. */
export async function confirmTestPurchaseAction(formData: FormData) {
  const user = await requireUser();
  const parsed = read(formData);
  if (!parsed.success || paymentProvider()?.name !== "test") fail("/plan", "Test payments are off.");
  const { kind, eventId } = parsed.data;
  if (kind === "EXTRA_TIME") {
    const problem = await extraTimeProblem(user.id, parsed.data.eventId);
    if (problem) fail(backFor(eventId), problem);
  }
  await completeTestPurchase(user.id, kind, kind === "EXTRA_TIME" ? eventId : undefined);
  redirect(`${backFor(kind === "EXTRA_TIME" ? eventId : undefined)}?paid=1`);
}

/** Stripe's own page for cancelling or changing a card. */
export async function manageBillingAction() {
  const user = await requireUser();
  if (!user.stripeCustomerId || paymentProvider()?.name !== "stripe") fail("/plan", "There's no subscription to manage.");
  redirect(await billingPortalUrl(user.stripeCustomerId, `${await baseUrl()}/plan`));
}
