import Link from "next/link";
import { notFound } from "next/navigation";
import { Avatar } from "@/components/Avatar";
import { FormError, Notice } from "@/components/FormError";
import { Button } from "@/components/ui/button";
import { blockedIds, requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { sparkStatus } from "@/lib/events";
import { formatPrice, formatWhen } from "@/lib/format";
import { param, type SearchParams } from "@/lib/forms";
import { age, canBuyExtraTime, compatible, EXTRA_TIME_HOURS, FREE_SPARKS_PER_NIGHT, PRICES } from "@/lib/rules";
import { startCheckoutAction } from "../../../billing/actions";
import { sparkAction } from "../actions";

const sparkButton = "bg-spark text-spark-foreground hover:bg-spark/90";

export default async function SparkPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: SearchParams;
}) {
  const me = await requireUser();
  const { id } = await params;
  const sp = await searchParams;
  const event = await prisma.event.findUnique({ where: { id }, omit: { address: true, meetup: true } });
  if (!event) notFound();

  const status = await sparkStatus(me, event);
  const buyTime = status.checkedIn && canBuyExtraTime(event.startsAt, event.endsAt) && (
    <form action={startCheckoutAction}>
      <input type="hidden" name="kind" value="EXTRA_TIME" />
      <input type="hidden" name="eventId" value={event.id} />
      <Button variant="outline">
        {status.open ? `Add ${EXTRA_TIME_HOURS} hours` : `Reopen for ${EXTRA_TIME_HOURS} hours`},{" "}
        {formatPrice(PRICES.EXTRA_TIME.cents)}
      </Button>
    </form>
  );

  if (!status.open) {
    return (
      <div className="mx-auto max-w-xl space-y-4">
        <h1 className="text-3xl">Sparks aren&apos;t open</h1>
        <FormError message={param(sp, "error")} />
        <p className="text-muted-foreground">
          {status.checkedIn
            ? event.endsAt > new Date()
              ? `Sparks open when the night ends, ${formatWhen(event.endsAt, event.timeZone)}.`
              : `Your window closed ${formatWhen(status.window.closes, event.timeZone)}. Missed someone? You can reopen it.`
            : "You can spark people after a night you checked in to."}
        </p>
        <div className="flex flex-wrap gap-3">
          {buyTime}
          <Button asChild variant="ghost"><Link href={`/events/${event.id}`}>Back to the night</Link></Button>
        </div>
      </div>
    );
  }

  const [attendees, blocked, sent] = await Promise.all([
    prisma.rsvp.findMany({
      where: { eventId: id, status: "GOING", checkedInAt: { not: null }, userId: { not: me.id } },
      include: { user: true },
      orderBy: { checkedInAt: "asc" },
    }),
    blockedIds(me.id),
    prisma.spark.findMany({ where: { eventId: id, fromId: me.id } }),
  ]);
  const sentTo = new Set(sent.map((s) => s.toId));
  const people = attendees
    .map((r) => r.user)
    .filter((u) => !blocked.has(u.id) && compatible(me, u));
  const outOfSparks = status.left <= 0;

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <header className="space-y-2">
        <p className="text-sm text-muted-foreground">{event.title}</p>
        <h1 className="text-3xl">Who did you click with?</h1>
        <p className="text-muted-foreground">
          Sparks are private. If someone sparks you back, a chat opens for you both.
          If not, nobody ever finds out.
        </p>
      </header>

      <FormError message={param(sp, "error")} />
      {param(sp, "paid") && <Notice message="Done. Your spark window is longer now." />}

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-spark/50 bg-spark/5 p-4 text-sm">
        <p>
          <span className="font-display text-2xl text-spark">
            {status.unlimited ? "Unlimited" : `${status.left} of ${FREE_SPARKS_PER_NIGHT}`}
          </span>{" "}
          {status.unlimited ? "sparks" : "free sparks left"} · open until {formatWhen(status.window.closes, event.timeZone)}
        </p>
        <div className="flex flex-wrap gap-2">
          {buyTime}
          {!status.unlimited && (
            <Button asChild className={sparkButton}><Link href="/plan">Go unlimited</Link></Button>
          )}
        </div>
      </div>

      {people.length === 0 ? (
        <p className="rounded-md border border-dashed p-8 text-center text-muted-foreground">
          No one checked in at this night matches who you&apos;re looking for.
        </p>
      ) : (
        <ul className="grid gap-3">
          {people.map((u) => (
            <li key={u.id} className="flex items-center gap-4 rounded-md border bg-card p-4">
              <Avatar name={u.name} photoUrl={u.photoUrl} />
              <div className="min-w-0 flex-1">
                <p className="font-display text-lg">
                  {u.name}, {age(u.birthdate)}
                </p>
                {u.bio && <p className="line-clamp-2 text-sm text-muted-foreground">{u.bio}</p>}
              </div>
              {sentTo.has(u.id) ? (
                <span className="text-sm font-medium text-spark">Sparked</span>
              ) : outOfSparks ? (
                <span className="text-sm text-muted-foreground">Out of sparks</span>
              ) : (
                <form action={sparkAction}>
                  <input type="hidden" name="eventId" value={event.id} />
                  <input type="hidden" name="toId" value={u.id} />
                  <Button className={sparkButton} aria-label={`Spark ${u.name}`}>
                    Spark
                  </Button>
                </form>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
