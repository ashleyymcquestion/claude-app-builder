import Link from "next/link";
import { formatPrice } from "@/lib/format";

/** The guest-list invitation card used for every event. */
export function Invite({
  href,
  title,
  category,
  venue,
  startsAt,
  priceCents,
  secret = false,
  footer,
}: {
  href: string;
  title: string;
  category: string;
  venue: string;
  startsAt: Date;
  priceCents: number;
  secret?: boolean;
  footer?: React.ReactNode;
}) {
  const weekday = startsAt.toLocaleDateString("en-US", { weekday: "long" });
  const month = startsAt.toLocaleDateString("en-US", { month: "long" });
  const time = startsAt.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  return (
    <Link href={href} className="invite focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none">
      <div className="invite-inner">
        <div className="invite-date">
          <span className="text-xs">{weekday}</span>
          <span className="font-display text-4xl leading-none">{startsAt.getDate()}</span>
          <span className="text-xs">{month}</span>
        </div>
        <div className="min-w-0 space-y-1">
          <p className="text-xs text-muted-foreground">
            {category}
            {secret && <span className="text-spark"> · Secret location</span>}
          </p>
          <p className="font-display text-2xl leading-tight">{title}</p>
          <p className="text-sm text-muted-foreground">
            {venue}, {time} · {priceCents === 0 ? "Free entry" : `${formatPrice(priceCents)} ticket`}
          </p>
          {footer && <div className="pt-1 text-sm">{footer}</div>}
        </div>
      </div>
    </Link>
  );
}
