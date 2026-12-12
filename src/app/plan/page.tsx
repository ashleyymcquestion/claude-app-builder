import { FormError, Notice } from "@/components/FormError";
import { Button } from "@/components/ui/button";
import { requireUser } from "@/lib/auth";
import { paymentProvider } from "@/lib/billing";
import { formatPrice, formatWhen } from "@/lib/format";
import { param, type SearchParams } from "@/lib/forms";
import {
  EXTRA_TIME_HOURS,
  FREE_SPARKS_PER_NIGHT,
  hasUnlimited,
  PRICES,
  SPARK_WINDOW_HOURS,
  UNLIMITED_WINDOW_HOURS,
} from "@/lib/rules";
import { manageBillingAction, startCheckoutAction } from "../billing/actions";

export default async function PlanPage({ searchParams }: { searchParams: SearchParams }) {
  const user = await requireUser();
  const sp = await searchParams;
  const unlimited = hasUnlimited(user.unlimitedUntil);
  const provider = paymentProvider();
  const subscribed = provider?.name === "stripe" && !!user.stripeSubscriptionId;

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <header className="space-y-2">
        <h1 className="text-5xl leading-none">Your plan</h1>
        <p className="text-muted-foreground">
          Going out, checking in and chatting with your matches are always free.
          Paying only changes how many sparks you send and how long you have.
        </p>
      </header>

      <FormError message={param(sp, "error")} />
      {param(sp, "paid") && <Notice message="You're unlimited. Go spark someone." />}

      <div className="grid gap-4 sm:grid-cols-2">
        <section className="space-y-4 rounded-md border bg-card p-6" aria-labelledby="free">
          <div>
            <h2 id="free" className="text-3xl">Free</h2>
            <p className="text-muted-foreground">$0</p>
          </div>
          <ul className="space-y-2 text-sm">
            <li>{FREE_SPARKS_PER_NIGHT} sparks per night</li>
            <li>{SPARK_WINDOW_HOURS} hours after a night to send them</li>
            <li>
              {formatPrice(PRICES.EXTRA_TIME.cents)} for {EXTRA_TIME_HOURS} more hours on any night
            </li>
          </ul>
          {!unlimited && <p className="text-sm text-muted-foreground">Your plan now.</p>}
        </section>

        <section className="space-y-4 rounded-md border border-spark/60 bg-spark/5 p-6" aria-labelledby="unlimited">
          <div>
            <h2 id="unlimited" className="text-3xl text-spark">Unlimited</h2>
            <p className="text-muted-foreground">{formatPrice(PRICES.UNLIMITED_MONTH.cents)} a month</p>
          </div>
          <ul className="space-y-2 text-sm">
            <li>Unlimited sparks every night</li>
            <li>{UNLIMITED_WINDOW_HOURS} hours after a night to send them</li>
            <li>{provider?.name === "stripe" ? "Renews monthly. Cancel any time." : "One month at a time."}</li>
          </ul>
          {unlimited ? (
            <div className="space-y-3 text-sm">
              <p>
                You&apos;re unlimited until {formatWhen(user.unlimitedUntil!)}
                {subscribed ? ", then it renews." : "."}
              </p>
              {subscribed ? (
                <form action={manageBillingAction}>
                  <Button variant="outline">Manage or cancel</Button>
                </form>
              ) : (
                provider && (
                  <form action={startCheckoutAction}>
                    <input type="hidden" name="kind" value="UNLIMITED_MONTH" />
                    <Button variant="outline">Add another month</Button>
                  </form>
                )
              )}
            </div>
          ) : provider ? (
            <form action={startCheckoutAction}>
              <input type="hidden" name="kind" value="UNLIMITED_MONTH" />
              <Button className="bg-spark text-spark-foreground hover:bg-spark/90">
                Go unlimited for {formatPrice(PRICES.UNLIMITED_MONTH.cents)}
              </Button>
            </form>
          ) : (
            <p className="text-sm text-muted-foreground">Payments are coming soon.</p>
          )}
        </section>
      </div>

      <p className="text-sm text-muted-foreground">
        A spark is never shown to the other person unless they spark you back,
        on any plan.
      </p>
    </div>
  );
}
