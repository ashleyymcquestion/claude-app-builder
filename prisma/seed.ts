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

  // Nights around the world, each at normal local club hours, with a couple
  // of local members going.
  const world: {
    city: string;
    timeZone: string;
    locals: { name: string; gender: Gender; seeking: Gender[]; bio: string }[];
    nights: { title: string; category: string; venue: string; meetup: string; inDays: number; hour: number; hours: number; price: number; secret?: boolean; description: string }[];
  }[] = [
    {
      city: "New York",
      timeZone: "America/New_York",
      locals: [
        { name: "Zoe", gender: "WOMAN", seeking: ["MAN"], bio: "Bushwick lifer. Techno, natural wine, bad puns." },
        { name: "Andre", gender: "MAN", seeking: ["WOMAN"], bio: "House heads unite. I'll know every track." },
      ],
      nights: [
        { title: "Basement Nine: techno till 6", category: "Techno · Underground rave", venue: "Basement Nine, Bushwick", meetup: "Pizza window on Flushing Ave, 10:30 pm.", inDays: 1, hour: 23, hours: 7, price: 3000, secret: true, description: "Low ceiling, loud system, no photos." },
        { title: "Sundown: house on the pier", category: "House · Club night", venue: "Pier Deck, Brooklyn", meetup: "Bar Atlas by the gate, 6:30 pm.", inDays: 5, hour: 19, hours: 6, price: 2500, description: "Sunset over the river, then a proper dance." },
      ],
    },
    {
      city: "London",
      timeZone: "Europe/London",
      locals: [
        { name: "Amara", gender: "WOMAN", seeking: ["MAN", "NONBINARY"], bio: "Jungle, garage, and a strong cup of tea after." },
        { name: "Finn", gender: "MAN", seeking: ["WOMAN"], bio: "Bass music nerd. Will talk sound systems all night." },
      ],
      nights: [
        { title: "Lowlight: drum and bass all night", category: "Drum and bass · Club night", venue: "Lowlight, Hackney Wick", meetup: "Canal-side bar, two doors down, 9:30 pm.", inDays: 2, hour: 22, hours: 6, price: 2000, description: "Three rooms of rollers and liquid." },
      ],
    },
    {
      city: "Berlin",
      timeZone: "Europe/Berlin",
      locals: [
        { name: "Lena", gender: "WOMAN", seeking: ["MAN", "WOMAN"], bio: "Sunday afternoons on the dance floor are the best part of the week." },
        { name: "Jonas", gender: "MAN", seeking: ["WOMAN"], bio: "Minimal and hypnotic. Long sets only." },
      ],
      nights: [
        { title: "Halle Nord: techno till Sunday noon", category: "Techno · Club night", venue: "Halle Nord, Friedrichshain", meetup: "Späti on the corner, 11:30 pm.", inDays: 1, hour: 23, hours: 13, price: 2000, description: "Doors Saturday night, closes when it closes. No photos." },
        { title: "Kiezklang: open-air minimal", category: "Minimal · Underground rave", venue: "Riverside lot, Treptow", meetup: "S-Bahn exit, 9:45 pm.", inDays: 6, hour: 22, hours: 8, price: 1500, secret: true, description: "Open air by the river. Dress warm." },
      ],
    },
    {
      city: "Tokyo",
      timeZone: "Asia/Tokyo",
      locals: [
        { name: "Yui", gender: "WOMAN", seeking: ["MAN"], bio: "City pop by day, deep house by night." },
        { name: "Kenji", gender: "MAN", seeking: ["WOMAN"], bio: "Record shop Saturdays, club Saturday nights." },
      ],
      nights: [
        { title: "Neon Floor: Shibuya all-nighter", category: "House and techno · Club night", venue: "Neon Floor, Shibuya", meetup: "Konbini across the street, 9:30 pm.", inDays: 3, hour: 22, hours: 7, price: 3500, description: "Small room, perfect sound, last train is not an option." },
      ],
    },
    {
      city: "Mexico City",
      timeZone: "America/Mexico_City",
      locals: [
        { name: "Sofía", gender: "WOMAN", seeking: ["MAN", "NONBINARY"], bio: "Open-air raves and tacos al pastor at 5 am." },
        { name: "Mateo", gender: "MAN", seeking: ["WOMAN"], bio: "Organic house and long sunrises." },
      ],
      nights: [
        { title: "Bosque Abierto: sunrise techno", category: "Techno · Underground rave", venue: "Forest clearing, outside the city", meetup: "Café Raíz, Roma Norte, 8:30 pm. Shuttle leaves at 9.", inDays: 4, hour: 21, hours: 9, price: 2800, secret: true, description: "Open air under the trees until sunrise." },
      ],
    },
  ];
  for (const [i, c] of world.entries()) {
    const locals = [];
    for (const [j, p] of c.locals.entries()) {
      locals.push(
        await prisma.user.create({
          data: {
            ...p,
            email: `${p.name.toLowerCase().normalize("NFD").replace(/[^a-z]/g, "")}@spark.test`,
            passwordHash,
            birthdate: new Date(1992 + i, j * 5, 8 + i),
            city: c.city,
            verification: "VERIFIED",
          },
        }),
      );
    }
    for (const n of c.nights) {
      const startsAt = addDays(next(c.timeZone, n.hour), n.inDays);
      const night = await prisma.event.create({
        data: {
          createdById: admin.id,
          status: "PUBLISHED",
          city: c.city,
          timeZone: c.timeZone,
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
  }

  console.log(`Seeded. Log in as host@spark.test or maya@spark.test (free) or leo@spark.test (unlimited) (password: ${DEMO_PASSWORD}).`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
