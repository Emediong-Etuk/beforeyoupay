import { expect, test } from "vitest";
import { OFFICIAL_SN13_ORIGIN } from "@/lib/env";
import { Sn13Client } from "@/lib/sn13/client";
import type { Sn13Query } from "@/lib/sn13/types";

// Real requests to SN13. They use credits, so they run only through `npm run test:live`.
const apiKey = process.env.MACROCOSMOS_API_KEY ?? "";
process.env.DATABASE_URL ??= "postgres://unused";
process.env.SESSION_SECRET ??= "live-test-secret-live-test-secret-live";
const client = new Sn13Client({ apiKey, baseUrl: OFFICIAL_SN13_ORIGIN, timeoutMs: 150_000 });
const query = (extra: Partial<Sn13Query>): Sn13Query => ({
  source: "x", keywords: ["Jumia"], keywordMode: "any", limit: 10,
  startDate: new Date(Date.now() - 30 * 864e5).toISOString(), endDate: new Date().toISOString(), ...extra,
});

test("a key is set", () => expect(apiKey, "Set MACROCOSMOS_API_KEY to run the live tests").not.toBe(""));

test.runIf(apiKey)("X: a well-known shop returns posts that parse", async () => {
  const result = await client.search(query({}));
  expect(result.httpStatus).toBe(200);
  expect(result.records.length).toBeGreaterThan(0);
  expect(result.rejected).toBe(0);
  for (const r of result.records) {
    expect(r.url).toMatch(/^https:\/\/x\.com\/i\/status\/\d+$/);
    expect(Number.isNaN(Date.parse(r.publishedAt ?? ""))).toBe(false);
  }
});

test.runIf(apiKey)("Reddit: the query is accepted", async () => {
  const result = await client.search(query({ source: "reddit", keywords: ["r/all", "Jumia"], keywordMode: "all" }));
  expect(result.httpStatus).toBe(200);
  for (const r of result.records) expect(r.url).toMatch(/^https:\/\/(www\.)?reddit\.com\//);
});

test("a wrong key is reported as an authentication problem", async () => {
  const bad = new Sn13Client({ apiKey: "invalid", baseUrl: OFFICIAL_SN13_ORIGIN, timeoutMs: 30_000 });
  await expect(bad.search(query({ limit: 1 }))).rejects.toMatchObject({ code: "auth" });
});
