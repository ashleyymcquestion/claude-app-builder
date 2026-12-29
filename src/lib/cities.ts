// Cities spark is open in. Members pick one at sign-up, hosts list nights in
// one, and each night takes its time zone from here. To open a new city,
// add it to this list (any IANA time zone works; see TIME_ZONES in time.ts).
// For now: Southern California, from Los Angeles down to San Diego.
export const LAUNCH_CITIES = [
  { city: "Los Angeles", timeZone: "America/Los_Angeles" },
  { city: "Long Beach", timeZone: "America/Los_Angeles" },
  { city: "Orange County", timeZone: "America/Los_Angeles" },
  { city: "San Diego", timeZone: "America/Los_Angeles" },
] as const;

export const CITY_NAMES = LAUNCH_CITIES.map((c) => c.city) as [string, ...string[]];
export const DEFAULT_CITY = LAUNCH_CITIES[0];

export function launchCity(name: string) {
  return LAUNCH_CITIES.find((c) => c.city.toLowerCase() === name.trim().toLowerCase());
}
