# Project notes for Claude

Nightlife dating app ("spark"). Small crews of singles go to underground raves
and club nights together, meet up before doors, then privately spark each other
for 24 hours afterward. A chat opens only when both people spark. No swiping,
no browsing feed of profiles. (Code still calls a night an `Event`.)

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
- Secret-location addresses and all meet spots follow `canSeeAddress` /
  `canSeeMeetup` in `src/lib/rules.ts`. Never load them in a query for someone
  who can't see them (use `omit`), so they can't leak into the page payload.
- Password hashes are omitted by default in `src/lib/db.ts`; only login loads one.
- Never commit secrets. `.env` is git-ignored; use `.env.example` for names only.
- This repo is public.

## Conventions
- Business rules live in `src/lib/rules.ts` as pure functions, with tests.
- Pages check access with `requireUser()` / `requireAdmin()` from `src/lib/auth.ts`.
- Writes go through server actions; validate input with zod.
- Errors go back to the form with `fail(path, message)` from `src/lib/forms.ts`.

## Skills team playbook
Eight skills live in `.claude/skills/`. They work as one team: each has a lane,
they run in a set order, and when two disagree the order below decides.

**Who wins a disagreement (highest first)**
1. The user's request in the conversation.
2. "Rules that must never break" above.
3. The locked design below (tokens, fonts, signature card). No skill restyles the
   app away from it unless the user asks for a redesign.
4. The lane owner for the question (table below).
5. Everything else is advice.

**Lanes**
| Skill | Owns | Use it for |
|---|---|---|
| `frontend-design` | Visual direction | New screens or a redesign: plan palette, type and layout against the brief before code |
| `design-taste-frontend` (taste-skill) | Marketing pages and copy voice | The public landing page and any promo/marketing page, plus plain-voice copy everywhere. Its photo and hero-motion rules apply to marketing pages only, not to the logged-in app |
| `ui-ux-pro-max` | UX and accessibility rules | Look up the specific rule (contrast, tap size, forms, navigation) with its search script; its rules are the accessibility floor |
| `impeccable` | Critique and polish | Review a finished screen (`critique`, `audit`, `polish`), then fix what it finds |
| `webapp-testing` | Proof in a real browser | Drive the app with Playwright and screenshot it before calling UI work done |
| `security-checklist` | Security | Any change to auth, sessions, user input, secrets, sparks, blocks, or who can see what |
| `prisma-patterns` | Database code | Schema changes, queries, transactions, migrations |
| `postgres-patterns` | Database design | Indexes, query speed, constraints |

**Order of work**
- UI work: `frontend-design` (plan) → build → `design-taste-frontend` (marketing
  pages and copy) → `ui-ux-pro-max` (check the rules) → `impeccable` (critique,
  then polish) → `webapp-testing` (prove it works, screenshot).
- Backend work: `prisma-patterns` / `postgres-patterns` (design) → build →
  `security-checklist` (review) → tests and `webapp-testing`.
- Anything touching privacy (sparks, blocks, locations, profiles) always ends
  with `security-checklist` and a browser check that nothing private reaches a
  page it shouldn't.

**Known overlaps, settled**
- Visual direction: `frontend-design` sets it; taste-skill and impeccable refine
  inside it, they don't replace it.
- Motion: taste-skill's hero entrance is for the landing page only. In the app,
  motion only answers a user's action, and reduced motion is respected.
- Photos: taste-skill's stand-in photos may be used on marketing pages only and
  must keep their credits. Never use stock photos of people as member profiles.
- taste-skill's finish gate (its Stop hook) only runs once its own build is
  armed; arm it for marketing pages, not for app screens.

## Design
Follow the playbook above. Tokens are in `src/app/globals.css`:
an evening members' club after dark. Black background, electric blue
(`primary`) for actions, violet (`spark`) for spark moments and accents. The
guest-list invitation card (`.invite`, blue outer rule, violet inner rule) is the
signature element; keep everything else quiet. Fonts: Big Shoulders (condensed display, gig-poster feel), Instrument Sans (body).

## Commands
- `npm run dev`, `npm run build`, `npm run lint`, `npm test`
- `npm run db:migrate`, `npm run db:seed`, `npm run db:reset`
