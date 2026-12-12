import Link from "next/link";
import { notFound } from "next/navigation";
import { FormError, Notice } from "@/components/FormError";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { param, type SearchParams } from "@/lib/forms";
import { age, GENDER_LABEL, reliabilityScore } from "@/lib/rules";
import { markAttendance, setEventStatus, updateEvent } from "../../actions";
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
        where: { status: { in: ["GOING", "WAITLIST"] } },
        include: { user: true },
        orderBy: { createdAt: "asc" },
      },
    },
  });
  if (!event) notFound();

  const going = event.rsvps.filter((r) => r.status === "GOING");
  const waitlist = event.rsvps.filter((r) => r.status === "WAITLIST");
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
        {event.status !== "CANCELLED" && !started && statusButton("CANCELLED", "Cancel rave", "destructive")}
      </div>
      {param(sp, "saved") && <Notice message="Rave saved." />}

      <section className="space-y-3">
        <h2 className="text-2xl">
          Crew: {going.length}/{event.capacity}
          {Object.keys(genderCounts).length > 0 && (
            <span className="ml-2 text-sm text-muted-foreground">
              ({Object.entries(genderCounts).map(([g, n]) => `${n} ${g.toLowerCase()}`).join(", ")})
            </span>
          )}
        </h2>
        {started && going.length > 0 && (
          <p className="text-sm text-muted-foreground">
            Check the crew in at the meet-up or after the rave. Only people marked as here can spark
            each other, and no-shows lower someone&apos;s reliability.
          </p>
        )}
        {going.length === 0 ? (
          <p className="text-muted-foreground">Nobody is on the list yet.</p>
        ) : (
          <ul className="grid gap-2">
            {going.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center gap-3 rounded-md border bg-card p-3 text-sm">
                <span className="flex-1">
                  <span className="font-medium">{r.user.name}</span>, {age(r.user.birthdate)}, {GENDER_LABEL[r.user.gender]}
                  <span className="text-muted-foreground">
                    {" "}· reliability {Math.round(reliabilityScore(r.user.attended, r.user.noShows) * 100)}%
                  </span>
                </span>
                {started && (
                  <>
                    <span className="text-muted-foreground">
                      {r.attended === true ? "Here" : r.attended === false ? "No-show" : "Not checked in"}
                    </span>
                    {(["yes", "no"] as const).map((v) => (
                      <form key={v} action={markAttendance}>
                        <input type="hidden" name="eventId" value={event.id} />
                        <input type="hidden" name="rsvpId" value={r.id} />
                        <input type="hidden" name="attended" value={v} />
                        <Button
                          size="sm"
                          variant={(r.attended === true && v === "yes") || (r.attended === false && v === "no") ? "default" : "outline"}
                          aria-label={`Mark ${r.user.name} as ${v === "yes" ? "here" : "a no-show"}`}
                        >
                          {v === "yes" ? "Here" : "No-show"}
                        </Button>
                      </form>
                    ))}
                  </>
                )}
              </li>
            ))}
          </ul>
        )}
        {waitlist.length > 0 && (
          <p className="text-sm text-muted-foreground">
            Waitlist: {waitlist.map((r) => `${r.user.name} (${GENDER_LABEL[r.user.gender]})`).join(", ")}
          </p>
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
