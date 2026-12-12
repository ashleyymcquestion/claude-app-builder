/** A night's time, shown in the night's own time zone. */
export function formatWhen(d: Date, timeZone: string) {
  return d.toLocaleString("en-US", {
    timeZone,
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

/** A date with no time, for things like plan renewals and reports. */
export function formatDate(d: Date) {
  return d.toLocaleDateString("en-US", { timeZone: "UTC", month: "short", day: "numeric", year: "numeric" });
}

export function formatPrice(cents: number) {
  return cents === 0 ? "Free" : `$${(cents / 100).toFixed(cents % 100 ? 2 : 0)}`;
}
