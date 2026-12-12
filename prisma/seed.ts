// Demo data for local development. Run with `npm run db:seed`.
// Every demo account uses the password below. Never run this against production.
// All venues, promoters and DJs here are made up.
import { PrismaClient, type Gender } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();
const DEMO_PASSWORD = "sparkdemo123";
const CITY = "Los Angeles";

const hours = (h: number) => new Date(Date.now() + h * 3600_000);

const people: { name: string; gender: Gender; seeking: Gender[]; bio: string }[] = [
  { name: "Maya", gender: "WOMAN", seeking: ["MAN"], bio: "Techno at the front left, near the speaker. Always the last to leave." },
  { name: "Priya", gender: "WOMAN", seeking: ["MAN", "NONBINARY"], bio: "Architect by day. Jungle and breaks by night." },
  { name: "Elena", gender: "WOMAN", seeking: ["MAN"], bio: "House music and a good sunrise. Will share my earplugs." },
  { name: "Sam", gender: "NONBINARY", seeking: ["WOMAN", "NONBINARY"], bio: "Vinyl digger, B2B enthusiast, terrible at small talk until 2am." },
  { name: "Jordan", gender: "WOMAN", seeking: ["WOMAN"], bio: "Drum and bass forever. Ask me about my first rave." },
  { name: "Leo", gender: "MAN", seeking: ["WOMAN"], bio: "Chef on weekdays, warehouse parties on weekends." },
  { name: "Marcus", gender: "MAN", seeking: ["WOMAN"], bio: "Producer. Currently obsessed with 90s acid." },
  { name: "Daniel", gender: "MAN", seeking: ["WOMAN", "NONBINARY"], bio: "Disco edits and long brunches after." },
  { name: "Theo", gender: "MAN", seeking: ["WOMAN"], bio: "New to LA. Show me where the good sound systems are." },
  { name: "Alex", gender: "WOMAN", seeking: ["WOMAN"], bio: "Lighting designer. I notice the lasers more than the DJ." },
];

async function main() {
  await prisma.$transaction([
    prisma.purchase.deleteMany(),
    prisma.message.deleteMany(),
    prisma.match.deleteMany(),
    prisma.spark.deleteMany(),
    prisma.rsvp.deleteMany(),
    prisma.report.deleteMany(),
    prisma.block.deleteMany(),
    prisma.event.deleteMany(),
    prisma.session.deleteMany(),
    prisma.authAttempt.deleteMany(),
    prisma.user.deleteMany(),
  ]);

  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 12);
  const admin = await prisma.user.create({
    data: {
      email: "host@spark.test",
      passwordHash,
      name: "Host",
      birthdate: new Date("1990-05-01"),
      gender: "WOMAN",
      seeking: ["MAN"],
      city: CITY,
      role: "ADMIN",
      verification: "VERIFIED",
    },
  });

  const users = [];
  for (const [i, p] of people.entries()) {
    users.push(
      await prisma.user.create({
        data: {
          ...p,
          email: `${p.name.toLowerCase()}@spark.test`,
          passwordHash,
          birthdate: new Date(1990 + (i % 9), i % 12, 10 + i),
          city: CITY,
          verification: "VERIFIED",
        },
      }),
    );
  }
  // One new member waiting for selfie approval.
  await prisma.user.create({
    data: {
      email: "riley@spark.test",
      passwordHash,
      name: "Riley",
      birthdate: new Date("1996-03-14"),
      gender: "MAN",
      seeking: ["WOMAN"],
      city: CITY,
      verification: "PENDING",
    },
  });

  const base = { createdById: admin.id, city: CITY, status: "PUBLISHED" as const };

  // Leo pays for unlimited (a test-mode purchase), so his sparks never run out.
  const leo = users[5];
  await prisma.user.update({ where: { id: leo.id }, data: { unlimitedUntil: hours(24 * 20) } });
  await prisma.purchase.create({
    data: { userId: leo.id, kind: "UNLIMITED_MONTH", amountCents: 999, provider: "test", providerRef: "test_seed_leo" },
  });

  // Ended two hours ago, everyone checked in: sparks are open.
  const lastNight = await prisma.event.create({
    data: {
      ...base,
      title: "Night Shift: deep house till 4",
      category: "House · Hollywood club night",
      description: "Velour Room's Friday residency. Two rooms: deep house downstairs, disco edits on the roof. Singles going hold a booth near the dance floor until midnight.",
      venue: "Velour Room, Hollywood",
      address: "Demo address, Hollywood",
      meetup: "Bar Nocturne on Selma Ave, 10:30 pm. Look for the violet wristbands.",
      startsAt: hours(-7),
      endsAt: hours(-2),
      priceCents: 4000,
    },
  });
  for (const u of users) {
    await prisma.rsvp.create({ data: { eventId: lastNight.id, userId: u.id, status: "GOING", checkedInAt: hours(-6) } });
  }

  // On right now: Maya is going but hasn't tapped "I'm here" yet.
  const tonight = await prisma.event.create({
    data: {
      ...base,
      title: "Pulse: Hollywood Fridays",
      category: "House and techno · Hollywood club night",
      description: "Big room, bigger system. Resident DJs till close. Dress code: no sportswear.",
      venue: "Club Halo, Hollywood",
      address: "Demo address, Cahuenga Blvd, Hollywood",
      meetup: "Patio at Cafe Lumen next door, 9:30 pm.",
      startsAt: hours(-1),
      endsAt: hours(4),
      priceCents: 3000,
    },
  });
  await prisma.rsvp.create({ data: { eventId: tonight.id, userId: users[0].id, status: "GOING" } });
  for (const u of [users[5], users[7]]) {
    await prisma.rsvp.create({ data: { eventId: tonight.id, userId: u.id, status: "GOING", checkedInAt: hours(-0.5) } });
  }

  // Secret location, more than 24h away: address and meet spot stay hidden.
  const warehouse = await prisma.event.create({
    data: {
      ...base,
      title: "Halcyon Assembly: all-night techno",
      category: "Techno · Underground rave",
      secretLocation: true,
      description: "Eight hours, one room, a sound system built for it. No phones on the dance floor: stickers on cameras at the door. Ages 21+. Bring ID and cash for water.",
      venue: "Warehouse, Arts District",
      address: "Demo address, Unit 4, Arts District",
      meetup: "Taqueria La Lumbre, Santa Fe Ave, 10:15 pm. Eat first, then we walk over together.",
      startsAt: hours(54),
      endsAt: hours(62),
      priceCents: 3000,
    },
  });
  for (const u of [users[0], users[5], users[6]]) {
    await prisma.rsvp.create({ data: { eventId: warehouse.id, userId: u.id, status: "GOING" } });
  }

  // Secret location within 24h: the address has dropped to people going.
  const jungle = await prisma.event.create({
    data: {
      ...base,
      title: "Subterrane: jungle and drum and bass",
      category: "Drum and bass · Underground rave",
      secretLocation: true,
      description: "Rollers, amen breaks and a crowd that actually dances. Three local selectors back to back.",
      venue: "Loading dock, Downtown",
      address: "Demo address, rear entrance, Downtown",
      meetup: "Corner Store Coffee on 8th, 9:45 pm.",
      startsAt: hours(20),
      endsAt: hours(26),
      priceCents: 2500,
    },
  });
  for (const u of [users[0], users[7]]) {
    await prisma.rsvp.create({ data: { eventId: jungle.id, userId: u.id, status: "GOING" } });
  }

  await prisma.event.create({
    data: {
      ...base,
      title: "Afterglow: disco on the rooftop",
      category: "Disco · Hollywood club night",
      description: "Sunset start, rooftop views, a DJ who only plays records. Dress up a little.",
      venue: "The Marlowe Rooftop, Hollywood",
      address: "Demo address, top floor, Hollywood",
      meetup: "Lobby bar, 7:30 pm.",
      startsAt: hours(100),
      endsAt: hours(106),
      priceCents: 3500,
    },
  });
  await prisma.event.create({
    data: {
      ...base,
      status: "DRAFT",
      title: "Acid Test: 303 all night",
      category: "Acid house · Underground rave",
      secretLocation: true,
      description: "Draft: confirm the sound system before publishing.",
      venue: "Warehouse, Vernon",
      address: "TBC",
      startsAt: hours(200),
      endsAt: hours(208),
      priceCents: 2000,
    },
  });

  console.log(`Seeded. Log in as host@spark.test or maya@spark.test (free) or leo@spark.test (unlimited) (password: ${DEMO_PASSWORD}).`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
