// Demo data for local development. Run with `npm run db:seed`.
// Every demo account uses the password below. Never run this against production.
import { PrismaClient, type Gender } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();
const DEMO_PASSWORD = "sparkdemo123";

const hours = (h: number) => new Date(Date.now() + h * 3600_000);

const people: { name: string; gender: Gender; seeking: Gender[]; bio: string }[] = [
  { name: "Maya", gender: "WOMAN", seeking: ["MAN"], bio: "Trail runner, terrible at pottery, great at picking wine." },
  { name: "Priya", gender: "WOMAN", seeking: ["MAN", "NONBINARY"], bio: "Architect. Will talk to you about bridges." },
  { name: "Elena", gender: "WOMAN", seeking: ["MAN"], bio: "Climbing three nights a week and cooking the other four." },
  { name: "Sam", gender: "NONBINARY", seeking: ["WOMAN", "NONBINARY"], bio: "Jazz records, bad puns, good coffee." },
  { name: "Jordan", gender: "WOMAN", seeking: ["WOMAN"], bio: "Pickleball convert. Ask me about my serve." },
  { name: "Leo", gender: "MAN", seeking: ["WOMAN"], bio: "Chef on weekdays, runner on weekends." },
  { name: "Marcus", gender: "MAN", seeking: ["WOMAN"], bio: "History teacher who still gets excited about maps." },
  { name: "Daniel", gender: "MAN", seeking: ["WOMAN", "NONBINARY"], bio: "Bouldering, board games, and long breakfasts." },
  { name: "Theo", gender: "MAN", seeking: ["WOMAN"], bio: "New to the city. Show me your favourite taco spot." },
  { name: "Alex", gender: "WOMAN", seeking: ["WOMAN"], bio: "Painter. I'll bring the good brushes." },
];

async function main() {
  await prisma.$transaction([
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
      city: "Austin",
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
          birthdate: new Date(1988 + (i % 9), i % 12, 10 + i),
          city: "Austin",
          verification: "VERIFIED",
          attended: 1,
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
      birthdate: new Date("1995-03-14"),
      gender: "MAN",
      seeking: ["WOMAN"],
      city: "Austin",
      verification: "PENDING",
    },
  });

  const base = { createdById: admin.id, city: "Austin", status: "PUBLISHED" as const };
  // Ended two hours ago, everyone checked in: sparks are open.
  const tasting = await prisma.event.create({
    data: {
      ...base,
      title: "Natural wine and a blind tasting",
      category: "Supper club",
      description: "Six bottles, no labels, one very patient sommelier. Guess the grape, argue about the finish, and swap seats between flights so everyone meets everyone.",
      venue: "Juniper, the back room",
      address: "2400 E Cesar Chavez St",
      startsAt: hours(-5),
      endsAt: hours(-2),
      capacity: 10,
      priceCents: 3500,
    },
  });
  for (const u of users) {
    await prisma.rsvp.create({ data: { eventId: tasting.id, userId: u.id, status: "GOING", attended: true } });
  }

  await prisma.event.create({
    data: {
      ...base,
      title: "Sunset 5K and tacos",
      category: "Run club",
      description: "An easy-paced loop round the lake, split into pace groups that shuffle at the halfway point. Tacos and agua fresca after. All paces welcome.",
      venue: "Lady Bird Lake trailhead",
      address: "Lou Neff Point",
      startsAt: hours(50),
      endsAt: hours(52),
      capacity: 12,
    },
  });
  const pickleball = await prisma.event.create({
    data: {
      ...base,
      title: "Pickleball doubles mixer",
      category: "Social sport",
      description: "Rotating doubles: new partner every game. Paddles provided. Nobody here is good yet, which is the point.",
      venue: "Mueller courts",
      address: "4730 Mueller Blvd",
      startsAt: hours(76),
      endsAt: hours(78),
      capacity: 8,
      priceCents: 1200,
    },
  });
  for (const u of [users[0], users[5], users[6]]) {
    await prisma.rsvp.create({ data: { eventId: pickleball.id, userId: u.id, status: "GOING" } });
  }
  await prisma.event.create({
    data: {
      ...base,
      title: "Bouldering and beers",
      category: "Climbing",
      description: "Intro session with a coach for the first hour, then free climbing in pairs. Shoes included. Beers next door after.",
      venue: "Crux Climbing Center",
      address: "121 Pickle Rd",
      startsAt: hours(124),
      endsAt: hours(127),
      capacity: 10,
      priceCents: 2800,
    },
  });
  await prisma.event.create({
    data: {
      ...base,
      status: "DRAFT",
      title: "Wine and paint",
      category: "Art night",
      description: "Draft: confirm the instructor before publishing.",
      venue: "Canvas & Cork",
      address: "1100 S Lamar Blvd",
      startsAt: hours(200),
      endsAt: hours(202),
      capacity: 10,
      priceCents: 4000,
    },
  });

  console.log(`Seeded. Log in as host@spark.test or maya@spark.test (password: ${DEMO_PASSWORD}).`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
