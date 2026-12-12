import Link from "next/link";
import { notFound } from "next/navigation";
import { Button } from "@/components/ui/button";
import { requireUser } from "@/lib/auth";
import { paymentProvider } from "@/lib/billing";
import { prisma } from "@/lib/db";
import { formatPrice } from "@/lib/format";
import { param, type SearchParams } from "@/lib/forms";
import { PRICES } from "@/lib/rules";
import { confirmTestPurchaseAction } from "../actions";

/** Simulated checkout for development. No card, no charge. */
export default async function TestCheckoutPage({ searchParams }: { searchParams: SearchParams }) {
  await requireUser();
  if (paymentProvider()?.name !== "test") notFound();
  const sp = await searchParams;
  const kind = param(sp, "kind");
  if (kind !== "EXTRA_TIME" && kind !== "UNLIMITED_MONTH") notFound();
  const eventId = param(sp, "event");
  const event =
    kind === "EXTRA_TIME" && eventId
      ? await prisma.event.findUnique({ where: { id: eventId }, select: { id: true, title: true } })
      : null;
  if (kind === "EXTRA_TIME" && !event) notFound();
  const price = PRICES[kind];
  const back = event ? `/events/${event.id}/spark` : "/plan";

  return (
    <div className="mx-auto max-w-md space-y-6">
      <p className="rounded-md border border-dashed border-primary/60 p-3 text-sm text-muted-foreground">
        Test checkout. No card is charged. With Stripe keys set, members pay on
        Stripe&apos;s page instead.
      </p>
      <div className="space-y-4 rounded-md border bg-card p-6">
        <h1 className="text-3xl">{price.label}</h1>
        {event && <p className="text-muted-foreground">For {event.title}</p>}
        <p className="font-display text-4xl">
          {formatPrice(price.cents)}
          {kind === "UNLIMITED_MONTH" && <span className="text-base text-muted-foreground"> / month</span>}
        </p>
        <form action={confirmTestPurchaseAction} className="flex flex-wrap gap-3">
          <input type="hidden" name="kind" value={kind} />
          {event && <input type="hidden" name="eventId" value={event.id} />}
          <Button>Pay {formatPrice(price.cents)}</Button>
          <Button asChild variant="ghost"><Link href={back}>Cancel</Link></Button>
        </form>
      </div>
    </div>
  );
}
