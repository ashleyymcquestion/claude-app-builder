import Link from "next/link";
import { notFound } from "next/navigation";
import { FormError, Notice } from "@/components/FormError";
import { Button } from "@/components/ui/button";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { formatPrice, formatWhen } from "@/lib/format";
import { param, type SearchParams } from "@/lib/forms";
import { isSparkWindowOpen, sparkWindow } from "@/lib/rules";
import { cancelRsvpAction, rsvpAction } from "./actions";

export default async function EventPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: SearchParams;
}) {
  const user = await requireUser();
  const { id } = await params;
  const sp = await searchParams;
  const event = await prisma.event.findUnique({
    where: { id },
    include: { _count: { select: { rsvps: { where: { status: "GOING" } } } } },
  });
  if (!event || (event.status === "DRAFT" && user.role !== "ADMIN")) notFound();
  const mine = await prisma.rsvp.findUnique({ where: { eventId_userId: { eventId: id, userId: user.id } } });

  const now = new Date();
  const left = Math.max(0, event.capacity - event._count.rsvps);
  const upcoming = event.startsAt > now;
  const active = mine && mine.status !== "CANCELLED";
  const sparkOpen = mine?.attended === true && isSparkWindowOpen(event.endsAt, now);
  const rsvpMsg = param(sp, "rsvp");

  return (
    <article className="mx-auto max-w-2xl space-y-8">
      <Link href="/events" className="text-sm text-muted-foreground hover:text-foreground">
        All events
      </Link>
      <header className="space-y-3">
        <p className="text-sm text-muted-foreground">{event.category}</p>
        <h1 className="text-4xl leading-tight">{event.title}</h1>
        {event.status === "CANCELLED" && (
          <p className="text-destructive">This event has been cancelled.</p>
        )}
      </header>

      <dl className="grid gap-4 border-y py-5 sm:grid-cols-3">
        <div>
          <dt className="text-xs text-muted-foreground">When</dt>
          <dd>{formatWhen(event.startsAt)}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">Where</dt>
          <dd>{event.venue}</dd>
          <dd className="text-sm text-muted-foreground">{event.address}, {event.city}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">Price</dt>
          <dd>{formatPrice(event.priceCents)}</dd>
        </div>
      </dl>

      <p className="whitespace-pre-line leading-relaxed text-foreground/90">{event.description}</p>

      <section className="space-y-4 rounded-md border bg-card p-5">
        <FormError message={param(sp, "error")} />
        {rsvpMsg === "going" && <Notice message="You're on the list. See you there." />}
        {rsvpMsg === "waitlist" && (
          <Notice message="You're on the waitlist. If a place opens up that keeps the group balanced, it's yours." />
        )}

        {sparkOpen ? (
          <div className="space-y-3">
            <p>
              Sparks are open until {formatWhen(sparkWindow(event.endsAt).closes)}.
            </p>
            <Button asChild className="bg-spark text-spark-foreground hover:bg-spark/90">
              <Link href={`/events/${event.id}/spark`}>Choose who you clicked with</Link>
            </Button>
          </div>
        ) : !upcoming ? (
          <p className="text-muted-foreground">
            {mine?.attended === true
              ? "The spark window for this event has closed."
              : active && mine.attended === null
                ? "Sparks open once the host checks everyone in."
                : "This event has finished."}
          </p>
        ) : event.status !== "PUBLISHED" ? null : active ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p>{mine.status === "GOING" ? "You're on the list." : "You're on the waitlist."}</p>
            <form action={cancelRsvpAction}>
              <input type="hidden" name="eventId" value={event.id} />
              <Button variant="outline">Cancel my place</Button>
            </form>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-muted-foreground">
              {left > 0 ? `${left} of ${event.capacity} places left.` : "This event is full."}
              {" "}Groups are kept balanced, so you may be waitlisted.
            </p>
            <form action={rsvpAction}>
              <input type="hidden" name="eventId" value={event.id} />
              <Button>{left > 0 ? "Put me on the list" : "Join the waitlist"}</Button>
            </form>
          </div>
        )}
      </section>
    </article>
  );
}
