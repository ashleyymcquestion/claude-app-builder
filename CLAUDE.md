# Project notes for Claude

Nightlife dating app ("spark"). Singles say they're going to an underground
rave or club night, can meet at the night's meet spot before doors, check
themselves in ("I'm here"), then privately spark each other afterward. A chat
opens only when both people spark. No swiping, no browsing feed of profiles.
(Code still calls a night an `Event`.) Open in Southern California for now: cities
are listed in `src/lib/cities.ts` (add one there to open it). Each night has a
`city` and an IANA `timeZone`; show its times with `formatWhen(date, event.timeZone)` and
read host input with `parseLocalInput` (`src/lib/time.ts`), never the server's
zone.

Money: free members get 3 sparks a night and 24 hours to send them. $1.99 buys
24 more hours on one night. Unlimited is $9.99 a month: unlimited sparks and a
72-hour window. Prices and limits live in `src/lib/rules.ts` (`PRICES` and the
constants above it); payments in `src/lib/billing.ts`.

## Stack
- Next.js 15 (App Router, server components, server actions), TypeScript
- Prisma + Postgres (`prisma/schema.prisma`)
- Tailwind 4 with shadcn/ui components in `src/components/ui`
  (copied from the official shadcn repo; add more the same way or with
  `npx shadcn add <name>` where ui.shadcn.com is reachable)

## Rules that must never break
- A spark is never revealed to the other person unless it is mutual.
- Blocking hides people from each other everywhere: events, sparks, chat.
- Only people checked in at a night can spark each other, inside their own
  spark window (`sparkStatus` in `src/lib/events.ts`).
- Free members can't send more than 3 sparks a night; the limit is checked on
  the server in a serializable transaction, never only in the page.
- Purchases are applied only by the Stripe webhook after its signature checks
  out, or by the test checkout, which is refused in production unless
  `ALLOW_TEST_PAYMENTS=1`. Prices come from `PRICES`, never from the request.
- Secret-location addresses and all meet spots follow `canSeeAddress` /
  `canSeeMeetup` in `src/lib/rules.ts`. Never load them in a query for someone
  who can't see them (use `omit`), so they can't leak into the page payload.
- Deleting an account (`src/lib/account.ts`) removes everything tied to the
  member; new tables holding member data must cascade on user delete.
- Reset links and sessions are stored only as sha256 hashes. Links in emails
  use `appUrl()` (`src/lib/app-url.ts`), never the request's Host header.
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
