import Link from "next/link";
import { notFound } from "next/navigation";
import { FormError, Notice } from "@/components/FormError";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { param, type SearchParams } from "@/lib/forms";
import { formatWhen } from "@/lib/format";
import { age, GENDER_LABEL } from "@/lib/rules";
import { setEventStatus, undoCheckIn, updateEvent } from "../../actions";
import { EventForm } from "../../EventForm";

export default async function AdminEventPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: SearchParams;
}) {
  await requireAdmin();
  const { id } = await params;
  const sp = await searchParams;
  const event = await prisma.event.findUnique({
    where: { id },
    include: {
      rsvps: {
        where: { status: "GOING" },
        include: { user: true },
        orderBy: { createdAt: "asc" },
      },
    },
  });
  if (!event) notFound();

  const going = event.rsvps;
  const here = going.filter((r) => r.checkedInAt).length;
  const started = event.startsAt <= new Date();
  const genderCounts = going.reduce<Record<string, number>>((acc, r) => {
    acc[GENDER_LABEL[r.user.gender]] = (acc[GENDER_LABEL[r.user.gender]] ?? 0) + 1;
    return acc;
  }, {});

  const statusButton = (status: "DRAFT" | "PUBLISHED" | "CANCELLED", label: string, variant: "default" | "outline" | "destructive") => (
    <form action={setEventStatus}>
      <input type="hidden" name="eventId" value={event.id} />
      <input type="hidden" name="status" value={status} />
      <Button size="sm" variant={variant}>{label}</Button>
    </form>
  );

  return (
    <div className="space-y-8">
      <Link href="/admin" className="text-sm text-muted-foreground hover:text-foreground">Host dashboard</Link>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="flex-1 text-3xl">{event.title}</h1>
        <Badge variant="secondary">{event.status.charAt(0) + event.status.slice(1).toLowerCase()}</Badge>
        {event.status !== "PUBLISHED" && statusButton("PUBLISHED", "Publish", "default")}
        {event.status === "PUBLISHED" && !started && statusButton("DRAFT", "Unpublish", "outline")}
        {event.status !== "CANCELLED" && !started && statusButton("CANCELLED", "Cancel night", "destructive")}
      </div>
      {param(sp, "saved") && <Notice message="Night saved." />}

      <section className="space-y-3">
        <h2 className="text-2xl">
          Going: {going.length}
          <span className="ml-2 text-sm text-muted-foreground">
            {here} checked in
            {Object.keys(genderCounts).length > 0 &&
              ` · ${Object.entries(genderCounts).map(([g, n]) => `${n} ${g.toLowerCase()}`).join(", ")}`}
          </span>
        </h2>
        <p className="text-sm text-muted-foreground">
          Members check themselves in with &quot;I&apos;m here&quot; from an hour before doors. Only
          checked-in people can spark each other. Undo a check-in if someone clearly wasn&apos;t there.
        </p>
        {going.length === 0 ? (
          <p className="text-muted-foreground">Nobody is going yet.</p>
        ) : (
          <ul className="grid gap-2">
            {going.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center gap-3 rounded-md border bg-card p-3 text-sm">
                <span className="flex-1">
                  <span className="font-medium">{r.user.name}</span>, {age(r.user.birthdate)}, {GENDER_LABEL[r.user.gender]}
                </span>
                <span className="text-muted-foreground">
                  {r.checkedInAt ? `Checked in ${formatWhen(r.checkedInAt, event.timeZone)}` : "Not checked in"}
                </span>
                {r.checkedInAt && (
                  <form action={undoCheckIn}>
                    <input type="hidden" name="eventId" value={event.id} />
                    <input type="hidden" name="rsvpId" value={r.id} />
                    <Button size="sm" variant="outline" aria-label={`Undo ${r.user.name}'s check-in`}>
                      Undo check-in
                    </Button>
                  </form>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-2xl">Details</h2>
        <FormError message={param(sp, "error")} />
        <EventForm action={updateEvent} event={event} submitLabel="Save changes" />
      </section>
    </div>
  );
}
