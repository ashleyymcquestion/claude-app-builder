import Link from "next/link";
import { Field } from "@/components/Field";
import { FormError, Notice } from "@/components/FormError";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { param, type SearchParams } from "@/lib/forms";
import { RESET_LINK_MINUTES } from "@/lib/rules";
import { requestResetAction } from "../reset-actions";

export default async function ForgotPasswordPage({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const sent = param(sp, "sent");
  return (
    <div className="mx-auto max-w-sm space-y-6">
      <h1 className="text-3xl">Forgot your password?</h1>
      {sent ? (
        <Notice
          message={`If there's an account for that email, we've sent a link to choose a new password. It works for ${RESET_LINK_MINUTES} minutes. Check your spam folder if it doesn't arrive.`}
        />
      ) : (
        <Card>
          <CardContent>
            <form action={requestResetAction} className="grid gap-4">
              <FormError message={param(sp, "error")} />
              <p className="text-sm text-muted-foreground">
                Enter the email you signed up with and we&apos;ll send you a link to choose a new password.
              </p>
              <Field id="email" label="Email">
                <Input id="email" name="email" type="email" required autoComplete="email" />
              </Field>
              <Button className="w-full">Send reset link</Button>
            </form>
          </CardContent>
        </Card>
      )}
      <p className="text-center text-sm text-muted-foreground">
        <Link href="/login" className="font-semibold text-primary underline-offset-4 hover:underline">Back to log in</Link>
      </p>
    </div>
  );
}
