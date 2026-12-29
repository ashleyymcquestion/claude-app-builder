// Payments for extra spark time ($1.99) and unlimited sparks ($9.99 a month).
//
// Two providers sit behind one interface:
// - "stripe" is used when STRIPE_SECRET_KEY is set. Purchases are applied by
//   the signed webhook at /api/stripe/webhook, never by the browser.
// - "test" is a simulated checkout for local development. It is refused in
//   production unless ALLOW_TEST_PAYMENTS=1, so a missing key can never make
//   paid features free on a live site.
// Prices always come from PRICES in rules.ts, never from the request.
import "server-only";
import { randomUUID } from "node:crypto";
import { Prisma, type PurchaseKind } from "@prisma/client";
import { prisma } from "./db";
import { serializable } from "./events";
import { canBuyExtraTime, extendUnlimited, PRICES } from "./rules";

export type CheckoutRequest = {
  user: { id: string; email: string; stripeCustomerId: string | null };
  kind: PurchaseKind;
  eventId?: string;
  baseUrl: string;
};

interface PaymentProvider {
  name: "test" | "stripe";
  /** Returns the URL to send the member to for payment. */
  startCheckout(req: CheckoutRequest): Promise<string>;
}

const testProvider: PaymentProvider = {
  name: "test",
  async startCheckout({ kind, eventId }) {
    const q = new URLSearchParams({ kind });
    if (eventId) q.set("event", eventId);
    return `/billing/checkout?${q}`;
  },
};

const STRIPE_API = "https://api.stripe.com/v1";

async function stripe(path: string, body: Record<string, string>, method: "POST" | "DELETE" = "POST") {
  const res = await fetch(`${STRIPE_API}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${process.env.STRIPE_SECRET_KEY}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams(body),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(`Stripe ${path} failed: ${json?.error?.message ?? res.status}`);
  return json;
}

const stripeProvider: PaymentProvider = {
  name: "stripe",
  async startCheckout({ user, kind, eventId, baseUrl }) {
    const price = PRICES[kind];
    const monthly = kind === "UNLIMITED_MONTH";
    const back = eventId ? `/events/${eventId}/spark` : "/plan";
    const meta = { userId: user.id, kind, eventId: eventId ?? "" };
    const body: Record<string, string> = {
      mode: monthly ? "subscription" : "payment",
      success_url: `${baseUrl}${back}?paid=1`,
      cancel_url: `${baseUrl}${back}`,
      client_reference_id: user.id,
      "line_items[0][quantity]": "1",
      "line_items[0][price_data][currency]": "usd",
      "line_items[0][price_data][unit_amount]": String(price.cents),
      "line_items[0][price_data][product_data][name]": `spark: ${price.label}`,
    };
    for (const [k, v] of Object.entries(meta)) body[`metadata[${k}]`] = v;
    if (monthly) {
      body["line_items[0][price_data][recurring][interval]"] = "month";
      body["subscription_data[metadata][userId]"] = user.id;
    }
    if (user.stripeCustomerId) body.customer = user.stripeCustomerId;
    else body.customer_email = user.email;
    const session = await stripe("/checkout/sessions", body);
    return session.url as string;
  },
};

export function paymentProvider(): PaymentProvider | null {
  if (process.env.STRIPE_SECRET_KEY) return stripeProvider;
  if (process.env.NODE_ENV !== "production" || process.env.ALLOW_TEST_PAYMENTS === "1") return testProvider;
  return null;
}

/** Why someone can't buy extra time for a night right now, or null if they can. */
export async function extraTimeProblem(userId: string, eventId: string) {
  const [event, rsvp] = await Promise.all([
    prisma.event.findUnique({ where: { id: eventId }, select: { startsAt: true, endsAt: true } }),
    prisma.rsvp.findUnique({ where: { eventId_userId: { eventId, userId } } }),
  ]);
  if (!event) return "This night doesn't exist.";
  if (rsvp?.status !== "GOING" || !rsvp.checkedInAt) return "You can only buy time for a night you checked in to.";
  if (!canBuyExtraTime(event.startsAt, event.endsAt)) return "Extra time is sold from doors until a week after the night.";
  return null;
}

/**
 * Apply a paid purchase. Safe to call twice with the same providerRef (a
 * retried webhook): the second call changes nothing.
 */
export async function grantPurchase(p: {
  userId: string;
  kind: PurchaseKind;
  eventId?: string | null;
  provider: "test" | "stripe";
  providerRef: string;
  /** For subscriptions: when the paid period ends, if the provider says. */
  periodEnd?: Date;
}) {
  try {
    await serializable(async (tx) => {
      await tx.purchase.create({
        data: {
          userId: p.userId,
          kind: p.kind,
          eventId: p.kind === "EXTRA_TIME" ? p.eventId : null,
          amountCents: PRICES[p.kind].cents,
          provider: p.provider,
          providerRef: p.providerRef,
        },
      });
      if (p.kind === "UNLIMITED_MONTH") {
        const user = await tx.user.findUniqueOrThrow({ where: { id: p.userId }, select: { unlimitedUntil: true } });
        let until = extendUnlimited(user.unlimitedUntil, PRICES.UNLIMITED_MONTH.unlimitedDays);
        if (p.periodEnd && p.periodEnd > until) until = p.periodEnd;
        await tx.user.update({ where: { id: p.userId }, data: { unlimitedUntil: until } });
      }
    });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") return; // already applied
    throw e;
  }
}

/** Simulated checkout: applies the purchase straight away. Test provider only. */
export async function completeTestPurchase(userId: string, kind: PurchaseKind, eventId?: string) {
  if (paymentProvider()?.name !== "test") throw new Error("Test payments are off.");
  await grantPurchase({ userId, kind, eventId, provider: "test", providerRef: `test_${randomUUID()}` });
}

/** Link to Stripe's page where a subscriber can cancel or change their card. */
export async function billingPortalUrl(customerId: string, returnUrl: string) {
  const session = await stripe("/billing_portal/sessions", { customer: customerId, return_url: returnUrl });
  return session.url as string;
}

/** Stop a Stripe subscription straight away, so a deleted account is never charged again. */
export async function cancelSubscription(subscriptionId: string) {
  if (!process.env.STRIPE_SECRET_KEY) return; // test payments never renew
  await stripe(`/subscriptions/${encodeURIComponent(subscriptionId)}`, {}, "DELETE");
}
