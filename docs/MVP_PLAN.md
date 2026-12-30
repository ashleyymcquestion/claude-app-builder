# MVP Plan

## Tech stack

- **Next.js + TypeScript** for the web app and API routes
- **Postgres via Prisma** for the database
- **Tailwind CSS** for styling

A common setup that's easy to deploy later (e.g. Vercel + a managed Postgres).

## Features (first version)

- [x] Sign-up and login
- [x] Profiles (photos, bio, who you're looking for)
- [x] Event list of nearby events (map view later)
- [x] "I'm going" and self check-in ("I'm here") on the night
- [x] Private "sparks" after a night: 3 free per night, 24-hour window
- [x] Chat that opens only on a mutual spark
- [x] Block and report
- [x] Password reset by email (one-time link, 1 hour)
- [x] Delete account and all data (password check; cancels any subscription)
- [x] Admin dashboard to create and run events
- [x] Singles meet spot (people going only) and secret locations that drop 24h before doors
- [x] $1.99 for 24 more hours, $9.99/month Unlimited (test checkout; Stripe when keys are set)

## Safety and privacy

- Passwords hashed securely (e.g. argon2/bcrypt)
- Rate limits on login and sign-up
- Sparks are never revealed unless mutual
- Block hides users from each other everywhere, including shared events
- Report flow goes to the admin dashboard
- Selfie/ID verification needs a paid third-party provider; stubbed for now: members submit, a host approves in the dashboard. A real provider plugs in at `src/lib/verification.ts`

## Repo hygiene

This repository is **public**. Never commit secrets: API keys, database URLs and auth secrets go in `.env` files, which are git-ignored. Consider switching the repo to private (GitHub → Settings → General → Danger Zone → Change visibility).
