// Time zone helpers. Every night is stored in UTC with the IANA time zone of
// its city, and its times are always shown in that zone: doors at 11 pm in
// Berlin read "11:00 PM" wherever the server or the member is.

/** Common nightlife cities' zones, for the host's picker. Any valid IANA zone works. */
export const TIME_ZONES: { zone: string; label: string }[] = [
  { zone: "America/Los_Angeles", label: "Los Angeles, San Francisco, Las Vegas" },
  { zone: "America/Denver", label: "Denver" },
  { zone: "America/Chicago", label: "Chicago, Austin, Mexico City" },
  { zone: "America/New_York", label: "New York, Miami, Toronto, Detroit" },
  { zone: "America/Sao_Paulo", label: "São Paulo, Buenos Aires" },
  { zone: "Europe/London", label: "London, Dublin, Lisbon" },
  { zone: "Europe/Berlin", label: "Berlin, Paris, Amsterdam, Ibiza, Barcelona" },
  { zone: "Europe/Athens", label: "Athens, Kyiv" },
  { zone: "Europe/Istanbul", label: "Istanbul" },
  { zone: "Africa/Johannesburg", label: "Johannesburg, Cape Town" },
  { zone: "Asia/Dubai", label: "Dubai" },
  { zone: "Asia/Kolkata", label: "Mumbai, Delhi, Bengaluru" },
  { zone: "Asia/Bangkok", label: "Bangkok, Ho Chi Minh City" },
  { zone: "Asia/Singapore", label: "Singapore, Hong Kong, Manila" },
  { zone: "Asia/Seoul", label: "Seoul" },
  { zone: "Asia/Tokyo", label: "Tokyo, Osaka" },
  { zone: "Australia/Sydney", label: "Sydney, Melbourne" },
  { zone: "Pacific/Auckland", label: "Auckland" },
];

export function isValidTimeZone(zone: string) {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: zone });
    return true;
  } catch {
    return false;
  }
}

export type WallClock = { year: number; month: number; day: number; hour: number; minute: number };

/** The wall-clock reading of `date` in `zone`. */
export function wallClock(date: Date, zone: string): WallClock & { weekday: number } {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: zone,
    hourCycle: "h23",
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "numeric",
    weekday: "short",
  }).formatToParts(date);
  const get = (t: string) => parts.find((p) => p.type === t)!.value;
  const weekday = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(get("weekday"));
  return {
    year: Number(get("year")),
    month: Number(get("month")),
    day: Number(get("day")),
    hour: Number(get("hour")),
    minute: Number(get("minute")),
    weekday,
  };
}

/** The moment when the clock in `zone` reads `w`. Handles daylight saving. */
export function fromWallClock(w: WallClock, zone: string): Date {
  const target = Date.UTC(w.year, w.month - 1, w.day, w.hour, w.minute);
  let guess = target;
  // Two passes settle the offset, including on daylight-saving days.
  for (let i = 0; i < 2; i++) {
    const seen = wallClock(new Date(guess), zone);
    const seenMs = Date.UTC(seen.year, seen.month - 1, seen.day, seen.hour, seen.minute);
    guess += target - seenMs;
  }
  return new Date(guess);
}

const pad = (n: number) => String(n).padStart(2, "0");

/** Value for an <input type="datetime-local">, in the night's zone. */
export function toLocalInput(date: Date, zone: string) {
  const w = wallClock(date, zone);
  return `${w.year}-${pad(w.month)}-${pad(w.day)}T${pad(w.hour)}:${pad(w.minute)}`;
}

/** Read an <input type="datetime-local"> value as a time in `zone`. */
export function parseLocalInput(value: string, zone: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(value);
  if (!m) return null;
  const [year, month, day, hour, minute] = m.slice(1).map(Number);
  if (month < 1 || month > 12 || day < 1 || day > 31 || hour > 23 || minute > 59) return null;
  return fromWallClock({ year, month, day, hour, minute }, zone);
}

/**
 * The given clock time in `zone`, `days` days after today there. Days can be
 * negative. Used by the demo data so nights fall on real club hours.
 */
export function atLocal(zone: string, days: number, hour: number, minute = 0, now = new Date()) {
  const today = wallClock(now, zone);
  const d = new Date(Date.UTC(today.year, today.month - 1, today.day + days));
  return fromWallClock(
    { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate(), hour, minute },
    zone,
  );
}
