// Import real club nights from Ticketmaster: `npm run import:events`.
// Run it daily (for example from cron) to keep listings fresh.
import { importTicketmaster } from "../src/lib/ticketmaster";
import { prisma } from "../src/lib/db";

importTicketmaster()
  .then((results) => {
    for (const r of results) {
      console.log(`${r.city}: ${r.error ? `failed: ${r.error}` : `${r.added} added, ${r.updated} updated, ${r.skipped} skipped`}`);
    }
    if (results.some((r) => r.error)) process.exitCode = 1;
  })
  .catch((e) => {
    console.error(e.message);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
