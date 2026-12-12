import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { atLocal, isValidTimeZone, parseLocalInput, toLocalInput, wallClock } from "./time";

describe("time zones", () => {
  it("reads 10 pm in Los Angeles as 6 am UTC next day in winter", () => {
    assert.equal(parseLocalInput("2026-12-12T22:00", "America/Los_Angeles")!.toISOString(), "2026-12-13T06:00:00.000Z");
  });
  it("reads 11 pm in Berlin in summer time", () => {
    assert.equal(parseLocalInput("2026-07-04T23:00", "Europe/Berlin")!.toISOString(), "2026-07-04T21:00:00.000Z");
  });
  it("round-trips through the host's form", () => {
    for (const zone of ["Asia/Tokyo", "America/New_York", "Australia/Sydney", "Europe/London"]) {
      const d = parseLocalInput("2026-03-20T01:30", zone)!;
      assert.equal(toLocalInput(d, zone), "2026-03-20T01:30", zone);
    }
  });
  it("rejects nonsense", () => {
    assert.equal(parseLocalInput("tonight", "Europe/London"), null);
    assert.equal(isValidTimeZone("Mars/Olympus_Mons"), false);
    assert.equal(isValidTimeZone("Asia/Seoul"), true);
  });
  it("finds a clock time a few days from now in a city", () => {
    const now = new Date("2026-12-12T10:41:00Z"); // 2:41 am in Los Angeles
    const d = atLocal("America/Los_Angeles", 1, 22, 0, now);
    const w = wallClock(d, "America/Los_Angeles");
    assert.deepEqual([w.month, w.day, w.hour, w.minute], [12, 13, 22, 0]);
  });
});
