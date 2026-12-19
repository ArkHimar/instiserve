import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(__dirname),
    },
  },
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
    // Integration suites share one disposable schema and truncate it between
    // cases. Keep test files serial so one suite cannot erase another suite's
    // fixtures while it is still using them.
    fileParallelism: false,
    // Integration tests run against a dedicated PostgreSQL database.
    env: {
      DATABASE_URL:
        process.env.TEST_DATABASE_URL ??
        "postgresql://tavo@127.0.0.1:5433/tavo_test?schema=public",
      NODE_ENV: "test",
    },
    globalSetup: ["tests/global-setup.ts"],
    testTimeout: 20_000,
    hookTimeout: 30_000,
  },
});
