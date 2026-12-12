import { redirect } from "next/navigation";
import type { ZodError } from "zod";

/** Redirect back to `path` with a message shown by <FormError>. */
export function fail(path: string, message: string): never {
  const sep = path.includes("?") ? "&" : "?";
  redirect(`${path}${sep}error=${encodeURIComponent(message)}`);
}

export function firstIssue(err: ZodError) {
  return err.issues[0]?.message ?? "Please check the form and try again.";
}

export type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export function param(sp: Record<string, string | string[] | undefined>, key: string) {
  const v = sp[key];
  return Array.isArray(v) ? v[0] : v;
}
