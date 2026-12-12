import Link from "next/link";
import { FormError } from "@/components/FormError";
import { Field } from "@/components/Field";
import { GenderChoices } from "@/components/GenderChoices";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { param, type SearchParams } from "@/lib/forms";
import { signup } from "../actions";

export default async function SignupPage({ searchParams }: { searchParams: SearchParams }) {
  const error = param(await searchParams, "error");
  return (
    <div className="mx-auto max-w-md space-y-6">
      <h1 className="text-3xl">Create your account</h1>
      <Card>
        <CardContent>
          <form action={signup} className="grid gap-5">
            <FormError message={error} />
            <Field id="name" label="First name">
              <Input id="name" name="name" required maxLength={40} autoComplete="given-name" />
            </Field>
            <Field id="email" label="Email">
              <Input id="email" name="email" type="email" required autoComplete="email" />
            </Field>
            <Field id="password" label="Password" hint="At least 8 characters.">
              <Input id="password" name="password" type="password" required minLength={8} autoComplete="new-password" />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field id="birthdate" label="Birthdate">
                <Input id="birthdate" name="birthdate" type="date" required />
              </Field>
              <Field id="city" label="City">
                <Input id="city" name="city" required placeholder="Austin" autoComplete="address-level2" />
              </Field>
            </div>
            <GenderChoices name="gender" legend="I am a" />
            <GenderChoices name="seeking" legend="Interested in" multiple />
            <Button className="w-full">Create account</Button>
            <p className="text-xs text-muted-foreground">
              You must be 18 or older. You&apos;ll verify with a selfie before your first event.
            </p>
          </form>
        </CardContent>
      </Card>
      <p className="text-center text-sm text-muted-foreground">
        Already a member? <Link href="/login" className="font-semibold text-primary underline-offset-4 hover:underline">Log in</Link>
      </p>
    </div>
  );
}
