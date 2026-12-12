import type { Metadata } from "next";
import { Big_Shoulders, Instrument_Sans } from "next/font/google";
import Link from "next/link";
import { currentUser } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { logout } from "./(auth)/actions";
import "./globals.css";

const display = Big_Shoulders({ subsets: ["latin"], variable: "--font-display-face" });
const body = Instrument_Sans({ subsets: ["latin"], variable: "--font-body" });

export const metadata: Metadata = {
  title: "spark: go to the rave, leave with a spark",
  description: "Small crews of singles going to underground raves and club nights together. Private sparks afterward. No swiping.",
};

const navLink = "rounded-md px-2 py-1 text-muted-foreground hover:text-foreground";

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const user = await currentUser();
  return (
    <html lang="en" className={`${display.variable} ${body.variable}`}>
      <body className="min-h-screen">
        <header className="border-b bg-background/90 backdrop-blur">
          <nav className="mx-auto flex max-w-4xl flex-wrap items-center gap-x-2 gap-y-1 px-4 py-3 text-sm">
            <Link href="/" className="wordmark mr-3 pr-1 font-display text-3xl font-extrabold">
              spark
            </Link>
            {user ? (
              <>
                <Link href="/events" className={navLink}>Raves &amp; clubs</Link>
                <Link href="/matches" className={navLink}>Matches</Link>
                <Link href="/profile" className={navLink}>Profile</Link>
                {user.role === "ADMIN" && <Link href="/admin" className={navLink}>Admin</Link>}
                <form action={logout} className="ml-auto">
                  <Button variant="ghost" size="sm">Log out</Button>
                </form>
              </>
            ) : (
              <div className="ml-auto flex gap-2">
                <Button asChild variant="ghost" size="sm"><Link href="/login">Log in</Link></Button>
                <Button asChild size="sm"><Link href="/signup">Join</Link></Button>
              </div>
            )}
          </nav>
        </header>
        <main className="mx-auto max-w-4xl px-4 py-8">{children}</main>
      </body>
    </html>
  );
}
