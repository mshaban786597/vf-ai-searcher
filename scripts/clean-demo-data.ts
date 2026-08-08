/**
 * Clean all demo/seed data from the database.
 * Keeps only: User + Agency (needed for login) — removes every business row.
 * Usage: npx tsx scripts/clean-demo-data.ts
 */
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const tables = [
    "activityLog",
    "integration",
    "reportSection",
    "report",
    "task",
    "competitor",
    "contentBrief",
    "contentItem",
    "aIVisibilityResult",
    "aIVisibilityTest",
    "keyword",
    "project",
  ] as const;

  let total = 0;
  for (const t of tables) {
    // @ts-expect-error dynamic model access
    const { count } = await prisma[t].deleteMany({});
    total += count;
    console.log(`  ${t}: removed ${count}`);
  }

  const users = await prisma.user.count();
  const agencies = await prisma.agency.count();
  console.log(`\nDone. Removed ${total} demo rows.`);
  console.log(`Kept: ${users} user(s), ${agencies} agency (auth shell only).`);
  console.log("The app now shows empty states — add your real websites/projects.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
