import type { Event } from "@prisma/client";
import { Field } from "@/components/Field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

/** Format a date for a datetime-local input, in the server's time zone. */
function toInput(d?: Date) {
  if (!d) return undefined;
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function EventForm({
  action,
  event,
  submitLabel,
}: {
  action: (formData: FormData) => Promise<void>;
  event?: Event;
  submitLabel: string;
}) {
  return (
    <form action={action} className="grid gap-5 rounded-md border bg-card p-5">
      {event && <input type="hidden" name="eventId" value={event.id} />}
      <div className="grid gap-4 sm:grid-cols-[2fr_1fr]">
        <Field id="title" label="Title">
          <Input id="title" name="title" required maxLength={100} defaultValue={event?.title} placeholder="Sunset 5K and tacos" />
        </Field>
        <Field id="category" label="Category">
          <Input id="category" name="category" required maxLength={40} defaultValue={event?.category} placeholder="Run club" />
        </Field>
      </div>
      <Field id="description" label="Description" hint="What you'll do, what to bring, and how the group will mix.">
        <Textarea id="description" name="description" required maxLength={3000} rows={5} defaultValue={event?.description} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field id="venue" label="Venue">
          <Input id="venue" name="venue" required maxLength={100} defaultValue={event?.venue} />
        </Field>
        <Field id="address" label="Address">
          <Input id="address" name="address" required maxLength={200} defaultValue={event?.address} />
        </Field>
        <Field id="city" label="City">
          <Input id="city" name="city" required maxLength={60} defaultValue={event?.city} />
        </Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-4">
        <Field id="startsAt" label="Starts">
          <Input id="startsAt" name="startsAt" type="datetime-local" required defaultValue={toInput(event?.startsAt)} />
        </Field>
        <Field id="endsAt" label="Ends">
          <Input id="endsAt" name="endsAt" type="datetime-local" required defaultValue={toInput(event?.endsAt)} />
        </Field>
        <Field id="capacity" label="Places" hint="4 to 40">
          <Input id="capacity" name="capacity" type="number" min={4} max={40} required defaultValue={event?.capacity ?? 10} />
        </Field>
        <Field id="price" label="Price ($)" hint="0 for free">
          <Input id="price" name="price" type="number" min={0} max={500} step="0.01" required defaultValue={event ? event.priceCents / 100 : 0} />
        </Field>
      </div>
      <div>
        <Button>{submitLabel}</Button>
      </div>
    </form>
  );
}
