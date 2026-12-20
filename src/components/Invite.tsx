import Link from "next/link";
import { formatPrice } from "@/lib/format";

/** The guest-list invitation card used for every event. */
export function Invite({
  href,
  title,
  category,
  venue,
  city,
  startsAt,
  timeZone,
  priceCents,
  secret = false,
  footer,
}: {
  href: string;
  title: string;
  category: string;
  venue: string;
  city: string;
  startsAt: Date;
  timeZone: string;
  priceCents: number | null;
  secret?: boolean;
  footer?: React.ReactNode;
}) {
  // Always the night's own local time, wherever the member is.
  const local = (o: Intl.DateTimeFormatOptions) => startsAt.toLocaleString("en-US", { timeZone, ...o });
  const weekday = local({ weekday: "long" });
  const month = local({ month: "long" });
  const day = local({ day: "numeric" });
  const time = local({ hour: "numeric", minute: "2-digit" });
  return (
    <Link href={href} className="invite focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none">
      <div className="invite-inner">
        <div className="invite-date">
          <span className="text-xs">{weekday}</span>
          <span className="font-display text-4xl leading-none">{day}</span>
          <span className="text-xs">{month}</span>
        </div>
        <div className="min-w-0 space-y-1">
          <p className="text-xs text-muted-foreground">
            {city} · {category}
            {secret && <span className="text-spark"> · Secret location</span>}
          </p>
          <p className="font-display text-2xl leading-tight">{title}</p>
          <p className="text-sm text-muted-foreground">
            {venue}, {time} · {priceCents === null ? "Tickets on sale" : priceCents === 0 ? "Free entry" : `${formatPrice(priceCents)} ticket`}
          </p>
          {footer && <div className="pt-1 text-sm">{footer}</div>}
        </div>
      </div>
    </Link>
  );
}
