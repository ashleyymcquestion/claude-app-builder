// Demo data for local development. Run with `npm run db:seed`.
// Every demo account uses the password below. Never run this against production.
// All venues, promoters and DJs here are made up.
import { PrismaClient, type Gender } from "@prisma/client";
import bcrypt from "bcryptjs";
import { atLocal, wallClock } from "../src/lib/time";

const prisma = new PrismaClient();
const DEMO_PASSWORD = "sparkdemo123";
const LA = "America/Los_Angeles";
const now = new Date();

/** The next time the clock in `zone` reads hour:minute (today if still ahead, else tomorrow). */
function next(zone: string, hour: number, minute = 0) {
  const today = atLocal(zone, 0, hour, minute, now);
  return today > now ? today : atLocal(zone, 1, hour, minute, now);
}
const addDays = (d: Date, days: number) => new Date(d.getTime() + days * 86400_000);
const addHours = (d: Date, h: number) => new Date(d.getTime() + h * 3600_000);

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
      city: "Los Angeles",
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
          city: "Los Angeles",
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
      city: "Los Angeles",
      verification: "PENDING",
    },
  });

  const la = { createdById: admin.id, city: "Los Angeles", timeZone: LA, status: "PUBLISHED" as const };
  const going = async (eventId: string, list: { id: string }[], checkedInAt?: Date) => {
    for (const u of list) await prisma.rsvp.create({ data: { eventId, userId: u.id, status: "GOING", checkedInAt } });
  };

  // The most recent night that has finished, everyone checked in: sparks are
  // open now. Whichever of these ended last (never more than 14 hours ago).
  const finished = [
    { end: 4, hours: 6, title: "Night Shift: deep house till 4", category: "House · Hollywood club night", meetup: "Bar Nocturne on Selma Ave, 9:30 pm. Look for the violet wristbands." },
    { end: 0, hours: 6, title: "Night Shift: deep house till midnight", category: "House · Hollywood club night", meetup: "Bar Nocturne on Selma Ave, 5:30 pm. Look for the violet wristbands." },
    { end: 18, hours: 6, title: "Night Shift: rooftop day party", category: "House · Day party", meetup: "Bar Nocturne on Selma Ave, 11:30 am. Look for the violet wristbands." },
  ]
    .map((n) => {
      const today = atLocal(LA, 0, n.end, 0, now);
      return { ...n, endsAt: today <= now ? today : atLocal(LA, -1, n.end, 0, now) };
    })
    .sort((x, y) => y.endsAt.getTime() - x.endsAt.getTime())[0];
  const lastEnd = finished.endsAt;
  const lastNight = await prisma.event.create({
    data: {
      ...la,
      title: finished.title,
      category: finished.category,
      description: "Velour Room's residency. Two rooms: deep house downstairs, disco edits on the roof. Singles going hold a booth near the dance floor for the first two hours.",
      venue: "Velour Room, Hollywood",
      address: "Demo address, Hollywood",
      meetup: finished.meetup,
      startsAt: addHours(lastEnd, -finished.hours),
      endsAt: lastEnd,
      priceCents: 4000,
    },
  });
  await going(lastNight.id, users, addHours(lastEnd, -5));

  // On right now, whatever the time in LA: a club night, an after-hours or a
  // day party. Maya is going but hasn't tapped "I'm here" yet.
  const laHour = wallClock(now, LA).hour;
  const onNow =
    laHour >= 21 || laHour < 4
      ? { title: "Pulse: house and techno till 4", category: "House and techno · Hollywood club night", start: 21, hours: 7, meetup: "Patio at Cafe Lumen next door, 8:30 pm." }
      : laHour < 12
        ? { title: "Afters: sunrise session", category: "Minimal · After-hours", start: 4, hours: 8, meetup: "Out front by the taco truck, 3:45 am." }
        : { title: "Daylight: rooftop day party", category: "Disco and house · Day party", start: 12, hours: 9, meetup: "Lobby bar, 11:30 am." };
  const onNowStart = atLocal(LA, laHour < onNow.start ? -1 : 0, onNow.start, 0, now);
  const tonight = await prisma.event.create({
    data: {
      ...la,
      title: onNow.title,
      category: onNow.category,
      description: "Big room, bigger system. Resident DJs till close. Dress code: no sportswear.",
      venue: "Club Halo, Hollywood",
      address: "Demo address, Cahuenga Blvd, Hollywood",
      meetup: onNow.meetup,
      startsAt: onNowStart,
      endsAt: addHours(onNowStart, onNow.hours),
      priceCents: 3000,
    },
  });
  await going(tonight.id, [users[0]]);
  await going(tonight.id, [users[5], users[7]], now);

  // Secret location more than 24 hours away: address and meet spot stay hidden.
  const halcyonStart = addDays(next(LA, 23), 2);
  const warehouse = await prisma.event.create({
    data: {
      ...la,
      title: "Halcyon Assembly: all-night techno",
      category: "Techno · Underground rave",
      secretLocation: true,
      description: "Eight hours, one room, a sound system built for it. No phones on the dance floor: stickers on cameras at the door. Ages 21+. Bring ID and cash for water.",
      venue: "Warehouse, Arts District",
      address: "Demo address, Unit 4, Arts District",
      meetup: "Taqueria La Lumbre, Santa Fe Ave, 10:15 pm. Eat first, then walk over together.",
      startsAt: halcyonStart,
      endsAt: addHours(halcyonStart, 7),
      priceCents: 3000,
    },
  });
  await going(warehouse.id, [users[0], users[5], users[6]]);

  // Secret location within 24 hours: the address has dropped to people going.
  const jungleStart = next(LA, 23);
  const jungle = await prisma.event.create({
    data: {
      ...la,
      title: "Subterrane: jungle and drum and bass",
      category: "Drum and bass · Underground rave",
      secretLocation: true,
      description: "Rollers, amen breaks and a crowd that actually dances. Three local selectors back to back.",
      venue: "Loading dock, Downtown",
      address: "Demo address, rear entrance, Downtown",
      meetup: "Corner Store Coffee on 8th, 10:15 pm.",
      startsAt: jungleStart,
      endsAt: addHours(jungleStart, 5),
      priceCents: 2500,
    },
  });
  await going(jungle.id, [users[0], users[7]]);

  const afterglowStart = addDays(next(LA, 19), 4);
  await prisma.event.create({
    data: {
      ...la,
      title: "Afterglow: disco on the rooftop",
      category: "Disco · Hollywood club night",
      description: "Sunset start, rooftop views, a DJ who only plays records. Dress up a little.",
      venue: "The Marlowe Rooftop, Hollywood",
      address: "Demo address, top floor, Hollywood",
      meetup: "Lobby bar, 6:30 pm.",
      startsAt: afterglowStart,
      endsAt: addHours(afterglowStart, 6),
      priceCents: 3500,
    },
  });
  const acidStart = addDays(next(LA, 22), 8);
  await prisma.event.create({
    data: {
      ...la,
      status: "DRAFT",
      title: "Acid Test: 303 all night",
      category: "Acid house · Underground rave",
      secretLocation: true,
      description: "Draft: confirm the sound system before publishing.",
      venue: "Warehouse, Vernon",
      address: "TBC",
      startsAt: acidStart,
      endsAt: addHours(acidStart, 8),
      priceCents: 2000,
    },
  });

  // Elsewhere in Southern California, with a couple of local members going.
  const socal: { city: string; locals: { name: string; gender: Gender; seeking: Gender[]; bio: string }[]; title: string; category: string; venue: string; meetup: string; inDays: number; hour: number; hours: number; price: number; secret?: boolean; description: string }[] = [
    {
      city: "Long Beach",
      locals: [
        { name: "Nadia", gender: "WOMAN", seeking: ["MAN"], bio: "Harbor sunsets, then house till close." },
        { name: "Chris", gender: "MAN", seeking: ["WOMAN"], bio: "Vinyl DJ on weekends, bike commuter on weekdays." },
      ],
      title: "Harbor Lights: house by the water",
      category: "House · Club night",
      venue: "Pier Room, Downtown Long Beach",
      meetup: "Dockside taproom next door, 8:30 pm.",
      inDays: 2, hour: 21, hours: 5, price: 2000,
      description: "Waterfront room, warm house sets, early start.",
    },
    {
      city: "Orange County",
      locals: [
        { name: "Bianca", gender: "WOMAN", seeking: ["MAN", "NONBINARY"], bio: "Techno in Santa Ana, beach in the morning." },
        { name: "Ryan", gender: "MAN", seeking: ["WOMAN"], bio: "Engineer by day. Will drive to any good sound system." },
      ],
      title: "Coastline: warehouse techno",
      category: "Techno · Underground rave",
      venue: "Warehouse, Santa Ana",
      meetup: "Coffee bar on 4th St, 9:45 pm.",
      inDays: 3, hour: 22, hours: 6, price: 2500, secret: true,
      description: "One room, a proper rig, lights off. 21+.",
    },
    {
      city: "San Diego",
      locals: [
        { name: "Camila", gender: "WOMAN", seeking: ["MAN"], bio: "Disco and dancing until my feet give up." },
        { name: "Jake", gender: "MAN", seeking: ["WOMAN"], bio: "Surf, sleep, then the club. In that order." },
      ],
      title: "Gaslamp After Dark: disco and house",
      category: "Disco · Club night",
      venue: "Club Lumen, Gaslamp Quarter",
      meetup: "Rooftop bar across the street, 9:00 pm.",
      inDays: 4, hour: 22, hours: 4, price: 3000,
      description: "Disco edits, house classics and a packed floor.",
    },
  ];
  for (const [i, n] of socal.entries()) {
    const locals = [];
    for (const [j, p] of n.locals.entries()) {
      locals.push(
        await prisma.user.create({
          data: {
            ...p,
            email: `${p.name.toLowerCase()}@spark.test`,
            passwordHash,
            birthdate: new Date(1993 + i, j * 4, 9 + i),
            city: n.city,
            verification: "VERIFIED",
          },
        }),
      );
    }
    const startsAt = addDays(next(LA, n.hour), n.inDays);
    const night = await prisma.event.create({
      data: {
        createdById: admin.id,
        status: "PUBLISHED",
        city: n.city,
        timeZone: LA,
        title: n.title,
        category: n.category,
        description: n.description,
        venue: n.venue,
        address: `Demo address, ${n.venue}`,
        meetup: n.meetup,
        secretLocation: n.secret ?? false,
        startsAt,
        endsAt: addHours(startsAt, n.hours),
        priceCents: n.price,
      },
    });
    await going(night.id, locals);
  }

  console.log(`Seeded. Log in as host@spark.test or maya@spark.test (free) or leo@spark.test (unlimited) (password: ${DEMO_PASSWORD}).`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
