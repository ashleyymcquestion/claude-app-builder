# Project notes for Claude

Activity-first dating app ("spark"). People meet at small in-person group
events, then privately spark each other for 24 hours afterward. A chat opens
only when both people spark. No swiping, no browsing feed of profiles.

## Stack
- Next.js 15 (App Router, server components, server actions), TypeScript
- Prisma + Postgres (`prisma/schema.prisma`)
- Tailwind 4 with shadcn/ui components in `src/components/ui`
  (copied from the official shadcn repo; add more the same way or with
  `npx shadcn add <name>` where ui.shadcn.com is reachable)

## Rules that must never break
- A spark is never revealed to the other person unless it is mutual.
- Blocking hides people from each other everywhere: events, sparks, chat.
- Only people marked as attended at an event can spark each other.
- Never commit secrets. `.env` is git-ignored; use `.env.example` for names only.
- This repo is public.

## Conventions
- Business rules live in `src/lib/rules.ts` as pure functions, with tests.
- Pages check access with `requireUser()` / `requireAdmin()` from `src/lib/auth.ts`.
- Writes go through server actions; validate input with zod.
- Errors go back to the form with `fail(path, message)` from `src/lib/forms.ts`.

## Design
Follow `.claude/skills/frontend-design`. Tokens are in `src/app/globals.css`:
an evening members' club. Bottle-green background, ivory text, brass
(`primary`) for actions, rose (`spark`) used only for spark moments. The
guest-list invitation card (`.invite`) is the signature element; keep everything
else quiet. Fonts: Fraunces (display serif), Instrument Sans (body).

## Commands
- `npm run dev`, `npm run build`, `npm run lint`, `npm test`
- `npm run db:migrate`, `npm run db:seed`, `npm run db:reset`
