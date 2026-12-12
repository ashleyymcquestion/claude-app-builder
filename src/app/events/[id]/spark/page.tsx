import Link from "next/link";
import { notFound } from "next/navigation";
import { Avatar } from "@/components/Avatar";
import { FormError } from "@/components/FormError";
import { Button } from "@/components/ui/button";
import { blockedIds, requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { formatWhen } from "@/lib/format";
import { param, type SearchParams } from "@/lib/forms";
import { age, compatible, isSparkWindowOpen, sparkWindow } from "@/lib/rules";
import { sparkAction } from "../actions";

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

  const myRsvp = await prisma.rsvp.findUnique({ where: { eventId_userId: { eventId: id, userId: me.id } } });
  const open = myRsvp?.attended === true && isSparkWindowOpen(event.endsAt);

  if (!open) {
    return (
      <div className="mx-auto max-w-xl space-y-4">
        <h1 className="text-3xl">Sparks aren&apos;t open</h1>
        <p className="text-muted-foreground">
          You can spark people for 24 hours after a rave where the host checked you in.
        </p>
        <Button asChild variant="outline"><Link href="/events">Back to raves</Link></Button>
      </div>
    );
  }

  const [attendees, blocked, sent] = await Promise.all([
    prisma.rsvp.findMany({
      where: { eventId: id, attended: true, userId: { not: me.id } },
      include: { user: true },
    }),
    blockedIds(me.id),
    prisma.spark.findMany({ where: { eventId: id, fromId: me.id } }),
  ]);
  const sentTo = new Set(sent.map((s) => s.toId));
  const people = attendees
    .map((r) => r.user)
    .filter((u) => !blocked.has(u.id) && compatible(me, u));

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <header className="space-y-2">
        <p className="text-sm text-muted-foreground">{event.title}</p>
        <h1 className="text-3xl">Who did you click with?</h1>
        <p className="text-muted-foreground">
          Sparks are private. If someone sparks you back, a chat opens for you both.
          If not, nobody ever finds out. Open until {formatWhen(sparkWindow(event.endsAt).closes)}.
        </p>
      </header>
      <FormError message={param(sp, "error")} />
      {people.length === 0 ? (
        <p className="rounded-md border border-dashed p-8 text-center text-muted-foreground">
          No one in this crew matches who you&apos;re looking for.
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
              ) : (
                <form action={sparkAction}>
                  <input type="hidden" name="eventId" value={event.id} />
                  <input type="hidden" name="toId" value={u.id} />
                  <Button className="bg-spark text-spark-foreground hover:bg-spark/90" aria-label={`Spark ${u.name}`}>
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
