import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { geohash, safeTicketUrl, searchPage, tmTime, toNight } from "./ticketmaster-map";

const page = searchPage.parse(JSON.parse(readFileSync(new URL("./fixtures/ticketmaster-page.json", import.meta.url), "utf8")));
const events = page._embedded!.events;
const la = { city: "Los Angeles", timeZone: "America/Los_Angeles", lat: 34.05, lng: -118.24, radiusMiles: 30 };
const now = new Date("2026-12-17T12:00:00Z");

describe("ticketmaster import mapping", () => {
  it("maps a normal listing", () => {
    const n = toNight(events[0], la, now)!;
    assert.equal(n.externalId, "vvG1demo0001");
    assert.equal(n.title, "Sample DJ: All Night Long");
    assert.equal(n.category, "Electronic · House");
    assert.equal(n.venue, "Demo Hall, Hollywood");
    assert.equal(n.city, "Los Angeles");
    assert.equal(n.timeZone, "America/Los_Angeles");
    assert.equal(n.startsAt.toISOString(), "2026-12-20T06:00:00.000Z");
    assert.equal(n.endsAt.toISOString(), "2026-12-20T11:00:00.000Z"); // no end listed: 5 hours
    assert.equal(n.priceCents, 3550);
    assert.equal(n.currency, "USD");
    assert.equal(n.ticketUrl, "https://www.ticketmaster.com/sample-dj-all-night-long/event/0000DEMO");
    assert.equal(n.status, "PUBLISHED");
  });
  it("keeps cancellations, drops unsafe links and unknown genres", () => {
    const n = toNight(events[1], la, now)!;
    assert.equal(n.status, "CANCELLED");
    assert.equal(n.ticketUrl, null);
    assert.equal(n.category, "Club night");
    assert.equal(n.priceCents, null);
    assert.equal(n.timeZone, "Europe/London"); // venue's zone wins over the area's
    assert.equal(n.endsAt.toISOString(), "2026-12-21T05:00:00.000Z");
  });
  it("skips listings without a time, postponed ones, and broken ones", () => {
    assert.equal(toNight(events[2], la, now), null);
    assert.equal(toNight(events[3], la, now), null);
    assert.equal(toNight(events[4], la, now), null);
    assert.equal(toNight("not an object", la, now), null);
  });
  it("skips nights that are already over", () => {
    assert.equal(toNight(events[0], la, new Date("2026-12-21T00:00:00Z")), null);
  });
  it("only allows https ticket links", () => {
    assert.equal(safeTicketUrl("http://example.com"), null);
    assert.equal(safeTicketUrl("nonsense"), null);
  });
  it("computes geohashes and API times", () => {
    assert.equal(geohash(57.64911, 10.40744, 11), "u4pruydqqvj");
    assert.equal(tmTime(new Date("2026-12-17T10:20:30.123Z")), "2026-12-17T10:20:30Z");
  });
});
