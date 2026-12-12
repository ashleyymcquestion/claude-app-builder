import Link from "next/link";
import { notFound } from "next/navigation";
import { FormError, Notice } from "@/components/FormError";
import { Button } from "@/components/ui/button";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { formatPrice, formatWhen } from "@/lib/format";
import { param, type SearchParams } from "@/lib/forms";
import {
  canSeeAddress,
  canSeeMeetup,
  isSparkWindowOpen,
  locationDropsAt,
  sparkWindow,
} from "@/lib/rules";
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
  // The address and meet spot are deliberately left out of this query. They
  // are loaded below only for people allowed to see them, so a secret
  // location can never reach the browser by accident.
  const found = await prisma.event.findUnique({
    where: { id },
    omit: { address: true, meetup: true },
    include: { _count: { select: { rsvps: { where: { status: "GOING" } } } } },
  });
  if (!found || (found.status === "DRAFT" && user.role !== "ADMIN")) notFound();
  const mine = await prisma.rsvp.findUnique({ where: { eventId_userId: { eventId: id, userId: user.id } } });

  const now = new Date();
  const left = Math.max(0, found.capacity - found._count.rsvps);
  const upcoming = found.startsAt > now;
  const active = mine && mine.status !== "CANCELLED";
  const sparkOpen = mine?.attended === true && isSparkWindowOpen(found.endsAt, now);
  const rsvpMsg = param(sp, "rsvp");
  const inCrew = mine?.status === "GOING";
  const viewer = {
    secret: found.secretLocation,
    inCrew,
    isHost: user.role === "ADMIN",
    startsAt: found.startsAt,
    now,
  };
  const showAddress = canSeeAddress(viewer);
  const showMeetup = canSeeMeetup(viewer);
  const dropsAt = locationDropsAt(found.startsAt);
  const location =
    showAddress || showMeetup
      ? await prisma.event.findUniqueOrThrow({ where: { id }, select: { address: true, meetup: true } })
      : null;
  const event = {
    ...found,
    address: showAddress ? location!.address : "",
    meetup: showMeetup ? location!.meetup : "",
  };

  return (
    <article className="mx-auto max-w-2xl space-y-8">
      <Link href="/events" className="text-sm text-muted-foreground hover:text-foreground">
        All raves
      </Link>
      <header className="space-y-3">
        <p className="text-sm text-muted-foreground">{event.category}</p>
        <h1 className="text-5xl leading-none">{event.title}</h1>
        {event.status === "CANCELLED" && (
          <p className="text-destructive">This rave has been cancelled.</p>
        )}
      </header>

      {/* The meet spot is the heart of the night: crew only, and for secret
          raves it drops with the address. */}
      {upcoming && (!showMeetup || event.meetup) && (
        <section className="rounded-md border border-spark/50 bg-spark/5 p-5" aria-labelledby="meetup">
          <h2 id="meetup" className="text-2xl text-spark">Crew meet spot</h2>
          {showMeetup ? (
            <p className="mt-1 text-lg">{event.meetup}</p>
          ) : (
            <p className="mt-1 text-muted-foreground">
              {inCrew
                ? `Drops to the crew ${formatWhen(dropsAt)}.`
                : "Join the crew to get the meet spot. You'll meet up before doors and go in together."}
            </p>
          )}
        </section>
      )}

      <dl className="grid gap-4 border-y py-5 sm:grid-cols-3">
        <div>
          <dt className="text-xs text-muted-foreground">Doors</dt>
          <dd>{formatWhen(event.startsAt)}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">Where</dt>
          <dd>{event.venue}</dd>
          {showAddress ? (
            <dd className="text-sm text-muted-foreground">{event.address}, {event.city}</dd>
          ) : (
            <dd className="text-sm text-muted-foreground">
              Secret location in {event.city}.{" "}
              {inCrew ? `Address drops ${formatWhen(dropsAt)}.` : "The address drops to the crew 24 hours before."}
            </dd>
          )}
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">Ticket</dt>
          <dd>{event.priceCents === 0 ? "Free entry" : formatPrice(event.priceCents)}</dd>
        </div>
      </dl>

      <p className="whitespace-pre-line leading-relaxed text-foreground/90">{event.description}</p>

      <aside className="border-l-2 border-primary/60 pl-4 text-sm text-muted-foreground">
        Look after your crew. Arrive together, keep your phone charged, drink water,
        and leave together or tell someone when you go. If anyone makes you
        uncomfortable, tell venue staff straight away.
      </aside>

      <section className="space-y-4 rounded-md border bg-card p-5">
        <FormError message={param(sp, "error")} />
        {rsvpMsg === "going" && <Notice message="You're in the crew. See you at the meet-up." />}
        {rsvpMsg === "waitlist" && (
          <Notice message="You're on the waitlist. If a spot opens up that keeps the crew balanced, it's yours." />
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
                ? "Sparks open once the host checks the crew in."
                : "This rave has finished."}
          </p>
        ) : event.status !== "PUBLISHED" ? null : active ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p>{mine.status === "GOING" ? "You're in the crew." : "You're on the waitlist."}</p>
            <form action={cancelRsvpAction}>
              <input type="hidden" name="eventId" value={event.id} />
              <Button variant="outline">Give up my spot</Button>
            </form>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-muted-foreground">
              {left > 0 ? `${left} of ${event.capacity} spots left in the crew.` : "This crew is full."}
              {" "}Crews are kept balanced, so you may be waitlisted. Buy your own ticket for the rave.
            </p>
            <form action={rsvpAction}>
              <input type="hidden" name="eventId" value={event.id} />
              <Button>{left > 0 ? "Join the crew" : "Join the waitlist"}</Button>
            </form>
          </div>
        )}
      </section>
    </article>
  );
}
