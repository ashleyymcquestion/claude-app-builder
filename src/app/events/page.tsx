import Link from "next/link";
import { Invite } from "@/components/Invite";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { requireUser } from "@/lib/auth";
import { CITY_NAMES, DEFAULT_CITY } from "@/lib/cities";
import { prisma } from "@/lib/db";
import { param, type SearchParams } from "@/lib/forms";
import { canCheckIn, hasUnlimited, isSparkWindowOpen, sparkWindow, UNLIMITED_WINDOW_HOURS } from "@/lib/rules";

export default async function EventsPage({ searchParams }: { searchParams: SearchParams }) {
  const user = await requireUser();
  const sp = await searchParams;
  const now = new Date();
  // Only cities spark is open in (src/lib/cities.ts).
  const live = { status: "PUBLISHED" as const, endsAt: { gt: now }, city: { in: CITY_NAMES } };
  const manyCities = CITY_NAMES.length > 1;

  // Every city with nights coming up, busiest first.
  const cities = (
    await prisma.event.groupBy({ by: ["city"], where: live, _count: { _all: true } })
  ).sort((a, b) => b._count._all - a._count._all || a.city.localeCompare(b.city));
  const total = cities.reduce((n, c) => n + c._count._all, 0);
  const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

  // ?city= picks a city ("" means all of them). With no choice yet, start in
  // the member's own city if it has nights. With one city, it's always that.
  const asked = manyCities ? param(sp, "city") : undefined;
  const city = manyCities
    ? (asked ?? (cities.some((c) => same(c.city, user.city)) ? user.city : "")).trim()
    : DEFAULT_CITY.city;

  const recent = new Date(now.getTime() - UNLIMITED_WINDOW_HOURS * 3600_000);
  const [events, mine, extraTime] = await Promise.all([
    prisma.event.findMany({
      where: {
        ...live,
        ...(city ? { city: { in: CITY_NAMES, equals: city, mode: "insensitive" as const } } : {}),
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
                  city={event.city}
                  startsAt={event.startsAt}
                  timeZone={event.timeZone}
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
          <h2 className="text-4xl">{city ? `Raves and club nights in ${city}` : "Raves and club nights around the world"}</h2>
          {manyCities && <form className="flex gap-2" role="search">
            <label htmlFor="city" className="sr-only">City</label>
            <Input id="city" name="city" defaultValue={city} placeholder="Search a city" className="w-44" />
            <Button variant="outline">Search</Button>
          </form>}
        </div>
        {manyCities && <nav aria-label="Cities" className="flex flex-wrap gap-2">
          <CityLink href="/events?city=" active={!city} label="All cities" count={total} />
          {cities.map((c) => (
            <CityLink
              key={c.city}
              href={`/events?city=${encodeURIComponent(c.city)}`}
              active={same(c.city, city)}
              label={c.city}
              count={c._count._all}
            />
          ))}
        </nav>}
        {events.length === 0 ? (
          <div className="rounded-md border border-dashed p-8 text-center text-muted-foreground">
            <p>No raves or club nights {city ? `in ${city}` : ""} yet. New ones are added every week.</p>
            {city && manyCities && (
              <p className="mt-2">
                <Link href="/events?city=" className="text-primary underline-offset-4 hover:underline">
                  See nights in every city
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
                  city={e.city}
                  startsAt={e.startsAt}
                  timeZone={e.timeZone}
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

function CityLink({ href, active, label, count }: { href: string; active: boolean; label: string; count: number }) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={
        "inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3.5 text-sm transition-colors " +
        (active
          ? "border-primary bg-primary/15 text-foreground"
          : "text-muted-foreground hover:border-primary/60 hover:text-foreground")
      }
    >
      {label}
      <span className="text-xs text-muted-foreground">{count}</span>
    </Link>
  );
}
