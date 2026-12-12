import Link from "next/link";
import { Invite } from "@/components/Invite";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { param, type SearchParams } from "@/lib/forms";
import { isSparkWindowOpen } from "@/lib/rules";

export default async function EventsPage({ searchParams }: { searchParams: SearchParams }) {
  const user = await requireUser();
  const sp = await searchParams;
  const city = (param(sp, "city") ?? user.city).trim();
  const now = new Date();

  const [events, mine] = await Promise.all([
    prisma.event.findMany({
      where: {
        status: "PUBLISHED",
        startsAt: { gt: now },
        ...(city ? { city: { equals: city, mode: "insensitive" } } : {}),
      },
      omit: { address: true, meetup: true },
      include: { _count: { select: { rsvps: { where: { status: "GOING" } } } } },
      orderBy: { startsAt: "asc" },
      take: 50,
    }),
    prisma.rsvp.findMany({
      where: { userId: user.id, status: { in: ["GOING", "WAITLIST"] }, event: { endsAt: { gt: new Date(now.getTime() - 24 * 3600_000) } } },
      include: { event: { omit: { address: true, meetup: true } } },
      orderBy: { event: { startsAt: "asc" } },
    }),
  ]);

  const myIds = new Set(mine.map((r) => r.eventId));

  return (
    <div className="space-y-10">
      {mine.length > 0 && (
        <section className="space-y-4">
          <h1 className="text-4xl">Your nights out</h1>
          <div className="grid gap-4">
            {mine.map(({ event, status, attended }) => {
              const sparkOpen = attended === true && isSparkWindowOpen(event.endsAt, now);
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
                      <span className="text-muted-foreground">Sparks open once the host checks the crew in</span>
                    ) : status === "GOING" ? (
                      <span className="text-primary">You&apos;re in the crew</span>
                    ) : (
                      <span className="text-muted-foreground">You&apos;re on the waitlist</span>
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
            <p>No raves with a crew {city ? `in ${city}` : ""} yet. New ones are added every week.</p>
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
              const left = Math.max(0, e.capacity - e._count.rsvps);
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
                      <span className="text-primary">You&apos;re in the crew</span>
                    ) : left === 0 ? (
                      <span className="text-muted-foreground">Crew full. Join the waitlist</span>
                    ) : (
                      <span className="text-primary">{left} of {e.capacity} spots left in the crew</span>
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
