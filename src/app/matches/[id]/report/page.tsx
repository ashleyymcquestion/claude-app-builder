import Link from "next/link";
import { notFound } from "next/navigation";
import { Field } from "@/components/Field";
import { FormError } from "@/components/FormError";
import { Button } from "@/components/ui/button";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { param, type SearchParams } from "@/lib/forms";
import { reportUser } from "../../actions";

const REASONS = ["Harassment", "Fake profile", "Unsafe behaviour at an event", "Spam or scam", "Other"];

export default async function ReportPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: SearchParams;
}) {
  const me = await requireUser();
  const { id } = await params;
  const sp = await searchParams;
  const match = await prisma.match.findUnique({ where: { id }, include: { userA: true, userB: true } });
  if (!match || (match.userAId !== me.id && match.userBId !== me.id)) notFound();
  const other = match.userAId === me.id ? match.userB : match.userA;

  return (
    <div className="mx-auto max-w-lg space-y-6">
      <h1 className="text-3xl">Report {other.name}</h1>
      <p className="text-muted-foreground">
        Reports are private. {other.name} won&apos;t be told, and you&apos;ll stop seeing each
        other on spark straight away. If you&apos;re in danger, call your local emergency number.
      </p>
      <form action={reportUser} className="grid gap-5 rounded-md border bg-card p-5">
        <FormError message={param(sp, "error")} />
        <input type="hidden" name="matchId" value={match.id} />
        <Field id="reason" label="What happened?">
          <NativeSelect id="reason" name="reason" required defaultValue="" className="w-full">
            <NativeSelectOption value="" disabled>Choose a reason</NativeSelectOption>
            {REASONS.map((r) => (
              <NativeSelectOption key={r} value={r}>{r}</NativeSelectOption>
            ))}
          </NativeSelect>
        </Field>
        <Field id="details" label="Details (optional)">
          <Textarea id="details" name="details" maxLength={2000} rows={4} />
        </Field>
        <div className="flex gap-3">
          <Button variant="destructive">Send report</Button>
          <Button asChild variant="ghost"><Link href={`/matches/${match.id}`}>Cancel</Link></Button>
        </div>
      </form>
    </div>
  );
}
