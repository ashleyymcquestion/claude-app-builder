import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { Button } from "@/components/ui/button";

const steps = [
  ["Get verified", "A quick selfie check, so everyone in your crew is a real person."],
  ["Pick a night", "Underground raves, warehouse parties, Hollywood club nights. Each one has a crew of 6 to 12 singles, balanced by who's looking for whom."],
  ["Get the meet spot", "The crew meets up before doors and goes in together. For secret raves, the address and meet spot drop 24 hours before."],
  ["Spark after the last set", "For 24 hours, spark anyone you clicked with. If they spark you too, a chat opens. If not, nobody ever knows."],
];

/** A sample rave, so the first thing people see is the product itself. */
function SampleShow() {
  return (
    <div className="invite mx-auto max-w-md text-left" aria-hidden="true">
      <div className="invite-inner">
        <div className="invite-date">
          <span className="text-xs">Saturday</span>
          <span className="font-display text-4xl leading-none">14</span>
          <span className="text-xs">February</span>
        </div>
        <div className="space-y-1">
          <p className="text-xs text-muted-foreground">Techno</p>
          <p className="font-display text-2xl leading-tight">Halcyon Assembly, all-night set</p>
          <p className="text-sm text-muted-foreground">Warehouse, Arts District, doors 10 pm · $30 ticket</p>
          <p className="text-sm text-spark">Secret location: drops to the crew 24 hours before</p>
          <p className="pt-1 text-sm text-primary">4 of 10 spots left in the crew</p>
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
          <h1 className="mx-auto max-w-2xl text-5xl leading-[1.05] sm:text-6xl">
            Go to the rave. Leave with a spark.
          </h1>
          <p className="mx-auto max-w-lg text-lg text-muted-foreground">
            Join a small crew of singles heading to an underground rave or a
            club night. No swiping: you only match with people you&apos;ve met on the dance floor.
          </p>
        </div>
        <div className="flex justify-center gap-3">
          <Button asChild size="lg"><Link href="/signup">Find a rave</Link></Button>
          <Button asChild size="lg" variant="outline"><Link href="/login">Log in</Link></Button>
        </div>
        <SampleShow />
      </section>
      <section aria-labelledby="how" className="space-y-6">
        <h2 id="how" className="text-2xl">How it works</h2>
        <ol className="grid gap-x-10 gap-y-6 sm:grid-cols-2">
          {steps.map(([title, body], i) => (
            <li key={title} className="flex gap-4">
              <span className="font-display text-3xl text-spark">{i + 1}</span>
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
