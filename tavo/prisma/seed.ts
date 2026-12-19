/**
 * Seeds the judge/demo account plus a collaborator so sharing can be
 * verified straight away.
 *
 *   npm run db:seed
 *
 * Demo account:  demo@tavo.app / TavoDemo!2026
 * Also seeds a local-only collaborator for sharing tests.
 *
 * Re-running the seed replaces any existing demo/casey data (clean slate).
 */
import { PrismaClient } from "@prisma/client";
import { hash } from "@node-rs/argon2";
import { randomBytes } from "node:crypto";
import { wallPartsInTz, zonedToUtc } from "../lib/dates";

const db = new PrismaClient();
const TZ = "Africa/Lagos"; // demo account's configured timezone
const PASSWORD = "TavoDemo!2026";
const CASEY_EMAIL = "casey@tavo.test";

const now = new Date();

/** Wall-clock time `dayOffset` days from today at `hour:minute` (demo TZ). */
function at(dayOffset: number, hour: number, minute = 0): Date {
  const target = new Date(now.getTime() + dayOffset * 86_400_000);
  const p = wallPartsInTz(target, TZ);
  return zonedToUtc(p.year, p.month, p.day, hour, minute, 0, TZ);
}

function daysAgoAt(days: number, hour: number, minute = 0): Date {
  return at(-days, hour, minute);
}

type ItemSeed = {
  title: string;
  description?: string;
  priority?: string;
  dueAt?: Date | null;
  status?: "OPEN" | "DONE";
  completedAt?: Date | null;
};

async function main() {
  const passwordOptions = {
    memoryCost: 19_456,
    timeCost: 2,
    parallelism: 1,
  };
  const passwordHash = await hash(PASSWORD, passwordOptions);
  const collaboratorHash = await hash(process.env.TAVO_TEST_COLLABORATOR_PASSWORD ?? randomBytes(24).toString("base64url"), passwordOptions);

  // Clean re-run: replace previous demo data entirely.
  for (const email of ["demo@tavo.app", CASEY_EMAIL]) {
    const existing = await db.user.findUnique({ where: { email } });
    if (existing) await db.user.delete({ where: { id: existing.id } });
  }

  const demo = await db.user.create({
    data: {
      email: "demo@tavo.app",
      name: "Ada Obi",
      passwordHash,
      timezone: TZ,
      theme: "system",
      weeklyDigest: true,
    },
  });

  const casey = await db.user.create({
    data: {
      email: CASEY_EMAIL,
      name: "Casey Mensah",
      passwordHash: collaboratorHash,
      timezone: "UTC",
    },
  });

  const seedList = async (
    ownerId: string,
    meta: { id?: string; name: string; description: string; color: string; icon: string },
    position: number,
    items: ItemSeed[],
  ) => {
    const list = await db.tavoList.create({
      data: { ownerId, position, ...meta },
    });
    let i = 0;
    for (const item of items) {
      await db.tavoItem.create({
        data: {
          listId: list.id,
          userId: ownerId,
          title: item.title,
          description: item.description ?? null,
          priority: item.priority ?? "MEDIUM",
          dueAt: item.dueAt ?? null,
          status: item.status ?? "OPEN",
          completedAt: item.completedAt ?? null,
          position: (++i) * 1000,
        },
      });
    }
    return list;
  };

  /* ------------------------------------------------ demo's own lists */

  const work = await seedList(
    demo.id,
    {
      id: "cmxrm2c1k0003nzp1bubr5gh2",
      name: "Work priorities",
      description: "The handful of things that actually move the needle this week.",
      color: "indigo",
      icon: "work",
    },
    1000,
    [
      {
        title: "Ship the Tavo landing copy",
        description: "Final pass on the hero, features and CTA sections.",
        priority: "URGENT",
        dueAt: at(0, 17, 0),
      },
      {
        title: "Review Q4 budget draft",
        priority: "HIGH",
        dueAt: at(-1, 12, 0),
      },
      {
        title: "Update onboarding checklist",
        description: "Add the new verification step from last sprint's retro.",
        priority: "MEDIUM",
        dueAt: null,
      },
      {
        title: "Book meeting room for retro",
        priority: "LOW",
        dueAt: at(2, 10, 0),
      },
      {
        title: "Reply to design feedback",
        priority: "MEDIUM",
        status: "DONE",
        completedAt: daysAgoAt(1, 15, 30),
        dueAt: at(-1, 14, 0),
      },
      {
        title: "Prepare standup notes",
        priority: "LOW",
        status: "DONE",
        completedAt: at(0, 8, 45),
        dueAt: at(0, 9, 0),
      },
    ],
  );

  await seedList(
    demo.id,
    {
      name: "Personal errands",
      description: "Life admin — short, specific, easy to clear.",
      color: "emerald",
      icon: "shop",
    },
    2000,
    [
      {
        title: "Buy groceries for the week",
        priority: "MEDIUM",
        dueAt: at(0, 23, 59),
      },
      {
        title: "Drop off dry cleaning",
        priority: "LOW",
        dueAt: at(-3, 18, 0),
      },
      {
        title: "Renew NIN slip",
        description: "Bring the old slip and a passport photo.",
        priority: "HIGH",
        dueAt: at(5, 12, 0),
      },
      {
        title: "Call the plumber about the sink",
        priority: "HIGH",
        status: "DONE",
        completedAt: daysAgoAt(1, 11, 15),
        dueAt: at(-1, 10, 0),
      },
    ],
  );

  await seedList(
    demo.id,
    {
      name: "Study plan",
      description: "Distributed systems course — weekly rhythm.",
      color: "violet",
      icon: "study",
    },
    3000,
    [
      {
        title: "Read chapter 4 — Distributed systems",
        description: "Consensus and replication sections only.",
        priority: "HIGH",
        dueAt: at(1, 19, 0),
      },
      {
        title: "Finish problem set 3",
        priority: "URGENT",
        dueAt: at(-2, 23, 59),
      },
      {
        title: "Revise spaced repetition deck",
        priority: "MEDIUM",
        dueAt: at(3, 20, 0),
      },
      {
        title: "Watch DB indexing talk",
        priority: "LOW",
        dueAt: null,
      },
      {
        title: "Summarise lecture notes into flashcards",
        priority: "MEDIUM",
        status: "DONE",
        completedAt: at(0, 12, 10),
        dueAt: at(0, 13, 0),
      },
    ],
  );

  /* --------------------------------------- sharing (both directions) */

  // Casey owns a list, invites Ada as an EDITOR (already accepted).
  const offsite = await seedList(
    casey.id,
    {
      id: "cmxrm2c3n0013nzp101bsh3cp",
      name: "Team offsite checklist",
      description: "Shared by Casey — Ada can add and edit tasks here.",
      color: "sky",
      icon: "travel",
    },
    1000,
    [
      { title: "Confirm venue capacity", priority: "HIGH", dueAt: at(4, 12, 0) },
      { title: "Collect dietary requirements", priority: "MEDIUM", dueAt: at(6, 17, 0) },
      { title: "Print name tags", priority: "LOW", dueAt: null },
      { title: "Book the van", priority: "URGENT", status: "DONE", completedAt: daysAgoAt(2, 9, 0) },
    ],
  );
  await db.listShare.create({
    data: {
      listId: offsite.id,
      userId: demo.id,
      permission: "EDIT",
      acceptedAt: daysAgoAt(2, 10, 0),
    },
  });

  // Ada shares her work list with Casey (VIEW) — shows owner-side management.
  await db.listShare.create({
    data: {
      listId: work.id,
      userId: casey.id,
      permission: "VIEW",
      acceptedAt: daysAgoAt(1, 16, 0),
    },
  });

  // A PENDING invitation waiting for Ada to accept (Shared with me page).
  const bookClub = await seedList(
    casey.id,
    {
      id: "cmxrm2c4n001hnzp19qhrkafl",
      name: "Book club picks",
      description: "Waiting for Ada to accept this invitation.",
      color: "rose",
      icon: "list",
    },
    2000,
    [
      { title: "Vote on the March novel", priority: "MEDIUM", dueAt: at(7, 20, 0) },
      { title: "Order copies for three members", priority: "LOW", dueAt: null },
    ],
  );
  await db.listShare.create({
    data: {
      listId: bookClub.id,
      userId: demo.id,
      permission: "VIEW",
      acceptedAt: null,
    },
  });

  const totals = await db.tavoItem.count();
  console.log("Seed complete.");
  console.log(`  Demo account:    demo@tavo.app / ${PASSWORD}`);
  console.log(`  Fixture collaborator: ${CASEY_EMAIL}`);
  console.log(`  Lists: 4 for demo, 2 for casey · ${totals} tasks in database`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(async () => {
    await db.$disconnect();
  });
