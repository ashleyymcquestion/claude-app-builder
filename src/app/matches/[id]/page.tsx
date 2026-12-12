import Link from "next/link";
import { notFound } from "next/navigation";
import { AutoRefresh } from "@/components/AutoRefresh";
import { Avatar } from "@/components/Avatar";
import { FormError, Notice } from "@/components/FormError";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { blockedIds, requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { param, type SearchParams } from "@/lib/forms";
import { age } from "@/lib/rules";
import { cn } from "@/lib/utils";
import { blockUser, sendMessage } from "../actions";

export default async function ChatPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: SearchParams;
}) {
  const me = await requireUser();
  const { id } = await params;
  const sp = await searchParams;
  const match = await prisma.match.findUnique({
    where: { id },
    include: {
      userA: true,
      userB: true,
      event: { omit: { address: true, meetup: true } },
      messages: { orderBy: { createdAt: "asc" }, take: 500 },
    },
  });
  if (!match || (match.userAId !== me.id && match.userBId !== me.id)) notFound();
  const other = match.userAId === me.id ? match.userB : match.userA;
  if ((await blockedIds(me.id)).has(other.id)) notFound();

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-5">
      <AutoRefresh />
      <Link href="/matches" className="text-sm text-muted-foreground hover:text-foreground">
        All matches
      </Link>
      <header className="flex items-center gap-4">
        <Avatar name={other.name} photoUrl={other.photoUrl} className="size-14" />
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl">
            {other.name}, {age(other.birthdate)}
          </h1>
          <p className="text-sm text-muted-foreground">You met at {match.event.title}</p>
        </div>
      </header>
      {other.bio && <p className="text-sm text-muted-foreground">{other.bio}</p>}

      {param(sp, "new") && (
        <Notice message={`You and ${other.name} sparked each other. Say hello.`} />
      )}

      <ol className="flex min-h-48 flex-col gap-2 rounded-md border bg-card p-4" aria-label="Messages">
        {match.messages.length === 0 && (
          <li className="m-auto text-sm text-muted-foreground">No messages yet.</li>
        )}
        {match.messages.map((m) => {
          const mine = m.senderId === me.id;
          return (
            <li
              key={m.id}
              className={cn(
                "max-w-[80%] rounded-lg px-3 py-2 text-sm whitespace-pre-line",
                mine ? "self-end bg-primary text-primary-foreground" : "self-start bg-secondary",
              )}
            >
              <span className="sr-only">{mine ? "You" : other.name}: </span>
              {m.body}
            </li>
          );
        })}
      </ol>

      <form action={sendMessage} className="grid gap-2">
        <FormError message={param(sp, "error")} />
        <input type="hidden" name="matchId" value={match.id} />
        <label htmlFor="body" className="sr-only">Message</label>
        <Textarea id="body" name="body" required maxLength={2000} rows={2} placeholder={`Message ${other.name}`} />
        <div className="flex justify-end">
          <Button>Send</Button>
        </div>
      </form>

      <footer className="flex flex-wrap items-center gap-3 border-t pt-4 text-sm text-muted-foreground">
        <span>Something not right?</span>
        <form action={blockUser}>
          <input type="hidden" name="matchId" value={match.id} />
          <Button variant="ghost" size="sm">Block {other.name}</Button>
        </form>
        <Button asChild variant="ghost" size="sm" className="text-destructive hover:text-destructive">
          <Link href={`/matches/${match.id}/report`}>Report {other.name}</Link>
        </Button>
      </footer>
    </div>
  );
}
