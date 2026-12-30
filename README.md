# spark: nights out, not swipes

A dating app for raves and club nights. See which verified singles are going to an underground rave or a club night in Southern California (Los Angeles, Long Beach, Orange County and San Diego for now), meet at the meet spot before doors, check in when you arrive, and afterward privately "spark" anyone you clicked with. No swiping.

- [Concept](docs/CONCEPT.md): the idea, why now, and what makes it stand out
- [MVP plan](docs/MVP_PLAN.md): tech stack, first-version features, and safety

**Status:** first version working locally. Not deployed.

## What's in it

- **Members:** sign up (18+), profile, selfie verification (reviewed by a host for now)
- **Raves and club nights in Southern California:** filter by city (starts in your own city), including nights on right now. Cities live in `src/lib/cities.ts`; each has a time zone, so opening a new city anywhere is one line, "I'm going" with no caps, and self check-in with "I'm here" from an hour before doors
- **Meet spots and secret locations:** the singles meet spot is only shown to people going; for secret raves the address and meet spot drop 24 hours before doors
- **Sparks:** after a night, people who checked in can privately spark each other. A chat opens only if it's mutual. Free: 3 sparks a night, 24 hours to send them.
- **Paid extras:** $1.99 for 24 more hours on one night (reopens a closed window); Unlimited at $9.99 a month for unlimited sparks and 72 hours after every night. Plan page at `/plan`.
- **Password reset:** "Forgot your password?" on the login page emails a one-time link that works for an hour. Only a hash of the link is stored; using it signs the member out everywhere else. In development emails go to `/dev/outbox`; in production set `RESEND_API_KEY`, `EMAIL_FROM` and `APP_URL` (see `.env.example`), or reset says it's unavailable
- **Delete account:** Profile → Delete my account. Asks for the password, cancels any Stripe subscription, then deletes the member and everything tied to them (sparks, matches and their messages, blocks, reports, purchases, rate-limit records)
- **Chat:** for mutual matches, refreshes every few seconds, with block and report
- **Host dashboard (`/admin`):** create, publish and cancel nights (with meet spot and secret-location switch); see who's going and checked in, undo a check-in; approve selfies; review reports

## Run it locally

You need Node 20+ and Postgres.

1. Install packages:
   ```bash
   npm install
   ```
2. Create a database and copy the example settings, then put your database URL in `.env`:
   ```bash
   cp .env.example .env
   ```
3. Create the tables and load demo data:
   ```bash
   npm run db:migrate
   ```
   ```bash
   npm run db:seed
   ```
4. Start the app and open http://localhost:3000:
   ```bash
   npm run dev
   ```

Demo accounts (local only) all use the password `sparkdemo123`:
- `host@spark.test`: the host, with the admin dashboard
- `maya@spark.test` (free plan): was at last night's club night, so sparks are open. She's going to a club night that's on right now (try "I'm here") and two secret raves: one whose location has dropped, one where it hasn't yet.
- `leo@spark.test` (Unlimited) and others: also at last night's club night.

Demo data centres on Los Angeles (Maya's nights), with a night each in Long Beach, Orange County and San Diego. Every night uses normal local hours relative to when you run the seed, so re-run `npm run db:seed` to refresh. All venues, promoters and DJs in it are made up.

## Checks

- `npm test`: unit tests for the spark, check-in, plan and location rules, and the Stripe webhook signature check
- `npm run lint`, `npm run build`

## Payments

Without Stripe keys, development uses a test checkout: no card, no charge, the
purchase applies straight away. A production build refuses it (unless
`ALLOW_TEST_PAYMENTS=1`, for demos only), so paid features are never free by
accident.

To take real payments, set these in `.env` (never commit them):
- `STRIPE_SECRET_KEY`: members are sent to Stripe Checkout
- `STRIPE_WEBHOOK_SECRET`: from a Stripe webhook pointed at `/api/stripe/webhook`,
  sending `checkout.session.completed`, `invoice.paid` and
  `customer.subscription.deleted`
- `APP_URL`: the site's public address, for Stripe's return links

Purchases are only applied by that webhook, after its signature is checked.
Subscribers manage or cancel on Stripe's own page from `/plan`.

## Not built yet

- Map view (needs a map provider)
- Real selfie verification (needs a paid provider such as Persona or Veriff; plug it in at `src/lib/verification.ts`)
- Ticket sales (prices are shown only; members buy their own tickets)
- Photo uploads, email and push notifications

## Tools for Claude in this repo

`.claude/skills/` holds eight skills that Claude Code loads automatically here, set up to work as a team (roles, order and tie-breaks are in `CLAUDE.md`): `frontend-design` and `webapp-testing` (Anthropic), `impeccable` (pbakaus/impeccable), `ui-ux-pro-max` (nextlevelbuilder/ui-ux-pro-max-skill), `design-taste-frontend` (Leonxlnx/taste-skill, with its own stand-in photos and credits), and `security-checklist` (ECC's security-review, renamed to avoid clashing with Claude Code's built-in command), `prisma-patterns` and `postgres-patterns` (affaan-m/ECC). Each keeps its own license file. `CLAUDE.md` holds the project's rules.

This repository is public. Never commit secrets: `.env` is git-ignored.
