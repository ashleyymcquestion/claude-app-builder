import { Avatar } from "@/components/Avatar";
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
import { age, GENDER_LABEL, reliabilityScore } from "@/lib/rules";
import { startVerification, updateProfile } from "./actions";

const VERIFICATION_TEXT = {
  UNVERIFIED: "Verify with a quick selfie before you RSVP to your first event.",
  PENDING: "Thanks. Your selfie is being reviewed. This usually takes less than a day.",
  VERIFIED: "You're verified. You can RSVP to any event.",
  REJECTED: "We couldn't verify that selfie. Please try again in good light, facing the camera.",
} as const;

export default async function ProfilePage({ searchParams }: { searchParams: SearchParams }) {
  const user = await requireUser();
  const sp = await searchParams;
  const score = reliabilityScore(user.attended, user.noShows);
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
        <Notice message="Welcome to spark. Verify your selfie and add a photo and bio, then find your first event." />
      )}
      {param(sp, "saved") && <Notice message="Profile saved." />}

      <div className="grid gap-6 md:grid-cols-[1fr_16rem]">
        <Card>
          <CardHeader>
            <CardTitle>About you</CardTitle>
            <CardDescription>
              Only people who were at the same event as you can see your profile.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form action={updateProfile} className="grid gap-5">
              <FormError message={param(sp, "error")} />
              <div className="grid gap-3 sm:grid-cols-2">
                <Field id="name" label="First name">
                  <Input id="name" name="name" defaultValue={user.name} required maxLength={40} />
                </Field>
                <Field id="city" label="City">
                  <Input id="city" name="city" defaultValue={user.city} required maxLength={60} />
                </Field>
              </div>
              <Field id="photoUrl" label="Photo link" hint="A link to a photo of you, starting with https://. Photo uploads are coming later.">
                <Input id="photoUrl" name="photoUrl" type="url" defaultValue={user.photoUrl ?? ""} placeholder="https://" />
              </Field>
              <Field id="bio" label="Bio">
                <Textarea id="bio" name="bio" defaultValue={user.bio} maxLength={500} rows={4} placeholder="What do you love doing on a weeknight?" />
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
              <CardTitle>Reliability</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <p className="font-display text-3xl">{Math.round(score * 100)}%</p>
              <p className="text-muted-foreground">
                {user.attended} attended, {user.noShows} missed. People who show up
                get first pick of spots.
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
