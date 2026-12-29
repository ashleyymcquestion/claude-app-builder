// Metro areas the Ticketmaster import covers. Add a city here to start
// importing its nights; `city` is the name members see in the city filter.
import type { ImportCity } from "./ticketmaster-map";

// Only launch cities (src/lib/cities.ts) show up in the app, so keep this in
// step with that list. Areas overlap, so the importer gives each listing to
// the first area that finds it: smaller areas come first, keeping that stable.
export const IMPORT_CITIES: ImportCity[] = [
  { city: "Long Beach", timeZone: "America/Los_Angeles", lat: 33.7701, lng: -118.1937, radiusMiles: 8 },
  { city: "Orange County", timeZone: "America/Los_Angeles", lat: 33.7175, lng: -117.8311, radiusMiles: 20 },
  { city: "San Diego", timeZone: "America/Los_Angeles", lat: 32.7157, lng: -117.1611, radiusMiles: 25 },
  { city: "Los Angeles", timeZone: "America/Los_Angeles", lat: 34.0522, lng: -118.2437, radiusMiles: 30 },
];
