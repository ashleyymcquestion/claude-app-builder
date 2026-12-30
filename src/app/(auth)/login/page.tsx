import Link from "next/link";
import { FormError } from "@/components/FormError";
import { Field } from "@/components/Field";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { param, type SearchParams } from "@/lib/forms";
import { login } from "../actions";

export default async function LoginPage({ searchParams }: { searchParams: SearchParams }) {
  const error = param(await searchParams, "error");
  return (
    <div className="mx-auto max-w-sm space-y-6">
      <h1 className="text-3xl">Log in</h1>
      <Card>
        <CardContent>
          <form action={login} className="grid gap-4">
            <FormError message={error} />
            <Field id="email" label="Email">
              <Input id="email" name="email" type="email" required autoComplete="email" />
            </Field>
            <Field id="password" label="Password">
              <Input id="password" name="password" type="password" required autoComplete="current-password" />
            </Field>
            <Button className="w-full">Log in</Button>
            <Link href="/forgot-password" className="text-center text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
              Forgot your password?
            </Link>
          </form>
        </CardContent>
      </Card>
      <p className="text-center text-sm text-muted-foreground">
        New here? <Link href="/signup" className="font-semibold text-primary underline-offset-4 hover:underline">Create an account</Link>
      </p>
    </div>
  );
}
