// "Forgot password": one-time links, valid for an hour, stored only as a hash.
import "server-only";
import bcrypt from "bcryptjs";
import { createHash, randomBytes } from "node:crypto";
import { prisma } from "./db";
import { emailProvider, simpleEmail } from "./email";
import { isResetUsable, RESET_LINK_MINUTES, resetLinkExpiresAt } from "./rules";

const hash = (token: string) => createHash("sha256").update(token).digest("hex");

/**
 * Email a reset link if the address has an account. Says nothing either way,
 * so the form can't be used to find out who's a member.
 */
export async function requestPasswordReset(email: string, baseUrl: string) {
  const provider = emailProvider();
  if (!provider) throw new Error("Email isn't set up.");
  const user = await prisma.user.findUnique({ where: { email }, select: { id: true, name: true, email: true } });
  if (!user) return;

  const token = randomBytes(32).toString("base64url");
  await prisma.$transaction([
    // Only the newest link works.
    prisma.passwordReset.deleteMany({ where: { userId: user.id } }),
    prisma.passwordReset.create({ data: { id: hash(token), userId: user.id, expiresAt: resetLinkExpiresAt() } }),
  ]);
  await provider.send(
    simpleEmail({
      to: user.email,
      subject: "Reset your spark password",
      lines: [
        `Hi ${user.name},`,
        `Someone asked to reset the password for your spark account. The link works once, for the next ${RESET_LINK_MINUTES} minutes.`,
        "If it wasn't you, ignore this email. Your password stays the same.",
      ],
      button: { label: "Choose a new password", url: `${baseUrl}/reset-password?token=${token}` },
    }),
  );
}

/** The member a reset link belongs to, if the link still works. */
export async function findResetUser(token: string) {
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) return null;
  const reset = await prisma.passwordReset.findUnique({ where: { id: hash(token) }, include: { user: { select: { id: true } } } });
  return isResetUsable(reset) ? reset!.user : null;
}

/**
 * Set a new password from a reset link. Uses the link up, and signs the
 * member out everywhere else in case someone else had their old password.
 */
export async function resetPassword(token: string, password: string) {
  const user = await findResetUser(token);
  if (!user) return null;
  const passwordHash = await bcrypt.hash(password, 12);
  const used = await prisma.$transaction(async (tx) => {
    // Mark it used first, conditionally, so two clicks can't both succeed.
    const { count } = await tx.passwordReset.updateMany({
      where: { id: hash(token), usedAt: null, expiresAt: { gt: new Date() } },
      data: { usedAt: new Date() },
    });
    if (count !== 1) return false;
    await tx.user.update({ where: { id: user.id }, data: { passwordHash } });
    await tx.session.deleteMany({ where: { userId: user.id } });
    await tx.passwordReset.deleteMany({ where: { userId: user.id, usedAt: null } });
    return true;
  });
  return used ? user.id : null;
}
