import { PrismaClient } from "@prisma/client";

// Password hashes are never loaded unless a query asks for them explicitly
// (only the login check does), so they can't end up in a page by accident.
const createClient = () => new PrismaClient({ omit: { user: { passwordHash: true } } });

const globalForPrisma = globalThis as unknown as { prisma?: ReturnType<typeof createClient> };

export const prisma = globalForPrisma.prisma ?? createClient();

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
