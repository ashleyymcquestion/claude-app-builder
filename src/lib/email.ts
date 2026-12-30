// Sending email. Two providers behind one interface, like payments:
// - "resend" when RESEND_API_KEY and EMAIL_FROM are set (resend.com)
// - "outbox" in development: each email is written to .outbox/ and shown at
//   /dev/outbox, so links can be clicked without a real mailbox. Production
//   never uses it, so a missing key can't silently swallow emails.
import "server-only";
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

export type Email = { to: string; subject: string; text: string; html: string };

interface EmailProvider {
  name: "resend" | "outbox";
  send(email: Email): Promise<void>;
}

const OUTBOX = path.join(process.cwd(), ".outbox");

const outbox: EmailProvider = {
  name: "outbox",
  async send(email) {
    await mkdir(OUTBOX, { recursive: true });
    const file = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.json`;
    await writeFile(path.join(OUTBOX, file), JSON.stringify({ ...email, sentAt: new Date().toISOString() }));
  },
};

const resend: EmailProvider = {
  name: "resend",
  async send(email) {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: process.env.EMAIL_FROM, to: [email.to], subject: email.subject, text: email.text, html: email.html }),
    });
    if (!res.ok) throw new Error(`Email failed with status ${res.status}.`); // never log the body: it holds the link
  },
};

export function emailProvider(): EmailProvider | null {
  if (process.env.RESEND_API_KEY && process.env.EMAIL_FROM) return resend;
  if (process.env.NODE_ENV !== "production") return outbox;
  return null;
}

/** Development only: emails written to the outbox, newest first. */
export async function readOutbox(): Promise<(Email & { sentAt: string })[]> {
  if (process.env.NODE_ENV === "production") return [];
  const files = await readdir(OUTBOX).catch(() => [] as string[]);
  const recent = files.filter((f) => f.endsWith(".json")).sort().reverse().slice(0, 20);
  return Promise.all(recent.map(async (f) => JSON.parse(await readFile(path.join(OUTBOX, f), "utf8"))));
}

const escape = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** A plain, readable email with one button. */
export function simpleEmail(opts: { to: string; subject: string; lines: string[]; button: { label: string; url: string } }): Email {
  const text = [...opts.lines, "", `${opts.button.label}: ${opts.button.url}`].join("\n");
  const html = `<div style="font-family:system-ui,sans-serif;font-size:16px;line-height:1.5;color:#111">
${opts.lines.map((l) => `<p>${escape(l)}</p>`).join("\n")}
<p><a href="${escape(opts.button.url)}" style="display:inline-block;background:#5b8cff;color:#07070c;padding:10px 18px;border-radius:6px;text-decoration:none;font-weight:600">${escape(opts.button.label)}</a></p>
</div>`;
  return { to: opts.to, subject: opts.subject, text, html };
}
