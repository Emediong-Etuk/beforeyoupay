import { defineConfig, devices } from "@playwright/test";

const PORT = 3100;
const STUB = 4013;
const base = {
  DATABASE_URL: process.env.E2E_DATABASE_URL ?? "postgres://byp:byp@localhost:5432/byp_e2e",
  SESSION_SECRET: "e2e-secret-e2e-secret-e2e-secret-e2e",
  ALLOW_INSECURE_COOKIE: "1",
  SN13_TIMEOUT_MS: "5000",
  MONITOR_TOKEN: "e2e-monitor-token",
  CACHE_TTL_HOURS: "0",
};
const app = (port: number, extra: Record<string, string>) => ({
  command: `npm run start -- -p ${port}`,
  url: `http://localhost:${port}/api/health`,
  env: { ...base, APP_ORIGIN: `http://localhost:${port}`, ...extra },
  reuseExistingServer: false,
});

// Runs the production build against a local SN13 stub. Run `npm run build` first.
export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: true,
  workers: 4,
  forbidOnly: Boolean(process.env.CI),
  reporter: [["list"]],
  use: { baseURL: `http://localhost:${PORT}` },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile", use: { ...devices["Pixel 7"] }, grep: /@mobile/ },
  ],
  webServer: [
    { command: "node tests/fixtures/stub-server.ts", url: `http://127.0.0.1:${STUB}`, env: { STUB_PORT: String(STUB) }, reuseExistingServer: false },
    app(PORT, { SN13_BASE_URL: `http://127.0.0.1:${STUB}`, MACROCOSMOS_API_KEY: "stub-key", CHUTES_BASE_URL: `http://127.0.0.1:${STUB}`, CHUTES_API_KEY: "stub-chutes-key", GUEST_SEARCHES_PER_HOUR: "1000", SN13_DAILY_REQUEST_BUDGET: "100000" }),
    // No key, and a limit of one search an hour.
    app(PORT + 1, { MACROCOSMOS_API_KEY: "", CHUTES_API_KEY: "", GUEST_SEARCHES_PER_HOUR: "1" }),
  ],
});
