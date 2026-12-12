import Link from "next/link";
import { Avatar } from "@/components/Avatar";
import { Notice } from "@/components/FormError";
import { blockedIds, requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { param, type SearchParams } from "@/lib/forms";

export default async function MatchesPage({ searchParams }: { searchParams: SearchParams }) {
  const me = await requireUser();
  const sp = await searchParams;
  const [matches, blocked] = await Promise.all([
    prisma.match.findMany({
      where: { OR: [{ userAId: me.id }, { userBId: me.id }] },
      include: {
        userA: true,
        userB: true,
        event: { omit: { address: true, meetup: true } },
        messages: { orderBy: { createdAt: "desc" }, take: 1 },
      },
      orderBy: { createdAt: "desc" },
    }),
    blockedIds(me.id),
  ]);
  const visible = matches
    .map((m) => ({ ...m, other: m.userAId === me.id ? m.userB : m.userA }))
    .filter((m) => !blocked.has(m.other.id));

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <h1 className="text-3xl">Matches</h1>
      {param(sp, "blocked") && <Notice message="Blocked. You won't see each other on spark again." />}
      {param(sp, "reported") && (
        <Notice message="Thanks for telling us. We'll review your report, and you won't see this person again." />
      )}
      {visible.length === 0 ? (
        <div className="rounded-md border border-dashed p-8 text-center text-muted-foreground">
          <p>No matches yet. They appear here when you and someone you met at a night spark each other.</p>
          <p className="mt-2">
            <Link href="/events" className="text-primary underline-offset-4 hover:underline">
              Find a rave
            </Link>
          </p>
        </div>
      ) : (
        <ul className="grid gap-3">
          {visible.map((m) => {
            const last = m.messages[0];
            return (
              <li key={m.id}>
                <Link
                  href={`/matches/${m.id}`}
                  className="flex items-center gap-4 rounded-md border bg-card p-4 hover:border-primary/60"
                >
                  <Avatar name={m.other.name} photoUrl={m.other.photoUrl} />
                  <div className="min-w-0 flex-1">
                    <p className="font-display text-lg">{m.other.name}</p>
                    <p className="truncate text-sm text-muted-foreground">
                      {last
                        ? `${last.senderId === me.id ? "You: " : ""}${last.body}`
                        : `You met at ${m.event.title}. Say hello.`}
                    </p>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
