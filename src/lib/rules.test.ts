import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  age,
  canSeeAddress,
  canSeeMeetup,
  compatible,
  isLowReliability,
  isSparkWindowOpen,
  pairKey,
  reliabilityScore,
  rsvpDecision,
} from "./rules";

describe("spark window", () => {
  const end = new Date("2026-06-01T20:00:00Z");
  it("is closed before the event ends", () => {
    assert.equal(isSparkWindowOpen(end, new Date("2026-06-01T19:59:00Z")), false);
  });
  it("is open for 24 hours after", () => {
    assert.equal(isSparkWindowOpen(end, new Date("2026-06-01T20:00:00Z")), true);
    assert.equal(isSparkWindowOpen(end, new Date("2026-06-02T19:59:00Z")), true);
  });
  it("closes after 24 hours", () => {
    assert.equal(isSparkWindowOpen(end, new Date("2026-06-02T20:01:00Z")), false);
  });
});

describe("location drop", () => {
  const startsAt = new Date("2026-06-06T22:00:00Z");
  const before = new Date("2026-06-05T21:00:00Z"); // 25h before doors
  const after = new Date("2026-06-05T23:00:00Z"); // 23h before doors
  const rave = { secret: true, isHost: false, startsAt };
  const club = { secret: false, isHost: false, startsAt };
  it("keeps a secret address from the crew until 24 hours before", () => {
    assert.equal(canSeeAddress({ ...rave, inCrew: true, now: before }), false);
    assert.equal(canSeeAddress({ ...rave, inCrew: true, now: after }), true);
    assert.equal(canSeeMeetup({ ...rave, inCrew: true, now: before }), false);
    assert.equal(canSeeMeetup({ ...rave, inCrew: true, now: after }), true);
  });
  it("never shows a secret address outside the crew", () => {
    assert.equal(canSeeAddress({ ...rave, inCrew: false, now: after }), false);
  });
  it("shows a club's address to everyone, but the meet spot only to the crew", () => {
    assert.equal(canSeeAddress({ ...club, inCrew: false, now: before }), true);
    assert.equal(canSeeMeetup({ ...club, inCrew: false, now: after }), false);
    assert.equal(canSeeMeetup({ ...club, inCrew: true, now: before }), true);
  });
  it("always shows everything to the host", () => {
    assert.equal(canSeeAddress({ ...rave, isHost: true, inCrew: false, now: before }), true);
    assert.equal(canSeeMeetup({ ...rave, isHost: true, inCrew: false, now: before }), true);
  });
});

describe("reliability", () => {
  it("starts new members at 100%", () => assert.equal(reliabilityScore(0, 0), 1));
  it("is the share of events attended", () => assert.equal(reliabilityScore(3, 1), 0.75));
  it("flags repeat no-shows only", () => {
    assert.equal(isLowReliability(0, 1), false);
    assert.equal(isLowReliability(1, 2), true);
    assert.equal(isLowReliability(4, 2), false);
  });
});

describe("rsvpDecision", () => {
  const base = { capacity: 10, attended: 0, noShows: 0 };
  it("gives a place when there's room", () => {
    assert.equal(rsvpDecision({ ...base, goingGenders: [], gender: "WOMAN" }), "GOING");
  });
  it("waitlists when full", () => {
    const goingGenders = Array(5).fill("WOMAN").concat(Array(5).fill("MAN"));
    assert.equal(rsvpDecision({ ...base, goingGenders, gender: "NONBINARY" }), "WAITLIST");
  });
  it("keeps any one gender to 60% of places", () => {
    const six = Array(6).fill("MAN");
    assert.equal(rsvpDecision({ ...base, goingGenders: six, gender: "MAN" }), "WAITLIST");
    assert.equal(rsvpDecision({ ...base, goingGenders: six, gender: "WOMAN" }), "GOING");
  });
  it("waitlists repeat no-shows", () => {
    assert.equal(rsvpDecision({ ...base, goingGenders: [], gender: "MAN", attended: 0, noShows: 2 }), "WAITLIST");
  });
});

describe("compatible", () => {
  it("needs interest both ways", () => {
    const w = { gender: "WOMAN" as const, seeking: ["MAN" as const] };
    const m = { gender: "MAN" as const, seeking: ["WOMAN" as const] };
    const m2 = { gender: "MAN" as const, seeking: ["MAN" as const] };
    assert.equal(compatible(w, m), true);
    assert.equal(compatible(w, m2), false);
  });
});

describe("helpers", () => {
  it("orders pairs consistently", () => {
    assert.deepEqual(pairKey("b", "a"), ["a", "b"]);
    assert.deepEqual(pairKey("a", "b"), ["a", "b"]);
  });
  it("computes age with birthdays", () => {
    const now = new Date(2026, 5, 15);
    assert.equal(age(new Date(2000, 5, 15), now), 26);
    assert.equal(age(new Date(2000, 5, 16), now), 25);
  });
});
