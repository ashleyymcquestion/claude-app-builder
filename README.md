# spark: nights out, not swipes

A dating app for raves and club nights. You join a small, verified crew of singles going to an underground rave or a Hollywood club night, meet up before doors, and afterward privately "spark" anyone you clicked with. No swiping.

- [Concept](docs/CONCEPT.md): the idea, why now, and what makes it stand out
- [MVP plan](docs/MVP_PLAN.md): tech stack, first-version features, and safety

**Status:** first version working locally. Not deployed.

## What's in it

- **Members:** sign up (18+), profile, selfie verification (reviewed by a host for now), reliability score
- **Raves and club nights:** list by city, join a balanced crew (with a waitlist), cancel and auto-promote from the waitlist
- **Meet spots and secret locations:** the crew meet spot is only shown to the crew; for secret raves the address and meet spot drop 24 hours before doors
- **Sparks:** for 24 hours after a night out, checked-in crew members can privately spark each other. A chat opens only if it's mutual.
- **Chat:** for mutual matches, refreshes every few seconds, with block and report
- **Host dashboard (`/admin`):** create, publish and cancel nights (with meet spot and secret-location switch); check the crew in or mark no-shows; approve selfies; review reports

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
- `maya@spark.test`, `leo@spark.test` and others: members who were at last night's club night, so sparks are open. Maya is also in two upcoming rave crews: one whose secret location has dropped, one where it hasn't yet.

Demo data is set in Los Angeles. All venues, promoters and DJs in it are made up.

## Checks

- `npm test`: unit tests for the matching and RSVP rules
- `npm run lint`, `npm run build`

## Not built yet

- Map view (needs a map provider)
- Real selfie verification (needs a paid provider such as Persona or Veriff; plug it in at `src/lib/verification.ts`)
- Ticket sales (prices are shown only; members buy their own tickets)
- Photo uploads, email and push notifications
- Per-city time zones (times use the server's time zone)

## Tools for Claude in this repo

`.claude/skills/` holds eight skills that Claude Code loads automatically here, set up to work as a team (roles, order and tie-breaks are in `CLAUDE.md`): `frontend-design` and `webapp-testing` (Anthropic), `impeccable` (pbakaus/impeccable), `ui-ux-pro-max` (nextlevelbuilder/ui-ux-pro-max-skill), `design-taste-frontend` (Leonxlnx/taste-skill, with its own stand-in photos and credits), and `security-checklist` (ECC's security-review, renamed to avoid clashing with Claude Code's built-in command), `prisma-patterns` and `postgres-patterns` (affaan-m/ECC). Each keeps its own license file. `CLAUDE.md` holds the project's rules.

This repository is public. Never commit secrets: `.env` is git-ignored.
