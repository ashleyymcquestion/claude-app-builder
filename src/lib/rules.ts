// Pure business rules, kept free of database access so they are easy to test.
import type { Gender } from "@prisma/client";

/** How long after an event ends people can send sparks. */
export const SPARK_WINDOW_HOURS = 24;

/** No single gender may take more than this share of an event's spots. */
export const MAX_GENDER_SHARE = 0.6;

/** Underground raves keep the address secret until this long before doors. */
export const LOCATION_DROP_HOURS = 24;

/** When the address and meet spot are revealed to the crew. */
export function locationDropsAt(startsAt: Date) {
  return new Date(startsAt.getTime() - LOCATION_DROP_HOURS * 3600_000);
}

type LocationViewer = {
  secret: boolean;
  inCrew: boolean;
  isHost: boolean;
  startsAt: Date;
  now?: Date;
};

const dropped = (v: LocationViewer) => (v.now ?? new Date()) >= locationDropsAt(v.startsAt);

/**
 * Club nights have a public address. Secret-location raves only show the
 * address to the crew, once it has dropped.
 */
export function canSeeAddress(v: LocationViewer) {
  if (v.isHost || !v.secret) return true;
  return v.inCrew && dropped(v);
}

/** The crew's meet spot is only ever for the crew (and drops with a secret address). */
export function canSeeMeetup(v: LocationViewer) {
  if (v.isHost) return true;
  return v.inCrew && (!v.secret || dropped(v));
}

export function sparkWindow(endsAt: Date) {
  return {
    opens: endsAt,
    closes: new Date(endsAt.getTime() + SPARK_WINDOW_HOURS * 3600_000),
  };
}

export function isSparkWindowOpen(endsAt: Date, now = new Date()) {
  const { opens, closes } = sparkWindow(endsAt);
  return now >= opens && now <= closes;
}

/** Share of RSVPs a person actually showed up to. New users start at 1. */
export function reliabilityScore(attended: number, noShows: number) {
  const total = attended + noShows;
  return total === 0 ? 1 : attended / total;
}

/** Users who flake repeatedly go to the waitlist instead of getting a spot. */
export function isLowReliability(attended: number, noShows: number) {
  return noShows >= 2 && reliabilityScore(attended, noShows) < 0.5;
}

/**
 * Decide whether a new RSVP gets a spot or goes on the waitlist.
 * `goingGenders` lists the genders of people already holding a spot.
 */
export function rsvpDecision(opts: {
  capacity: number;
  goingGenders: Gender[];
  gender: Gender;
  attended: number;
  noShows: number;
}): "GOING" | "WAITLIST" {
  const { capacity, goingGenders, gender } = opts;
  if (goingGenders.length >= capacity) return "WAITLIST";
  if (isLowReliability(opts.attended, opts.noShows)) return "WAITLIST";
  const sameGender = goingGenders.filter((g) => g === gender).length;
  const cap = Math.ceil(capacity * MAX_GENDER_SHARE);
  if (sameGender + 1 > cap) return "WAITLIST";
  return "GOING";
}

/** Two people are compatible when each is looking for the other's gender. */
export function compatible(
  a: { gender: Gender; seeking: Gender[] },
  b: { gender: Gender; seeking: Gender[] },
) {
  return a.seeking.includes(b.gender) && b.seeking.includes(a.gender);
}

export function age(birthdate: Date, now = new Date()) {
  let years = now.getFullYear() - birthdate.getFullYear();
  const m = now.getMonth() - birthdate.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < birthdate.getDate())) years--;
  return years;
}

/** Order a pair of user ids so each match has exactly one row. */
export function pairKey(a: string, b: string): [string, string] {
  return a < b ? [a, b] : [b, a];
}

export const GENDER_LABEL: Record<Gender, string> = {
  WOMAN: "Woman",
  MAN: "Man",
  NONBINARY: "Non-binary",
};
