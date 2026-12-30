import type { Metadata } from "next";
import Link from "next/link";
import { Field } from "@/components/Field";
import { FormError } from "@/components/FormError";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { param, type SearchParams } from "@/lib/forms";
import { findResetUser } from "@/lib/password-reset";
import { resetPasswordAction } from "../reset-actions";

// The link's token is in this page's address: never send it on as a referrer.
export const metadata: Metadata = { title: "Choose a new password", referrer: "no-referrer" };

export default async function ResetPasswordPage({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const token = param(sp, "token") ?? "";
  const usable = !!(await findResetUser(token));

  return (
    <div className="mx-auto max-w-sm space-y-6">
      <h1 className="text-3xl">Choose a new password</h1>
      {usable ? (
        <Card>
          <CardContent>
            <form action={resetPasswordAction} className="grid gap-4">
              <FormError message={param(sp, "error")} />
              <input type="hidden" name="token" value={token} />
              <Field id="password" label="New password" hint="At least 8 characters.">
                <Input id="password" name="password" type="password" required minLength={8} autoComplete="new-password" />
              </Field>
              <Field id="confirm" label="Type it again">
                <Input id="confirm" name="confirm" type="password" required minLength={8} autoComplete="new-password" />
              </Field>
              <Button className="w-full">Save new password</Button>
              <p className="text-xs text-muted-foreground">You&apos;ll be signed out on every other device.</p>
            </form>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          <p className="text-muted-foreground">This link has expired or was already used. Reset links work once, for an hour.</p>
          <Button asChild><Link href="/forgot-password">Send a new link</Link></Button>
        </div>
      )}
    </div>
  );
}
