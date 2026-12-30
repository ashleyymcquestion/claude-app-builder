import { Avatar } from "@/components/Avatar";
import { CityField } from "@/components/CityField";
import { Field } from "@/components/Field";
import { FormError, Notice } from "@/components/FormError";
import { GenderChoices } from "@/components/GenderChoices";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { requireUser } from "@/lib/auth";
import { param, type SearchParams } from "@/lib/forms";
import Link from "next/link";
import { formatDate } from "@/lib/format";
import { age, FREE_SPARKS_PER_NIGHT, GENDER_LABEL, hasUnlimited } from "@/lib/rules";
import { startVerification, updateProfile } from "./actions";

const VERIFICATION_TEXT = {
  UNVERIFIED: "Verify with a quick selfie before you go to your first night.",
  PENDING: "Thanks. Your selfie is being reviewed. This usually takes less than a day.",
  VERIFIED: "You're verified. You can go to any night.",
  REJECTED: "We couldn't verify that selfie. Please try again in good light, facing the camera.",
} as const;

export default async function ProfilePage({ searchParams }: { searchParams: SearchParams }) {
  const user = await requireUser();
  const sp = await searchParams;
  const unlimited = hasUnlimited(user.unlimitedUntil);
  const canVerify = user.verification === "UNVERIFIED" || user.verification === "REJECTED";

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Avatar name={user.name} photoUrl={user.photoUrl} className="size-16 text-2xl" />
        <div>
          <h1 className="text-3xl">{user.name}</h1>
          <p className="text-muted-foreground">
            {age(user.birthdate)} · {GENDER_LABEL[user.gender]} · {user.city}
          </p>
        </div>
      </div>

      {param(sp, "welcome") && (
        <Notice message="Welcome to spark. Verify your selfie and add a photo and bio, then find your first rave." />
      )}
      {param(sp, "saved") && <Notice message="Profile saved." />}
      {param(sp, "reset") && <Notice message="Password changed. You've been signed out on your other devices." />}

      <div className="grid gap-6 md:grid-cols-[1fr_16rem]">
        <Card>
          <CardHeader>
            <CardTitle>About you</CardTitle>
            <CardDescription>
              Only people checked in at the same night can see your profile.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form action={updateProfile} className="grid gap-5">
              <FormError message={param(sp, "error")} />
              <div className="grid gap-3 sm:grid-cols-2">
                <Field id="name" label="First name">
                  <Input id="name" name="name" defaultValue={user.name} required maxLength={40} />
                </Field>
                <CityField defaultValue={user.city} />
              </div>
              <Field id="photoUrl" label="Photo link" hint="A link to a photo of you, starting with https://. Photo uploads are coming later.">
                <Input id="photoUrl" name="photoUrl" type="url" defaultValue={user.photoUrl ?? ""} placeholder="https://" />
              </Field>
              <Field id="bio" label="Bio">
                <Textarea id="bio" name="bio" defaultValue={user.bio} maxLength={500} rows={4} placeholder="Last great rave you saw? What's on repeat?" />
              </Field>
              <GenderChoices name="seeking" legend="Interested in" multiple selected={user.seeking} />
              <div>
                <Button>Save profile</Button>
              </div>
            </form>
          </CardContent>
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center justify-between">
                Verification
                <Badge variant={user.verification === "VERIFIED" ? "default" : "secondary"}>
                  {user.verification.charAt(0) + user.verification.slice(1).toLowerCase()}
                </Badge>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-sm">
              <p className="text-muted-foreground">{VERIFICATION_TEXT[user.verification]}</p>
              {canVerify && (
                <form action={startVerification}>
                  <Button variant="outline" className="w-full">Verify with selfie</Button>
                </form>
              )}
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Your plan</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              {unlimited ? (
                <p>
                  <span className="text-spark">Unlimited</span> until {formatDate(user.unlimitedUntil!)}.
                </p>
              ) : (
                <p className="text-muted-foreground">
                  Free: {FREE_SPARKS_PER_NIGHT} sparks a night, 24 hours to send them.
                </p>
              )}
              <Button asChild variant="outline" className="w-full">
                <Link href="/plan">{unlimited ? "Manage plan" : "See unlimited"}</Link>
              </Button>
            </CardContent>
          </Card>
          <p className="text-sm">
            <Link href="/profile/delete" className="text-muted-foreground underline-offset-4 hover:text-destructive hover:underline">
              Delete my account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
