import Link from "next/link";
import { notFound } from "next/navigation";
import { FormError, Notice } from "@/components/FormError";
import { Button } from "@/components/ui/button";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { sparkStatus } from "@/lib/events";
import { formatPrice, formatWhen } from "@/lib/format";
import { param, type SearchParams } from "@/lib/forms";
import {
  canBuyExtraTime,
  canCheckIn,
  canSeeAddress,
  canSeeMeetup,
  FREE_SPARKS_PER_NIGHT,
  locationDropsAt,
  PRICES,
} from "@/lib/rules";
import { startCheckoutAction } from "../../billing/actions";
import { cancelGoingAction, checkInAction, goingAction } from "./actions";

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
  const finished = found.endsAt <= now;
  const going = mine?.status === "GOING";
  const checkInOpen = found.status === "PUBLISHED" && canCheckIn(found.startsAt, found.endsAt, now);
  const sparks = going && mine.checkedInAt ? await sparkStatus(user, found) : null;
  const done = param(sp, "done");
  const viewer = {
    secret: found.secretLocation,
    going,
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
        All nights
      </Link>
      <header className="space-y-3">
        <p className="text-sm text-muted-foreground">{event.category}</p>
        <h1 className="text-5xl leading-none">{event.title}</h1>
        {event.status === "CANCELLED" && (
          <p className="text-destructive">This rave has been cancelled.</p>
        )}
      </header>

      {/* The meet spot is for people going, and for secret raves it drops
          with the address. */}
      {!finished && (!showMeetup || event.meetup) && (
        <section className="rounded-md border border-spark/50 bg-spark/5 p-5" aria-labelledby="meetup">
          <h2 id="meetup" className="text-2xl text-spark">Singles meet spot</h2>
          {showMeetup ? (
            <p className="mt-1 text-lg">{event.meetup}</p>
          ) : (
            <p className="mt-1 text-muted-foreground">
              {going
                ? `Drops to everyone going ${formatWhen(dropsAt, event.timeZone)}.`
                : "Say you're going to get the meet spot, where singles going tonight meet before doors."}
            </p>
          )}
        </section>
      )}

      <dl className="grid gap-4 border-y py-5 sm:grid-cols-3">
        <div>
          <dt className="text-xs text-muted-foreground">Doors</dt>
          <dd>{formatWhen(event.startsAt, event.timeZone)}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">Where</dt>
          <dd>{event.venue}</dd>
          {showAddress ? (
            <dd className="text-sm text-muted-foreground">{event.address}, {event.city}</dd>
          ) : (
            <dd className="text-sm text-muted-foreground">
              Secret location in {event.city}.{" "}
              {going ? `Address drops ${formatWhen(dropsAt, event.timeZone)}.` : "The address drops to everyone going 24 hours before."}
            </dd>
          )}
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">Ticket</dt>
          <dd>{event.priceCents === null ? "Tickets on sale" : event.priceCents === 0 ? "Free entry" : formatPrice(event.priceCents)}</dd>
        </div>
      </dl>

      <p className="whitespace-pre-line leading-relaxed text-foreground/90">{event.description}</p>

      <aside className="border-l-2 border-primary/60 pl-4 text-sm text-muted-foreground">
        Look after yourself and each other. Tell a friend where you are, keep your
        phone charged, drink water, and plan your ride home. If anyone makes you
        uncomfortable, tell venue staff straight away.
      </aside>

      <section className="space-y-4 rounded-md border bg-card p-5" aria-live="polite">
        <FormError message={param(sp, "error")} />
        {done === "going" && <Notice message="You're going. Tap I'm here when you arrive so you can spark people after." />}
        <NightAction
          eventId={event.id}
          status={event.status}
          finished={finished}
          going={going}
          checkedIn={!!sparks}
          checkInOpen={checkInOpen}
          endsAt={event.endsAt}
          timeZone={event.timeZone}
          goingCount={event._count.rsvps}
          sparks={sparks}
          canBuyTime={!!sparks && canBuyExtraTime(event.startsAt, event.endsAt, now)}
        />
      </section>
    </article>
  );
}

const sparkButton = "bg-spark text-spark-foreground hover:bg-spark/90";

function NightAction(p: {
  eventId: string;
  status: string;
  finished: boolean;
  going: boolean;
  checkedIn: boolean;
  checkInOpen: boolean;
  endsAt: Date;
  timeZone: string;
  goingCount: number;
  sparks: Awaited<ReturnType<typeof sparkStatus>> | null;
  canBuyTime: boolean;
}) {
  const hidden = <input type="hidden" name="eventId" value={p.eventId} />;
  if (p.status === "CANCELLED") return null;

  if (p.finished) {
    if (!p.sparks) return <p className="text-muted-foreground">This night has finished.</p>;
    if (p.sparks.open) {
      return (
        <div className="space-y-3">
          <p>
            Sparks are open until {formatWhen(p.sparks.window.closes, p.timeZone)}.{" "}
            <span className="text-muted-foreground">
              {p.sparks.unlimited ? "You're unlimited." : `${p.sparks.left} of ${FREE_SPARKS_PER_NIGHT} free sparks left.`}
            </span>
          </p>
          <Button asChild className={sparkButton}>
            <Link href={`/events/${p.eventId}/spark`}>Choose who you clicked with</Link>
          </Button>
        </div>
      );
    }
    return (
      <div className="space-y-3">
        <p className="text-muted-foreground">Your spark window for this night has closed.</p>
        {p.canBuyTime && (
          <form action={startCheckoutAction}>
            <input type="hidden" name="kind" value="EXTRA_TIME" />
            {hidden}
            <Button variant="outline">Reopen for 24 hours, {formatPrice(PRICES.EXTRA_TIME.cents)}</Button>
          </form>
        )}
      </div>
    );
  }

  if (p.status !== "PUBLISHED") return null;

  if (p.checkedIn) {
    return (
      <p>
        You&apos;re checked in. Sparks open when the night ends, {formatWhen(p.endsAt, p.timeZone)}.
      </p>
    );
  }

  const who = p.goingCount === 1 ? "1 single going" : `${p.goingCount} singles going`;
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <p className="text-muted-foreground">
        {p.checkInOpen
          ? "Here now? Check in so you can spark people you meet tonight."
          : p.going
            ? `You're going. ${who}. Check in opens an hour before doors.`
            : `${who}. Buy your own ticket, then say you're going.`}
      </p>
      <div className="flex flex-wrap gap-2">
        {p.checkInOpen && (
          <form action={checkInAction}>
            {hidden}
            <Button>I&apos;m here</Button>
          </form>
        )}
        {!p.going && !p.checkInOpen && (
          <form action={goingAction}>
            {hidden}
            <Button>I&apos;m going</Button>
          </form>
        )}
        {p.going && (
          <form action={cancelGoingAction}>
            {hidden}
            <Button variant="outline">Not going anymore</Button>
          </form>
        )}
      </div>
    </div>
  );
}
