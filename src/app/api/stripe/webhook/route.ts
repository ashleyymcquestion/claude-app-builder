// Stripe calls this after a payment. Purchases are only ever applied here,
// after the signature proves the call came from Stripe.
import { NextResponse } from "next/server";
import { z } from "zod";
import { grantPurchase } from "@/lib/billing";
import { verifyStripeSignature } from "@/lib/stripe-signature";
import { prisma } from "@/lib/db";

const kind = z.enum(["EXTRA_TIME", "UNLIMITED_MONTH"]);

export async function POST(req: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) return new NextResponse("Webhooks are not set up.", { status: 503 });
  const raw = await req.text();
  if (!verifyStripeSignature(raw, req.headers.get("stripe-signature"), secret)) {
    return new NextResponse("Bad signature.", { status: 400 });
  }

  const event = JSON.parse(raw);
  const obj = event.data?.object ?? {};

  if (event.type === "checkout.session.completed" && obj.payment_status === "paid") {
    const meta = obj.metadata ?? {};
    const parsed = kind.safeParse(meta.kind);
    const user = meta.userId ? await prisma.user.findUnique({ where: { id: String(meta.userId) } }) : null;
    if (!parsed.success || !user) return NextResponse.json({ ignored: true });
    if (obj.mode === "subscription") {
      await prisma.user.update({
        where: { id: user.id },
        data: { stripeCustomerId: String(obj.customer), stripeSubscriptionId: String(obj.subscription) },
      });
    }
    await grantPurchase({
      userId: user.id,
      kind: parsed.data,
      eventId: meta.eventId ? String(meta.eventId) : null,
      provider: "stripe",
      providerRef: String(obj.id),
    });
  }

  // Monthly renewals. The first month is covered by checkout.session.completed.
  if (event.type === "invoice.paid" && obj.billing_reason === "subscription_cycle") {
    const subscription = obj.subscription ?? obj.parent?.subscription_details?.subscription;
    const user = subscription
      ? await prisma.user.findUnique({ where: { stripeSubscriptionId: String(subscription) } })
      : null;
    const end = obj.lines?.data?.[0]?.period?.end;
    if (user) {
      await grantPurchase({
        userId: user.id,
        kind: "UNLIMITED_MONTH",
        provider: "stripe",
        providerRef: String(obj.id),
        periodEnd: typeof end === "number" ? new Date(end * 1000) : undefined,
      });
    }
  }

  // Cancelled: unlimited simply runs to the end of the paid month.
  if (event.type === "customer.subscription.deleted") {
    await prisma.user.updateMany({ where: { stripeSubscriptionId: String(obj.id) }, data: { stripeSubscriptionId: null } });
  }

  return NextResponse.json({ received: true });
}
