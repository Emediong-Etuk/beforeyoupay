import { defineConfig } from "vitest/config";
import path from "node:path";

const alias = {
  "@": path.resolve(import.meta.dirname, "src"),
  "server-only": path.resolve(import.meta.dirname, "tests/server-only-stub.ts"),
};

export default defineConfig({
  resolve: { alias },
  test: {
    projects: [
      { resolve: { alias }, test: { name: "unit", include: ["tests/unit/**/*.test.ts"] } },
      {
        resolve: { alias },
        test: {
          name: "integration",
          include: ["tests/integration/**/*.test.ts"],
          fileParallelism: false,
          testTimeout: 20_000,
          env: {
            DATABASE_URL: process.env.TEST_DATABASE_URL ?? "postgres://byp:byp@localhost:5432/byp_test",
            SESSION_SECRET: "integration-test-secret-integration-test",
            LOG_LEVEL: "silent",
          },
        },
      },
      { resolve: { alias }, test: { name: "live", include: ["tests/live/**/*.test.ts"], testTimeout: 180_000 } },
      { resolve: { alias }, test: { name: "eval", include: ["tests/eval/**/*.test.ts"] } },
    ],
  },
});
