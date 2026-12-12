import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { Button } from "@/components/ui/button";

const steps = [
  ["Get verified", "A quick selfie check, so every person at every event is real."],
  ["Get on the list", "Small groups of 6 to 12: a supper club, a wine tasting, a Thursday 5K, a bouldering night."],
  ["Show up", "A public place, a small group, an activity to talk about."],
  ["Spark, privately", "For 24 hours afterward, spark anyone you clicked with. If they spark you too, a chat opens. If not, nobody ever knows."],
];

/** A sample invitation, so the first thing people see is the product itself. */
function SampleInvite() {
  return (
    <div className="invite mx-auto max-w-md text-left" aria-hidden="true">
      <div className="invite-inner">
        <div className="invite-date">
          <span className="text-xs">Thursday</span>
          <span className="font-display text-4xl leading-none">14</span>
          <span className="text-xs">January</span>
        </div>
        <div className="space-y-1">
          <p className="font-display text-xl">Natural wine and a blind tasting</p>
          <p className="text-sm text-muted-foreground">The back room at Juniper, 7:30 pm</p>
          <p className="pt-1 text-sm text-primary">4 of 10 places left on the list</p>
        </div>
      </div>
    </div>
  );
}

export default async function Home() {
  if (await currentUser()) redirect("/events");
  return (
    <div className="space-y-16 py-4">
      <section className="space-y-8 text-center">
        <div className="space-y-4">
          <h1 className="mx-auto max-w-2xl text-5xl leading-[1.05] font-medium sm:text-6xl">
            Meet people by doing things together.
          </h1>
          <p className="mx-auto max-w-lg text-lg text-muted-foreground">
            No swiping and no feed of strangers. Join a small group event, and
            only match with people you&apos;ve met in person.
          </p>
        </div>
        <div className="flex justify-center gap-3">
          <Button asChild size="lg"><Link href="/signup">Find an event</Link></Button>
          <Button asChild size="lg" variant="outline"><Link href="/login">Log in</Link></Button>
        </div>
        <SampleInvite />
      </section>
      <section aria-labelledby="how" className="space-y-6">
        <h2 id="how" className="text-2xl font-semibold">How it works</h2>
        <ol className="grid gap-x-10 gap-y-6 sm:grid-cols-2">
          {steps.map(([title, body], i) => (
            <li key={title} className="flex gap-4">
              <span className="font-display text-3xl italic text-primary">{i + 1}</span>
              <div>
                <h3 className="font-semibold">{title}</h3>
                <p className="text-muted-foreground">{body}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
