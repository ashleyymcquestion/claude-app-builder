import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { Notice } from "@/components/FormError";
import { formatPrice } from "@/lib/format";
import { param, type SearchParams } from "@/lib/forms";
import { FREE_SPARKS_PER_NIGHT, PRICES, SPARK_WINDOW_HOURS, UNLIMITED_WINDOW_HOURS } from "@/lib/rules";
import { Button } from "@/components/ui/button";

const steps = [
  ["Get verified", "A quick selfie check, so everyone you meet is a real person."],
  ["Pick a night", "Underground raves, warehouse parties and club nights from Los Angeles to San Diego. See how many singles are going, get your ticket, tap I'm going."],
  ["Check in when you get there", "Meet other singles at the meet spot before doors, then tap I'm here. For secret raves, the address and meet spot drop 24 hours before."],
  ["Spark after the last set", "Spark up to 3 people you clicked with. If they spark you too, a chat opens. If not, nobody ever knows."],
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
          <p className="text-sm text-spark">Secret location: drops to everyone going 24 hours before</p>
          <p className="pt-1 text-sm text-primary">38 singles going</p>
        </div>
      </div>
    </div>
  );
}

export default async function Home({ searchParams }: { searchParams: SearchParams }) {
  if (await currentUser()) redirect("/events");
  const sp = await searchParams;
  return (
    <div className="space-y-16 py-4">
      {param(sp, "deleted") && <Notice message="Your account and all your data have been deleted." />}
      <section className="space-y-8 text-center">
        <div className="space-y-4">
          <h1 className="mx-auto max-w-2xl text-5xl leading-[1.05] sm:text-6xl">
            Go to the rave. Leave with a spark.
          </h1>
          <p className="mx-auto max-w-lg text-lg text-muted-foreground">
            See which singles are going to an underground rave or a club night,
            then go. No swiping: you only match with people you&apos;ve met on the dance floor.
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
      <section aria-labelledby="pricing" className="space-y-4 border-t pt-10">
        <h2 id="pricing" className="text-2xl">Free to go out</h2>
        <p className="max-w-2xl text-muted-foreground">
          Going, checking in and chatting with matches are free, with {FREE_SPARKS_PER_NIGHT} sparks a
          night and {SPARK_WINDOW_HOURS} hours to send them. Need longer? {formatPrice(PRICES.EXTRA_TIME.cents)} adds
          24 hours to any night. Or go unlimited for {formatPrice(PRICES.UNLIMITED_MONTH.cents)} a month: as many
          sparks as you like and {UNLIMITED_WINDOW_HOURS} hours after every night.
        </p>
      </section>
    </div>
  );
}
