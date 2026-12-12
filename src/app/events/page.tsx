import Link from "next/link";
import { Invite } from "@/components/Invite";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { param, type SearchParams } from "@/lib/forms";
import { canCheckIn, hasUnlimited, isSparkWindowOpen, sparkWindow, UNLIMITED_WINDOW_HOURS } from "@/lib/rules";

export default async function EventsPage({ searchParams }: { searchParams: SearchParams }) {
  const user = await requireUser();
  const sp = await searchParams;
  const city = (param(sp, "city") ?? user.city).trim();
  const now = new Date();

  const recent = new Date(now.getTime() - UNLIMITED_WINDOW_HOURS * 3600_000);
  const [events, mine, extraTime] = await Promise.all([
    prisma.event.findMany({
      where: {
        status: "PUBLISHED",
        endsAt: { gt: now },
        ...(city ? { city: { equals: city, mode: "insensitive" } } : {}),
      },
      omit: { address: true, meetup: true },
      include: { _count: { select: { rsvps: { where: { status: "GOING" } } } } },
      orderBy: { startsAt: "asc" },
      take: 50,
    }),
    prisma.rsvp.findMany({
      where: { userId: user.id, status: "GOING", event: { endsAt: { gt: recent } } },
      include: { event: { omit: { address: true, meetup: true } } },
      orderBy: { event: { startsAt: "asc" } },
    }),
    prisma.purchase.findMany({
      where: { userId: user.id, kind: "EXTRA_TIME", event: { endsAt: { gt: recent } } },
      select: { eventId: true, createdAt: true },
    }),
  ]);
  const unlimited = hasUnlimited(user.unlimitedUntil, now);

  const myIds = new Set(mine.map((r) => r.eventId));

  return (
    <div className="space-y-10">
      {mine.length > 0 && (
        <section className="space-y-4">
          <h1 className="text-4xl">Your nights out</h1>
          <div className="grid gap-4">
            {mine.map(({ event, checkedInAt }) => {
              const bought = extraTime.filter((p) => p.eventId === event.id).map((p) => p.createdAt);
              const window = sparkWindow({ endsAt: event.endsAt, unlimited, extraTimeBought: bought });
              const sparkOpen = !!checkedInAt && isSparkWindowOpen(window, now);
              return (
                <Invite
                  key={event.id}
                  href={sparkOpen ? `/events/${event.id}/spark` : `/events/${event.id}`}
                  title={event.title}
                  category={event.category}
                  venue={event.venue}
                  startsAt={event.startsAt}
                  priceCents={event.priceCents}
                  secret={event.secretLocation}
                  footer={
                    sparkOpen ? (
                      <span className="font-medium text-spark">Sparks are open. Who did you click with?</span>
                    ) : event.endsAt < now ? (
                      <span className="text-muted-foreground">
                        {checkedInAt ? "Your spark window has closed" : "You didn't check in at this night"}
                      </span>
                    ) : checkedInAt ? (
                      <span className="text-primary">You&apos;re checked in</span>
                    ) : canCheckIn(event.startsAt, event.endsAt, now) ? (
                      <span className="font-medium text-primary">Here now? Tap to check in</span>
                    ) : (
                      <span className="text-primary">You&apos;re going</span>
                    )
                  }
                />
              );
            })}
          </div>
        </section>
      )}

      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h2 className="text-4xl">{city ? `Raves and club nights in ${city}` : "Raves and club nights everywhere"}</h2>
          <form className="flex gap-2" role="search">
            <label htmlFor="city" className="sr-only">City</label>
            <Input id="city" name="city" defaultValue={city} placeholder="Any city" className="w-40" />
            <Button variant="outline">Search</Button>
          </form>
        </div>
        {events.length === 0 ? (
          <div className="rounded-md border border-dashed p-8 text-center text-muted-foreground">
            <p>No raves or club nights {city ? `in ${city}` : ""} yet. New ones are added every week.</p>
            {city && (
              <p className="mt-2">
                <Link href="/events?city=" className="text-primary underline-offset-4 hover:underline">
                  See raves in every city
                </Link>
              </p>
            )}
          </div>
        ) : (
          <div className="grid gap-4">
            {events.map((e) => {
              const count = e._count.rsvps;
              return (
                <Invite
                  key={e.id}
                  href={`/events/${e.id}`}
                  title={e.title}
                  category={e.category}
                  venue={e.venue}
                  startsAt={e.startsAt}
                  priceCents={e.priceCents}
                  secret={e.secretLocation}
                  footer={
                    myIds.has(e.id) ? (
                      <span className="text-primary">You&apos;re going</span>
                    ) : e.startsAt <= now ? (
                      <span className="text-primary">On now · {count} {count === 1 ? "single" : "singles"} going</span>
                    ) : (
                      <span className="text-muted-foreground">{count} {count === 1 ? "single" : "singles"} going</span>
                    )
                  }
                />
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
