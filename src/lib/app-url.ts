import "server-only";
import { headers } from "next/headers";

/**
 * The site's public address, for links in emails and Stripe returns.
 * Production must set APP_URL: building links from the request's Host header
 * would let anyone who can fake that header point a reset link at their own
 * site. Development falls back to the request's host.
 */
export async function appUrl() {
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/$/, "");
  if (process.env.NODE_ENV === "production") throw new Error("Set APP_URL to the site's public address.");
  const h = await headers();
  return `http://${h.get("host") ?? "localhost:3000"}`;
}
