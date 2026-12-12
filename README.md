# spark: activity-first dating

A dating app where you meet people by doing things together: small, verified, in-person group events, then private mutual "sparks" afterward. No swiping.

- [Concept](docs/CONCEPT.md): the idea, why now, and what makes it stand out
- [MVP plan](docs/MVP_PLAN.md): tech stack, first-version features, and safety

**Status:** first version working locally. Not deployed.

## What's in it

- **Members:** sign up (18+), profile, selfie verification (reviewed by a host for now), reliability score
- **Events:** list by city, guest-list RSVP with balanced groups and a waitlist, cancel and auto-promote from the waitlist
- **Sparks:** for 24 hours after an event, checked-in guests can privately spark each other. A chat opens only if it's mutual.
- **Chat:** for mutual matches, refreshes every few seconds, with block and report
- **Host dashboard (`/admin`):** create, publish and cancel events; check guests in or mark no-shows; approve selfies; review reports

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
- `maya@spark.test`, `leo@spark.test` and others: members who just attended a wine tasting, so sparks are open

## Checks

- `npm test`: unit tests for the matching and RSVP rules
- `npm run lint`, `npm run build`

## Not built yet

- Map view of events (needs a map provider)
- Real selfie verification (needs a paid provider such as Persona or Veriff; plug it in at `src/lib/verification.ts`)
- Payments for ticketed events (prices are shown only)
- Photo uploads, email and push notifications
- Per-city time zones (times use the server's time zone)

## Tools for Claude in this repo

`.claude/skills/` holds design and testing skills that Claude Code loads automatically here: `frontend-design` and `webapp-testing` (Anthropic), `impeccable` (pbakaus/impeccable) and `ui-ux-pro-max` (nextlevelbuilder/ui-ux-pro-max-skill). Each keeps its own license file. `CLAUDE.md` holds the project's rules.

This repository is public. Never commit secrets: `.env` is git-ignored.
