import Link from "next/link";
import { FormError } from "@/components/FormError";
import { requireAdmin } from "@/lib/auth";
import { param, type SearchParams } from "@/lib/forms";
import { createEvent } from "../../actions";
import { EventForm } from "../../EventForm";

export default async function NewEventPage({ searchParams }: { searchParams: SearchParams }) {
  await requireAdmin();
  const sp = await searchParams;
  return (
    <div className="space-y-6">
      <Link href="/admin" className="text-sm text-muted-foreground hover:text-foreground">Host dashboard</Link>
      <h1 className="text-3xl">New event</h1>
      <p className="text-muted-foreground">New events start as drafts. Publish when you&apos;re ready for people to RSVP.</p>
      <FormError message={param(sp, "error")} />
      <EventForm action={createEvent} submitLabel="Save draft" />
    </div>
  );
}
