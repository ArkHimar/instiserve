import { db } from "@/lib/db";

/** Wipes every table between tests (referenced tables included). */
export async function resetDatabase(): Promise<void> {
  const tables = [
    '"Session"',
    '"TavoItem"',
    '"ListShare"',
    '"PasswordResetToken"',
    '"TavoList"',
    '"User"',
  ];
  await db.$executeRawUnsafe(`TRUNCATE ${tables.join(", ")} RESTART IDENTITY CASCADE`);
}
