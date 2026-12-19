import { execSync } from "node:child_process";

const TEST_DB =
  process.env.TEST_DATABASE_URL ??
  "postgresql://tavo@127.0.0.1:5433/tavo_test?schema=public";

/** Pushes the Prisma schema onto the dedicated test database (once). */
export default function globalSetup(): void {
  execSync("npx prisma db push --skip-generate --force-reset", {
    env: { ...process.env, DATABASE_URL: TEST_DB },
    stdio: "inherit",
  });
}
