# MVP Plan

## Tech stack

- **Next.js + TypeScript** for the web app and API routes
- **Postgres via Prisma** for the database
- **Tailwind CSS** for styling

A common setup that's easy to deploy later (e.g. Vercel + a managed Postgres).

## Features (first version)

- [ ] Sign-up and login
- [ ] Profiles (photos, bio, who you're looking for)
- [ ] Event list and map of nearby events
- [ ] RSVP (with capacity and balance limits)
- [ ] Private "sparks" for 24 hours after an event
- [ ] Chat that opens only on a mutual spark
- [ ] Block and report
- [ ] Admin dashboard to create and run events
- [ ] Reliability score (attendance / no-shows)

## Safety and privacy

- Passwords hashed securely (e.g. argon2/bcrypt)
- Rate limits on login and sign-up
- Sparks are never revealed unless mutual
- Block hides users from each other everywhere, including shared events
- Report flow goes to the admin dashboard
- Selfie/ID verification needs a paid third-party provider; stubbed for now behind an interface so a real provider can be plugged in later

## Repo hygiene

This repository is **public**. Never commit secrets: API keys, database URLs and auth secrets go in `.env` files, which are git-ignored. Consider switching the repo to private (GitHub → Settings → General → Danger Zone → Change visibility).
