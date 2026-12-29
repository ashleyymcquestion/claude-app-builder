// Import real nights from the Ticketmaster Discovery API.
// Needs TICKETMASTER_API_KEY. Run with `npm run import:events`, or from the
// host dashboard. The key goes in the request URL (that's how the API takes
// it), so request URLs are never logged.
import { prisma } from "./db";
import { IMPORT_CITIES } from "./import-cities";
import { geohash, searchPage, tmTime, toNight, type ImportCity } from "./ticketmaster-map";

const BASE = process.env.TICKETMASTER_BASE_URL || "https://app.ticketmaster.com";

/** What counts as a club night: Ticketmaster's electronic music genre. */
export const IMPORT_GENRES = ["Dance/Electronic"];
/** How far ahead to import. */
export const IMPORT_DAYS = 30;
/** Pages of 100 per city. The API stops at 1,000 results per search anyway. */
const MAX_PAGES = 5;

export type ImportResult = { city: string; added: number; updated: number; skipped: number; error?: string };

const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function fetchPage(area: ImportCity, page: number, now: Date, key: string) {
  const q = new URLSearchParams({
    apikey: key,
    geoPoint: geohash(area.lat, area.lng, 7),
    radius: String(area.radiusMiles),
    unit: "miles",
    classificationName: IMPORT_GENRES.join(","),
    startDateTime: tmTime(now),
    endDateTime: tmTime(new Date(now.getTime() + IMPORT_DAYS * 86400_000)),
    sort: "date,asc",
    size: "100",
    page: String(page),
  });
  const res = await fetch(`${BASE}/discovery/v2/events.json?${q}`, { headers: { Accept: "application/json" } });
  // Don't echo the URL or body: the URL holds the key.
  if (res.status === 401 || res.status === 403) throw new Error("Ticketmaster refused the API key.");
  if (res.status === 429) throw new Error("Ticketmaster rate limit reached. Try again later.");
  if (!res.ok) throw new Error(`Ticketmaster returned ${res.status}.`);
  return searchPage.parse(await res.json());
}

async function importCity(area: ImportCity, key: string, now: Date, seen: Set<string>): Promise<ImportResult> {
  const result: ImportResult = { city: area.city, added: 0, updated: 0, skipped: 0 };
  for (let page = 0; page < MAX_PAGES; page++) {
    const data = await fetchPage(area, page, now, key);
    for (const raw of data._embedded?.events ?? []) {
      const night = toNight(raw, area, now);
      if (night && seen.has(night.externalId)) continue; // an earlier area already has it
      if (night) seen.add(night.externalId);
      if (!night) {
        result.skipped++;
        continue;
      }
      const { externalId, status, ...fields } = night;
      const where = { source_externalId: { source: "ticketmaster", externalId } };
      const existing = await prisma.event.findUnique({ where, select: { id: true } });
      // Re-imports refresh the listing but never touch what a host added
      // (meet spot, secret location) or their own edits to status.
      await prisma.event.upsert({
        where,
        create: { ...fields, status, source: "ticketmaster", externalId, importedAt: now },
        // A cancellation always comes through; otherwise a host's unpublish sticks.
        update: { ...fields, ...(status === "CANCELLED" ? { status } : {}), importedAt: now },
      });
      if (existing) result.updated++;
      else result.added++;
    }
    if (!data.page || data.page.number + 1 >= data.page.totalPages) break;
    await pause(250); // stay well under 5 requests a second
  }
  return result;
}

export function importConfigured() {
  return !!process.env.TICKETMASTER_API_KEY;
}

/** Import every configured city. One city failing doesn't stop the rest. */
export async function importTicketmaster(cities = IMPORT_CITIES, now = new Date()) {
  const key = process.env.TICKETMASTER_API_KEY;
  if (!key) throw new Error("Set TICKETMASTER_API_KEY to import nights.");
  const results: ImportResult[] = [];
  const seen = new Set<string>();
  for (const area of cities) {
    try {
      results.push(await importCity(area, key, now, seen));
    } catch (e) {
      results.push({ city: area.city, added: 0, updated: 0, skipped: 0, error: (e as Error).message });
      if ((e as Error).message.includes("API key")) break; // every city would fail the same way
    }
    await pause(250);
  }
  return results;
}
