import "server-only";
import { z } from "zod";

export const OFFICIAL_SN13_ORIGIN = "https://constellation.api.cloud.macrocosmos.ai";
export const OFFICIAL_CHUTES_ORIGIN = "https://llm.chutes.ai";

const int = (fallback: number, min: number, max: number) =>
  z.preprocess((v) => (v === "" || v === undefined ? fallback : v), z.coerce.number().int().min(min).max(max));
const text = z.preprocess((v) => (v === "" ? undefined : v), z.string().trim().optional());

const schema = z.object({
  DATABASE_URL: z.string().min(1),
  DATABASE_SSL: z.preprocess((v) => v || "disable", z.enum(["disable", "require"])),
  SESSION_SECRET: z.string().min(32, "SESSION_SECRET must be at least 32 characters"),
  MACROCOSMOS_API_KEY: text,
  // Tests point this at a local stub. Reports generated that way are labelled as test data.
  SN13_BASE_URL: z.preprocess((v) => v || OFFICIAL_SN13_ORIGIN, z.url()),
  CHUTES_API_KEY: text,
  CHUTES_BASE_URL: z.preprocess((v) => v || OFFICIAL_CHUTES_ORIGIN, z.url()),
  CHUTES_MODELS: z.preprocess((v) => v || "qwen4-35b-a3b,gemma-4-26b-a4b-it", z.string()),
  CHUTES_TIMEOUT_MS: int(25_000, 500, 60_000),
  CHUTES_DAILY_REQUEST_BUDGET: int(600, 0, 100_000),
  APP_ORIGIN: text,
  CLIENT_IP_HEADER: text,
  SN13_MAX_QUERIES: int(11, 2, 16),
  SN13_RECORDS_PER_QUERY: int(15, 5, 200),
  SN13_WIDE_RECORDS: int(40, 5, 200),
  SN13_TIMEOUT_MS: int(48_000, 500, 180_000),
  SN13_CONCURRENCY: int(11, 1, 16),
  SN13_DAILY_REQUEST_BUDGET: int(600, 0, 100_000),
  SN13_USD_PER_1K_RECORDS: z.preprocess((v) => (v === "" || v === undefined ? 0.15 : v), z.coerce.number().min(0)),
  GUEST_SEARCHES_PER_HOUR: int(6, 1, 1000),
  CACHE_TTL_HOURS: int(6, 0, 72),
  RETENTION_DAYS: int(30, 1, 365),
  MONITOR_TOKEN: text,
  SHOWCASE_REPORT_ID: z.preprocess((v) => v || undefined, z.uuid().optional()),
});

export type Env = z.infer<typeof schema>;
let cached: Env | undefined;

export function env(): Env {
  if (!cached) {
    const parsed = schema.safeParse(process.env);
    if (!parsed.success) {
      // Names and messages only, never values.
      const issues = parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ");
      throw new Error(`Invalid environment: ${issues}`);
    }
    cached = parsed.data;
  }
  return cached;
}

export function resetEnvForTests() {
  cached = undefined;
}

export const isOfficialProvider = () => new URL(env().SN13_BASE_URL).origin === OFFICIAL_SN13_ORIGIN;
