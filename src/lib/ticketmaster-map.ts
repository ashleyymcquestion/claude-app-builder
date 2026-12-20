// Turning Ticketmaster Discovery API listings into spark nights. Pure code, no
// network or database, so it can be tested with sample responses.
//
// Everything from the API is untrusted input: it is checked with zod, text is
// trimmed to our limits, and only https ticket links are kept.
import { z } from "zod";
import { isValidTimeZone } from "./time";

/** A metro area to import: everything within `radiusMiles` of its centre. */
export type ImportCity = {
  city: string; // the name members filter by, e.g. "Los Angeles"
  timeZone: string;
  lat: number;
  lng: number;
  radiusMiles: number;
};

const text = (max: number) =>
  z
    .string()
    .transform((s) => s.replace(/\s+/g, " ").trim().slice(0, max))
    .optional()
    .catch(undefined);

const listing = z.object({
  id: z.string().min(1).max(100),
  name: z.string().min(1),
  url: z.string().optional().catch(undefined),
  info: text(3000),
  pleaseNote: text(1000),
  dates: z.object({
    start: z.object({ dateTime: z.string().optional(), localDate: z.string().optional() }),
    end: z.object({ dateTime: z.string().optional() }).optional().catch(undefined),
    timezone: z.string().optional().catch(undefined),
    status: z.object({ code: z.string() }).optional().catch(undefined),
  }),
  classifications: z
    .array(
      z.object({
        genre: z.object({ name: z.string() }).optional().catch(undefined),
        subGenre: z.object({ name: z.string() }).optional().catch(undefined),
      }),
    )
    .optional()
    .catch(undefined),
  priceRanges: z
    .array(z.object({ min: z.number().nonnegative().optional(), currency: z.string().optional() }))
    .optional()
    .catch(undefined),
  _embedded: z
    .object({
      venues: z
        .array(
          z.object({
            name: z.string().optional(),
            timezone: z.string().optional(),
            address: z.object({ line1: z.string().optional() }).optional().catch(undefined),
            city: z.object({ name: z.string().optional() }).optional().catch(undefined),
          }),
        )
        .optional(),
    })
    .optional()
    .catch(undefined),
});

export const searchPage = z.object({
  _embedded: z.object({ events: z.array(z.unknown()) }).optional(),
  page: z.object({ number: z.number(), totalPages: z.number() }).optional(),
});

/** Nights with no end time listed are assumed to run this long. */
export const DEFAULT_NIGHT_HOURS = 5;

/** Ticketmaster's word for a genre we'd rather show plainly. */
const GENRE_NAMES: Record<string, string> = { "Dance/Electronic": "Electronic" };
const skip = (s?: string) => !s || s === "Undefined" || s === "Other";

export type ImportedNight = {
  externalId: string;
  title: string;
  category: string;
  description: string;
  venue: string;
  address: string;
  city: string;
  timeZone: string;
  startsAt: Date;
  endsAt: Date;
  priceCents: number | null;
  currency: string;
  ticketUrl: string | null;
  status: "PUBLISHED" | "CANCELLED";
};

/** https links only, so nothing like javascript: can end up in an href. */
export function safeTicketUrl(url?: string) {
  if (!url) return null;
  try {
    const u = new URL(url);
    return u.protocol === "https:" ? u.toString() : null;
  } catch {
    return null;
  }
}

/** Map one listing to a night, or null if it can't be used. */
export function toNight(raw: unknown, area: ImportCity, now = new Date()): ImportedNight | null {
  const parsed = listing.safeParse(raw);
  if (!parsed.success) return null;
  const e = parsed.data;
  const status = e.dates.status?.code;
  if (status === "postponed" || status === "rescheduled") return null; // no reliable date yet

  // dateTime is UTC. Listings with only a date and no time are skipped: we
  // can't tell members when doors open.
  const startsAt = e.dates.start.dateTime ? new Date(e.dates.start.dateTime) : null;
  if (!startsAt || Number.isNaN(startsAt.getTime())) return null;
  const listedEnd = e.dates.end?.dateTime ? new Date(e.dates.end.dateTime) : null;
  const endsAt =
    listedEnd && listedEnd > startsAt && listedEnd.getTime() - startsAt.getTime() <= 36 * 3600_000
      ? listedEnd
      : new Date(startsAt.getTime() + DEFAULT_NIGHT_HOURS * 3600_000);
  if (endsAt <= now) return null;

  const venue = e._embedded?.venues?.[0];
  const zone = [e.dates.timezone, venue?.timezone].find((z) => z && isValidTimeZone(z)) ?? area.timeZone;
  const c = e.classifications?.[0];
  const genre = skip(c?.genre?.name) ? "Club night" : (GENRE_NAMES[c!.genre!.name] ?? c!.genre!.name);
  const sub = skip(c?.subGenre?.name) || c?.subGenre?.name === c?.genre?.name ? undefined : c!.subGenre!.name;

  const price = e.priceRanges?.find((p) => p.min !== undefined);
  const currency = price?.currency && /^[A-Z]{3}$/.test(price.currency) ? price.currency : "USD";
  const venueName = (venue?.name ?? "").trim().slice(0, 100) || "Venue on the ticket";
  const venueCity = venue?.city?.name?.trim();

  return {
    externalId: e.id,
    title: e.name.replace(/\s+/g, " ").trim().slice(0, 100),
    category: [genre, sub].filter(Boolean).join(" · ").slice(0, 40),
    description:
      [e.info, e.pleaseNote].filter(Boolean).join("\n\n").slice(0, 3000) ||
      `Listed on Ticketmaster. See the ticket page for the lineup and entry details.`,
    venue: venueCity && venueCity !== area.city ? `${venueName}, ${venueCity}`.slice(0, 100) : venueName,
    address: (venue?.address?.line1 ?? "").trim().slice(0, 200) || venueName,
    city: area.city,
    timeZone: zone,
    startsAt,
    endsAt,
    priceCents: price ? Math.round(price.min! * 100) : null,
    currency,
    ticketUrl: safeTicketUrl(e.url),
    status: status === "cancelled" ? "CANCELLED" : "PUBLISHED",
  };
}

const BASE32 = "0123456789bcdefghjkmnpqrstuvwxyz";

/** Geohash of a point, which the Discovery API takes as `geoPoint`. */
export function geohash(lat: number, lng: number, precision = 9) {
  const lat_ = [-90, 90];
  const lng_ = [-180, 180];
  let hash = "";
  let bits = 0;
  let ch = 0;
  let even = true;
  while (hash.length < precision) {
    const range = even ? lng_ : lat_;
    const value = even ? lng : lat;
    const mid = (range[0] + range[1]) / 2;
    if (value >= mid) {
      ch = (ch << 1) | 1;
      range[0] = mid;
    } else {
      ch <<= 1;
      range[1] = mid;
    }
    even = !even;
    if (++bits === 5) {
      hash += BASE32[ch];
      bits = 0;
      ch = 0;
    }
  }
  return hash;
}

/** Ticketmaster wants times without milliseconds: 2026-12-17T00:00:00Z. */
export const tmTime = (d: Date) => d.toISOString().replace(/\.\d{3}Z$/, "Z");
