import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  age,
  canBuyExtraTime,
  canCheckIn,
  canSeeAddress,
  canSeeMeetup,
  compatible,
  extendUnlimited,
  hasUnlimited,
  isResetUsable,
  resetLinkExpiresAt,
  isSparkWindowOpen,
  pairKey,
  sparksLeft,
  sparkWindow,
} from "./rules";

describe("spark window", () => {
  const endsAt = new Date("2026-06-01T20:00:00Z");
  const free = sparkWindow({ endsAt });
  it("is closed before the night ends", () => {
    assert.equal(isSparkWindowOpen(free, new Date("2026-06-01T19:59:00Z")), false);
  });
  it("is open for 24 hours after", () => {
    assert.equal(isSparkWindowOpen(free, new Date("2026-06-01T20:00:00Z")), true);
    assert.equal(isSparkWindowOpen(free, new Date("2026-06-02T19:59:00Z")), true);
  });
  it("closes after 24 hours", () => {
    assert.equal(isSparkWindowOpen(free, new Date("2026-06-02T20:01:00Z")), false);
  });
  it("lasts 72 hours for unlimited members", () => {
    const w = sparkWindow({ endsAt, unlimited: true });
    assert.equal(w.closes.toISOString(), "2026-06-04T20:00:00.000Z");
  });
  it("adds 24 hours per purchase while the window is open", () => {
    const w = sparkWindow({ endsAt, extraTimeBought: [new Date("2026-06-02T10:00:00Z"), new Date("2026-06-02T11:00:00Z")] });
    assert.equal(w.closes.toISOString(), "2026-06-04T20:00:00.000Z");
  });
  it("reopens for a full 24 hours when bought after it closed", () => {
    const w = sparkWindow({ endsAt, extraTimeBought: [new Date("2026-06-05T12:00:00Z")] });
    assert.equal(w.closes.toISOString(), "2026-06-06T12:00:00.000Z");
    assert.equal(isSparkWindowOpen(w, new Date("2026-06-05T13:00:00Z")), true);
  });
});

describe("check-in", () => {
  const startsAt = new Date("2026-06-06T22:00:00Z");
  const endsAt = new Date("2026-06-07T04:00:00Z");
  it("opens an hour before doors", () => {
    assert.equal(canCheckIn(startsAt, endsAt, new Date("2026-06-06T20:59:00Z")), false);
    assert.equal(canCheckIn(startsAt, endsAt, new Date("2026-06-06T21:00:00Z")), true);
  });
  it("closes when the night ends", () => {
    assert.equal(canCheckIn(startsAt, endsAt, new Date("2026-06-07T04:00:00Z")), true);
    assert.equal(canCheckIn(startsAt, endsAt, new Date("2026-06-07T04:01:00Z")), false);
  });
});

describe("sparks and plans", () => {
  const now = new Date("2026-06-01T12:00:00Z");
  it("gives free members 3 sparks per night", () => {
    assert.equal(sparksLeft(0, false), 3);
    assert.equal(sparksLeft(3, false), 0);
    assert.equal(sparksLeft(5, false), 0);
  });
  it("never runs out for unlimited members", () => assert.equal(sparksLeft(40, true), Infinity));
  it("knows when unlimited is active", () => {
    assert.equal(hasUnlimited(null, now), false);
    assert.equal(hasUnlimited(new Date("2026-06-01T11:00:00Z"), now), false);
    assert.equal(hasUnlimited(new Date("2026-06-02T00:00:00Z"), now), true);
  });
  it("stacks a new month on time already paid for", () => {
    assert.equal(extendUnlimited(null, 30, now).toISOString(), "2026-07-01T12:00:00.000Z");
    assert.equal(extendUnlimited(new Date("2026-06-11T12:00:00Z"), 30, now).toISOString(), "2026-07-11T12:00:00.000Z");
    assert.equal(extendUnlimited(new Date("2026-05-01T00:00:00Z"), 30, now).toISOString(), "2026-07-01T12:00:00.000Z");
  });
  it("sells extra time from doors until a week after", () => {
    const startsAt = new Date("2026-05-31T22:00:00Z");
    const endsAt = new Date("2026-06-01T04:00:00Z");
    assert.equal(canBuyExtraTime(startsAt, endsAt, new Date("2026-05-31T21:00:00Z")), false);
    assert.equal(canBuyExtraTime(startsAt, endsAt, new Date("2026-06-07T12:00:00Z")), true);
    assert.equal(canBuyExtraTime(startsAt, endsAt, new Date("2026-06-08T05:00:00Z")), false);
  });
});

describe("location drop", () => {
  const startsAt = new Date("2026-06-06T22:00:00Z");
  const before = new Date("2026-06-05T21:00:00Z"); // 25h before doors
  const after = new Date("2026-06-05T23:00:00Z"); // 23h before doors
  const rave = { secret: true, isHost: false, startsAt };
  const club = { secret: false, isHost: false, startsAt };
  it("keeps a secret address from people going until 24 hours before", () => {
    assert.equal(canSeeAddress({ ...rave, going: true, now: before }), false);
    assert.equal(canSeeAddress({ ...rave, going: true, now: after }), true);
    assert.equal(canSeeMeetup({ ...rave, going: true, now: before }), false);
    assert.equal(canSeeMeetup({ ...rave, going: true, now: after }), true);
  });
  it("never shows a secret address to people not going", () => {
    assert.equal(canSeeAddress({ ...rave, going: false, now: after }), false);
  });
  it("shows a club's address to everyone, but the meet spot only to people going", () => {
    assert.equal(canSeeAddress({ ...club, going: false, now: before }), true);
    assert.equal(canSeeMeetup({ ...club, going: false, now: after }), false);
    assert.equal(canSeeMeetup({ ...club, going: true, now: before }), true);
  });
  it("always shows everything to the host", () => {
    assert.equal(canSeeAddress({ ...rave, isHost: true, going: false, now: before }), true);
    assert.equal(canSeeMeetup({ ...rave, isHost: true, going: false, now: before }), true);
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

describe("password reset links", () => {
  const sent = new Date("2026-06-01T12:00:00Z");
  const link = { expiresAt: resetLinkExpiresAt(sent), usedAt: null };
  it("work for an hour", () => {
    assert.equal(isResetUsable(link, new Date("2026-06-01T12:59:00Z")), true);
    assert.equal(isResetUsable(link, new Date("2026-06-01T13:01:00Z")), false);
  });
  it("work only once", () => {
    assert.equal(isResetUsable({ ...link, usedAt: sent }, sent), false);
  });
  it("don't work if they don't exist", () => assert.equal(isResetUsable(null), false));
});
