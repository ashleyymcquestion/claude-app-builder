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
          <Input id="title" name="title" required maxLength={100} defaultValue={event?.title} placeholder="Halcyon Assembly, all-night set" />
        </Field>
        <Field id="category" label="Genre">
          <Input id="category" name="category" required maxLength={40} defaultValue={event?.category} placeholder="Techno" />
        </Field>
      </div>
      <Field id="description" label="Description" hint="Who's playing, what the night is like, and anything the crew should know (dress code, last entry, re-entry).">
        <Textarea id="description" name="description" required maxLength={3000} rows={5} defaultValue={event?.description} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field id="venue" label="Venue" hint="Shown to everyone. For a secret rave, give just the area.">
          <Input id="venue" name="venue" required maxLength={100} defaultValue={event?.venue} placeholder="Warehouse, Arts District" />
        </Field>
        <Field id="address" label="Address">
          <Input id="address" name="address" required maxLength={200} defaultValue={event?.address} />
        </Field>
        <Field id="city" label="City">
          <Input id="city" name="city" required maxLength={60} defaultValue={event?.city} />
        </Field>
      </div>
      <Field id="meetup" label="Crew meet spot" hint="Where and when the crew meets before doors, so nobody walks in alone. Only the crew sees it.">
        <Input id="meetup" name="meetup" maxLength={200} defaultValue={event?.meetup} placeholder="Bar Lumen, two doors down, 9:30 pm" />
      </Field>
      <label className="flex items-start gap-3 text-sm">
        <input
          type="checkbox"
          name="secretLocation"
          defaultChecked={event?.secretLocation ?? false}
          className="mt-0.5 accent-primary"
        />
        <span>
          <span className="font-medium">Secret location</span>
          <span className="block text-muted-foreground">
            The address and meet spot drop to the crew 24 hours before doors. Use for underground raves.
          </span>
        </span>
      </label>
      <div className="grid gap-4 sm:grid-cols-4">
        <Field id="startsAt" label="Doors">
          <Input id="startsAt" name="startsAt" type="datetime-local" required defaultValue={toInput(event?.startsAt)} />
        </Field>
        <Field id="endsAt" label="Ends" hint="Sparks open at this time.">
          <Input id="endsAt" name="endsAt" type="datetime-local" required defaultValue={toInput(event?.endsAt)} />
        </Field>
        <Field id="capacity" label="Crew size" hint="4 to 40">
          <Input id="capacity" name="capacity" type="number" min={4} max={40} required defaultValue={event?.capacity ?? 10} />
        </Field>
        <Field id="price" label="Ticket ($)" hint="0 for free entry">
          <Input id="price" name="price" type="number" min={0} max={500} step="0.01" required defaultValue={event ? event.priceCents / 100 : 0} />
        </Field>
      </div>
      <div>
        <Button>{submitLabel}</Button>
      </div>
    </form>
  );
}
