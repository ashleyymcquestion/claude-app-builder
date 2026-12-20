import type { Event } from "@prisma/client";
import { Field } from "@/components/Field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { TIME_ZONES, toLocalInput } from "@/lib/time";

export function EventForm({
  action,
  event,
  submitLabel,
}: {
  action: (formData: FormData) => Promise<void>;
  event?: Event;
  submitLabel: string;
}) {
  const zone = event?.timeZone ?? "America/Los_Angeles";
  // Keep a night's zone selectable even if it isn't one of the common ones.
  const zones = TIME_ZONES.some((z) => z.zone === zone) ? TIME_ZONES : [{ zone, label: zone }, ...TIME_ZONES];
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
      <Field id="description" label="Description" hint="Who's playing, what the night is like, and anything people going should know (dress code, last entry, re-entry).">
        <Textarea id="description" name="description" required maxLength={3000} rows={5} defaultValue={event?.description} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field id="venue" label="Venue" hint="Shown to everyone. For a secret rave, give just the area.">
          <Input id="venue" name="venue" required maxLength={100} defaultValue={event?.venue} placeholder="Warehouse, Arts District" />
        </Field>
        <Field id="address" label="Address">
          <Input id="address" name="address" required maxLength={200} defaultValue={event?.address} />
        </Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="city" label="City">
          <Input id="city" name="city" required maxLength={60} defaultValue={event?.city} placeholder="Berlin" />
        </Field>
        <Field id="timeZone" label="Time zone" hint="Doors and end times below are local time here.">
          <NativeSelect id="timeZone" name="timeZone" required defaultValue={zone} className="w-full">
            {zones.map((z) => (
              <option key={z.zone} value={z.zone}>{z.label} ({z.zone})</option>
            ))}
          </NativeSelect>
        </Field>
      </div>
      <Field id="meetup" label="Singles meet spot" hint="Where and when singles going meet before doors, so nobody walks in alone. Only people going see it.">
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
            The address and meet spot drop to people going 24 hours before doors. Use for underground raves.
          </span>
        </span>
      </label>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field id="startsAt" label="Doors">
          <Input id="startsAt" name="startsAt" type="datetime-local" required defaultValue={event && toLocalInput(event.startsAt, zone)} />
        </Field>
        <Field id="endsAt" label="Ends" hint="Sparks open at this time.">
          <Input id="endsAt" name="endsAt" type="datetime-local" required defaultValue={event && toLocalInput(event.endsAt, zone)} />
        </Field>
        <Field id="price" label="Ticket ($)" hint="0 for free entry">
          <Input id="price" name="price" type="number" min={0} max={500} step="0.01" required defaultValue={event ? (event.priceCents ?? 0) / 100 : 0} />
        </Field>
      </div>
      <div>
        <Button>{submitLabel}</Button>
      </div>
    </form>
  );
}
