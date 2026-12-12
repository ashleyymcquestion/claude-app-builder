import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { formatWhen } from "@/lib/format";
import { age, GENDER_LABEL } from "@/lib/rules";
import { resolveReport, setVerification } from "./actions";

export default async function AdminPage() {
  await requireAdmin();
  const now = new Date();
  const [events, pending, reports] = await Promise.all([
    prisma.event.findMany({
      where: { endsAt: { gt: new Date(now.getTime() - 7 * 86400_000) } },
      include: {
        rsvps: { where: { status: { in: ["GOING", "WAITLIST"] } }, select: { status: true, attended: true } },
      },
      orderBy: { startsAt: "asc" },
    }),
    prisma.user.findMany({ where: { verification: "PENDING" }, orderBy: { createdAt: "asc" } }),
    prisma.report.findMany({
      where: { status: "OPEN" },
      include: { reporter: true, reported: true },
      orderBy: { createdAt: "asc" },
    }),
  ]);

  return (
    <div className="space-y-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl">Host dashboard</h1>
        <Button asChild><Link href="/admin/events/new">New event</Link></Button>
      </div>

      <section className="space-y-3">
        <h2 className="text-xl">Events</h2>
        {events.length === 0 ? (
          <p className="text-muted-foreground">No events in the last week or coming up. Create one to get started.</p>
        ) : (
          <div className="overflow-x-auto rounded-md border">
            <table className="w-full text-sm">
              <thead className="bg-card text-left text-muted-foreground">
                <tr>
                  <th className="px-4 py-2 font-medium">Event</th>
                  <th className="px-4 py-2 font-medium">When</th>
                  <th className="px-4 py-2 font-medium">List</th>
                  <th className="px-4 py-2 font-medium">Status</th>
                </tr>
              </thead>
              <tbody>
                {events.map((e) => {
                  const going = e.rsvps.filter((r) => r.status === "GOING");
                  const waitlist = e.rsvps.length - going.length;
                  const needsCheckIn = e.endsAt < now && e.status === "PUBLISHED" && going.some((r) => r.attended === null);
                  return (
                    <tr key={e.id} className="border-t">
                      <td className="px-4 py-3">
                        <Link href={`/admin/events/${e.id}`} className="font-medium hover:text-primary">
                          {e.title}
                        </Link>
                        <div className="text-muted-foreground">{e.venue}, {e.city}</div>
                      </td>
                      <td className="px-4 py-3">{formatWhen(e.startsAt)}</td>
                      <td className="px-4 py-3">
                        {going.length}/{e.capacity}
                        {waitlist > 0 && <span className="text-muted-foreground"> (+{waitlist} waiting)</span>}
                      </td>
                      <td className="px-4 py-3">
                        {needsCheckIn ? (
                          <Badge>Check in guests</Badge>
                        ) : (
                          <Badge variant="secondary">{e.status.charAt(0) + e.status.slice(1).toLowerCase()}</Badge>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-xl">Selfie checks waiting ({pending.length})</h2>
        <p className="text-sm text-muted-foreground">
          Until a selfie verification provider is connected, approve people you&apos;ve confirmed are real.
        </p>
        {pending.length === 0 ? (
          <p className="text-muted-foreground">Nobody is waiting.</p>
        ) : (
          <ul className="grid gap-2">
            {pending.map((u) => (
              <li key={u.id} className="flex flex-wrap items-center gap-3 rounded-md border bg-card p-3 text-sm">
                <span className="flex-1">
                  <span className="font-medium">{u.name}</span>, {age(u.birthdate)}, {GENDER_LABEL[u.gender]}, {u.city}
                  <span className="text-muted-foreground"> · {u.email}</span>
                </span>
                <form action={setVerification}>
                  <input type="hidden" name="userId" value={u.id} />
                  <input type="hidden" name="verification" value="VERIFIED" />
                  <Button size="sm">Approve {u.name}</Button>
                </form>
                <form action={setVerification}>
                  <input type="hidden" name="userId" value={u.id} />
                  <input type="hidden" name="verification" value="REJECTED" />
                  <Button size="sm" variant="ghost">Reject</Button>
                </form>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-xl">Open reports ({reports.length})</h2>
        {reports.length === 0 ? (
          <p className="text-muted-foreground">No open reports.</p>
        ) : (
          <ul className="grid gap-2">
            {reports.map((r) => (
              <li key={r.id} className="space-y-2 rounded-md border bg-card p-4 text-sm">
                <p>
                  <span className="font-medium">{r.reporter.name}</span> reported{" "}
                  <span className="font-medium">{r.reported.name}</span> ({r.reported.email}) for{" "}
                  <span className="text-destructive">{r.reason}</span>
                  <span className="text-muted-foreground"> · {formatWhen(r.createdAt)}</span>
                </p>
                {r.details && <p className="whitespace-pre-line text-muted-foreground">{r.details}</p>}
                <form action={resolveReport}>
                  <input type="hidden" name="reportId" value={r.id} />
                  <Button size="sm" variant="outline">Mark resolved</Button>
                </form>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
