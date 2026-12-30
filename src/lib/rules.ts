// Pure business rules, kept free of database access so they are easy to test.
import type { Gender } from "@prisma/client";

const HOUR = 3600_000;

/** How long after a night ends free members can send sparks. */
export const SPARK_WINDOW_HOURS = 24;

/** Unlimited members get a longer window after every night. */
export const UNLIMITED_WINDOW_HOURS = 72;

/** Free members can send this many sparks per night. */
export const FREE_SPARKS_PER_NIGHT = 3;

/** Each "more time" purchase adds this many hours. */
export const EXTRA_TIME_HOURS = 24;

/** More time can be bought up to this long after a night ends. */
export const EXTRA_TIME_BUY_DAYS = 7;

/** "I'm here" works from this long before doors until the night ends. */
export const CHECK_IN_OPENS_MINUTES = 60;

/** Underground raves keep the address secret until this long before doors. */
export const LOCATION_DROP_HOURS = 24;

export const PRICES = {
  EXTRA_TIME: { cents: 199, label: "24 more hours", unlimitedDays: 0 },
  UNLIMITED_MONTH: { cents: 999, label: "Unlimited, one month", unlimitedDays: 30 },
} as const;

export type ProductKind = keyof typeof PRICES;

/** A password reset link works once, for this long after it's sent. */
export const RESET_LINK_MINUTES = 60;

export function resetLinkExpiresAt(now = new Date()) {
  return new Date(now.getTime() + RESET_LINK_MINUTES * 60_000);
}

export function isResetUsable(r: { expiresAt: Date; usedAt: Date | null } | null, now = new Date()) {
  return !!r && !r.usedAt && r.expiresAt > now;
}

/** When the address and meet spot are revealed to people going. */
export function locationDropsAt(startsAt: Date) {
  return new Date(startsAt.getTime() - LOCATION_DROP_HOURS * HOUR);
}

type LocationViewer = {
  secret: boolean;
  going: boolean;
  isHost: boolean;
  startsAt: Date;
  now?: Date;
};

const dropped = (v: LocationViewer) => (v.now ?? new Date()) >= locationDropsAt(v.startsAt);

/**
 * Club nights have a public address. Secret-location raves only show the
 * address to people going, once it has dropped.
 */
export function canSeeAddress(v: LocationViewer) {
  if (v.isHost || !v.secret) return true;
  return v.going && dropped(v);
}

/** The singles' meet spot is only for people going (and drops with a secret address). */
export function canSeeMeetup(v: LocationViewer) {
  if (v.isHost) return true;
  return v.going && (!v.secret || dropped(v));
}

/** Members check themselves in from an hour before doors until the night ends. */
export function canCheckIn(startsAt: Date, endsAt: Date, now = new Date()) {
  return now.getTime() >= startsAt.getTime() - CHECK_IN_OPENS_MINUTES * 60_000 && now <= endsAt;
}

export function hasUnlimited(unlimitedUntil: Date | null | undefined, now = new Date()) {
  return !!unlimitedUntil && unlimitedUntil > now;
}

/**
 * One person's spark window for one night. It opens when the night ends.
 * Each bit of extra time bought adds 24 hours, counted from whenever is
 * later: the current close or the moment it was bought. So buying after the
 * window closed reopens it for a full 24 hours.
 */
export function sparkWindow(opts: { endsAt: Date; unlimited?: boolean; extraTimeBought?: Date[] }) {
  const base = opts.unlimited ? UNLIMITED_WINDOW_HOURS : SPARK_WINDOW_HOURS;
  let closes = opts.endsAt.getTime() + base * HOUR;
  const bought = [...(opts.extraTimeBought ?? [])].sort((a, b) => a.getTime() - b.getTime());
  for (const t of bought) closes = Math.max(closes, t.getTime()) + EXTRA_TIME_HOURS * HOUR;
  return { opens: opts.endsAt, closes: new Date(closes) };
}

export function isSparkWindowOpen(window: { opens: Date; closes: Date }, now = new Date()) {
  return now >= window.opens && now <= window.closes;
}

/** Extra time can be bought from doors until a week after the night ends. */
export function canBuyExtraTime(startsAt: Date, endsAt: Date, now = new Date()) {
  return now >= startsAt && now.getTime() <= endsAt.getTime() + EXTRA_TIME_BUY_DAYS * 24 * HOUR;
}

/** Sparks someone can still send at a night. Infinity for unlimited members. */
export function sparksLeft(sentThisNight: number, unlimited: boolean) {
  return unlimited ? Infinity : Math.max(0, FREE_SPARKS_PER_NIGHT - sentThisNight);
}

/** New end date when a month of unlimited is bought: stacks on time already paid for. */
export function extendUnlimited(unlimitedUntil: Date | null | undefined, days: number, now = new Date()) {
  const from = unlimitedUntil && unlimitedUntil > now ? unlimitedUntil : now;
  return new Date(from.getTime() + days * 24 * HOUR);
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
