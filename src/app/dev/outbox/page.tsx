import { notFound } from "next/navigation";
import { readOutbox } from "@/lib/email";

// Development only: emails the app would have sent, so links can be tested
// without a real mailbox. Never available in production.
export default async function OutboxPage() {
  if (process.env.NODE_ENV === "production") notFound();
  const emails = await readOutbox();
  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <h1 className="text-3xl">Dev outbox</h1>
        <p className="text-sm text-muted-foreground">
          Emails sent in development, newest first. With RESEND_API_KEY set, real emails go out instead.
        </p>
      </header>
      {emails.length === 0 ? (
        <p className="text-muted-foreground">Nothing sent yet.</p>
      ) : (
        <ul className="grid gap-3">
          {emails.map((e) => (
            <li key={e.sentAt + e.to} className="space-y-2 rounded-md border bg-card p-4 text-sm">
              <p>
                <span className="font-medium">{e.subject}</span>
                <span className="text-muted-foreground"> · to {e.to} · {e.sentAt}</span>
              </p>
              <p className="whitespace-pre-line text-muted-foreground">
                {e.text.split(/(https?:\/\/\S+)/).map((part, i) =>
                  /^https?:\/\//.test(part) ? (
                    <a key={i} href={part} className="break-all text-primary underline">{part}</a>
                  ) : (
                    part
                  ),
                )}
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
