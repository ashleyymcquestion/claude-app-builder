import Link from "next/link";
import { Field } from "@/components/Field";
import { FormError } from "@/components/FormError";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { requireUser } from "@/lib/auth";
import { param, type SearchParams } from "@/lib/forms";
import { hasUnlimited } from "@/lib/rules";
import { deleteAccountAction } from "../actions";

export default async function DeleteAccountPage({ searchParams }: { searchParams: SearchParams }) {
  const user = await requireUser();
  const sp = await searchParams;
  const unlimited = hasUnlimited(user.unlimitedUntil);

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <Link href="/profile" className="text-sm text-muted-foreground hover:text-foreground">Profile</Link>
      <h1 className="text-4xl">Delete your account</h1>
      <div className="space-y-3 text-muted-foreground">
        <p>This permanently deletes your account and your data. It can&apos;t be undone. We delete:</p>
        <ul className="list-disc space-y-1 pl-5">
          <li>Your profile, photo link and selfie check</li>
          <li>The nights you said you were going to and your check-ins</li>
          <li>Every spark you sent or received</li>
          <li>Your matches and all messages in them, for the other person too</li>
          <li>Your blocks, reports and purchase history</li>
        </ul>
        {unlimited && (
          <p className="text-foreground">
            Your Unlimited plan is cancelled and won&apos;t renew. Time already paid for isn&apos;t refunded.
          </p>
        )}
      </div>

      <form action={deleteAccountAction} className="space-y-5 rounded-md border border-destructive/50 bg-card p-5">
        <FormError message={param(sp, "error")} />
        <Field id="password" label="Your password" hint="To make sure it's really you.">
          <Input id="password" name="password" type="password" required autoComplete="current-password" />
        </Field>
        <label className="flex items-start gap-3 text-sm">
          <input type="checkbox" name="confirm" required className="mt-0.5 size-4 accent-destructive" />
          <span>I understand my account and data will be deleted for good.</span>
        </label>
        <div className="flex flex-wrap gap-3">
          <Button variant="destructive">Delete my account</Button>
          <Button asChild variant="ghost"><Link href="/profile">Keep my account</Link></Button>
        </div>
      </form>
    </div>
  );
}
