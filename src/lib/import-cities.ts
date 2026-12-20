// Metro areas the Ticketmaster import covers. Add a city here to start
// importing its nights; `city` is the name members see in the city filter.
import type { ImportCity } from "./ticketmaster-map";

export const IMPORT_CITIES: ImportCity[] = [
  { city: "Los Angeles", timeZone: "America/Los_Angeles", lat: 34.0522, lng: -118.2437, radiusMiles: 30 },
  { city: "New York", timeZone: "America/New_York", lat: 40.7128, lng: -74.006, radiusMiles: 20 },
  { city: "Miami", timeZone: "America/New_York", lat: 25.7617, lng: -80.1918, radiusMiles: 20 },
  { city: "Chicago", timeZone: "America/Chicago", lat: 41.8781, lng: -87.6298, radiusMiles: 20 },
  { city: "Las Vegas", timeZone: "America/Los_Angeles", lat: 36.1699, lng: -115.1398, radiusMiles: 20 },
  { city: "Mexico City", timeZone: "America/Mexico_City", lat: 19.4326, lng: -99.1332, radiusMiles: 25 },
  { city: "London", timeZone: "Europe/London", lat: 51.5072, lng: -0.1276, radiusMiles: 20 },
  { city: "Berlin", timeZone: "Europe/Berlin", lat: 52.52, lng: 13.405, radiusMiles: 20 },
  { city: "Amsterdam", timeZone: "Europe/Amsterdam", lat: 52.3676, lng: 4.9041, radiusMiles: 15 },
  { city: "Tokyo", timeZone: "Asia/Tokyo", lat: 35.6762, lng: 139.6503, radiusMiles: 20 },
];
