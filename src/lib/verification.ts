// Selfie verification. A real provider (e.g. Persona, Veriff, Onfido) needs a
// paid account, so this ships with a manual provider: the user submits, and an
// admin approves in the dashboard. Swap `provider` for a real one later.
import { prisma } from "./db";

export interface VerificationProvider {
  /** Start verification for a user. */
  start(userId: string): Promise<void>;
}

const manualProvider: VerificationProvider = {
  async start(userId) {
    await prisma.user.update({
      where: { id: userId },
      data: { verification: "PENDING" },
    });
  },
};

export const provider: VerificationProvider = manualProvider;
