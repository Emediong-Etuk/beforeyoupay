import { readFile } from "node:fs/promises";
import type { Server } from "node:http";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { sha256 } from "@/lib/crypto";
import { db } from "@/lib/db";
import { resetEnvForTests } from "@/lib/env";
import { consume } from "@/lib/rate-limit";
import { addMatchFeedback, deleteReport, getMetrics, getReport, setShared } from "@/lib/reports";
import { createSearch, getSearch, purgeExpired, runSearch, upsertSeller } from "@/lib/search-service";
import { addToWatchlist, listWatchlist, removeFromWatchlist, runMonitor, setMonitoring } from "@/lib/watchlist";
import { calls, later, startStub } from "../fixtures/stub-server.ts";
import { xRow } from "../fixtures/sn13.ts";
import { seller } from "../helpers";
import { migrate } from "../../scripts/migrate.mjs";

let server: Server;
beforeAll(async () => {
  await migrate(process.env.DATABASE_URL);
  const stub = await startStub();
  server = stub.server;
  Object.assign(process.env, { SN13_BASE_URL: stub.url, MACROCOSMOS_API_KEY: "stub-key", SN13_TIMEOUT_MS: "5000" });
});
afterAll(async () => { server.close(); await db().end(); });
beforeEach(async () => {
  for (const key of ["SN13_DAILY_REQUEST_BUDGET", "MACROCOSMOS_API_KEY"]) delete process.env[key];
  process.env.MACROCOSMOS_API_KEY = "stub-key";
  resetEnvForTests();
  calls.length = later.length = 0;
  await db().query("truncate users, source_records, provider_cache, rate_limits cascade");
});

const newUser = async () => (await db().query("insert into users (token_hash) values (gen_random_uuid()::text) returning id")).rows[0].id as string;
async function search(userId: string, s = seller({ handle: "zulakart", domain: "zulakart.com" })) {
  const searchId = await createSearch(userId, await upsertSeller(userId, s), 365);
  const result = await runSearch({ searchId, userId, seller: s, windowDays: 365 });
  return { searchId, result, reportId: "reportId" in result ? result.reportId : "" };
}

describe("search pipeline against Postgres and the HTTP adapter", () => {
  it("removes usernames from the links of reports made before migration 002, and keeps their hashes valid", async () => {
    const user = await newUser();
    const { reportId } = await search(user);
    const before = (await getReport(reportId, user))!;
    const old = before.payloadText.replaceAll("https://x.com/i/status/", "https://x.com/jane/status/");
    expect(old).not.toBe(before.payloadText);
    await db().query("update reports set payload = $2, payload_sha256 = $3 where id = $1", [reportId, old, sha256(old)]);
    await db().query("update source_records set url = replace(url, '/i/status/', '/jane/status/')");
    await db().query("update provider_cache set response = replace(response::text, '/i/status/', '/jane/status/')::jsonb");

    await db().query(`begin; ${await readFile("migrations/002_remove_usernames_from_links.sql", "utf8")}; drop function pg_temp.without_usernames(text); commit`);
    const after = (await getReport(reportId, user))!;
    expect(after.payloadText).toBe(before.payloadText);
    expect(after.sha256).toBe(before.sha256);
    expect(after.manifest).toEqual(before.manifest);
    const left = await db().query("select (select count(*) from source_records where url like '%jane%') + (select count(*) from provider_cache where response::text like '%jane%') as n");
    expect(Number(left.rows[0].n)).toBe(0);
  });

  it("stores a complete, balanced, traceable report", async () => {
    const user = await newUser();
    const { searchId, reportId } = await search(user);
    expect(await getSearch(user, searchId)).toMatchObject({ status: "completed", stage: "done", queriesDone: 11, queriesTotal: 11, reportId });
    const report = (await getReport(reportId, user))!;
    const { summary, processing, findings, provider } = report.payload;
    expect(provider).toMatchObject({ id: "SN13", testData: true });
    expect(summary.bySignal.problem).toBeGreaterThan(0);
    expect(summary.bySignal.positive).toBeGreaterThan(0);
    expect(processing).toMatchObject({ queriesSucceeded: 11, queriesFailed: 0, unrelatedExcluded: 1, duplicatesGrouped: 1 });
    expect(findings.find((f) => f.recordId === "x:1001")).toMatchObject({ duplicates: [{ url: expect.stringContaining("1002") }], match: { status: "confirmed" } });
    expect(findings.find((f) => f.recordId === "x:1005")).toMatchObject({ match: { status: "possible", needsReview: true } });
    expect(findings.find((f) => f.recordId === "x:1006")).toMatchObject({ fromSeller: true, signal: "neutral" });
    expect(JSON.stringify(findings)).not.toContain("08031234567");
    expect(JSON.stringify(findings)).not.toMatch(/(x|twitter)\.com\/(?!i\/)/);

    expect(sha256(report.payloadText)).toBe(report.sha256);
    expect(report.manifest.payload.sha256).toBe(report.sha256);
    const requests = await db().query("select * from provider_requests where search_id = $1 order by seq", [searchId]);
    expect(requests.rows).toHaveLength(11);
    for (const r of requests.rows) expect(r).toMatchObject({ status: "success", response_sha256: expect.stringMatching(/^[a-f\d]{64}$/), provider_request_id: expect.stringMatching(/^stub-/) });
    const authors = await db().query("select author_hash from source_records");
    for (const a of authors.rows) expect(a.author_hash).toMatch(/^[a-f\d]{64}$/);
    expect((await getMetrics()).completed).toBe(1);
  });

  it("serves a repeated search from the cache and says so", async () => {
    const user = await newUser();
    await search(user);
    const before = calls.length;
    const { reportId } = await search(user);
    expect(calls.length).toBe(before);
    expect((await getReport(reportId, user))!.payload.queries.every((q) => q.cacheHit)).toBe(true);
  });

  it("returns an honest empty report", async () => {
    const user = await newUser();
    const { reportId } = await search(user, seller({ name: "Emptyshop" }));
    expect((await getReport(reportId, user))!.payload).toMatchObject({ partial: false, findings: [], summary: { findings: 0 } });
  });

  it("marks a report partial when some queries fail", async () => {
    const user = await newUser();
    const { reportId } = await search(user, seller({ name: "Partialshop" }));
    const { payload } = (await getReport(reportId, user))!;
    expect(payload.partial).toBe(true);
    expect(payload.queries.filter((q) => q.status === "error").every((q) => q.source === "reddit" && q.errorCode === "unavailable")).toBe(true);
    expect(payload.findings).toHaveLength(1);
  });

  it("fails clearly, with no report, when SN13 is down, refuses the key, isn't configured or the budget is spent", async () => {
    const user = await newUser();
    const down = await search(user, seller({ name: "Downshop" }));
    expect(down.result).toEqual({ error: "unavailable" });
    expect(await getSearch(user, down.searchId)).toMatchObject({ status: "failed", errorCode: "unavailable", reportId: null });
    process.env.SN13_DAILY_REQUEST_BUDGET = "0"; resetEnvForTests();
    expect((await search(user)).result).toEqual({ error: "budget_exhausted" });
    delete process.env.SN13_DAILY_REQUEST_BUDGET; process.env.MACROCOSMOS_API_KEY = "wrong"; resetEnvForTests();
    expect((await search(user)).result).toEqual({ error: "auth" });
    delete process.env.MACROCOSMOS_API_KEY; resetEnvForTests();
    expect((await search(user)).result).toEqual({ error: "not_configured" });
  });

  it("keeps a report private until its owner shares it", async () => {
    const [owner, other] = [await newUser(), await newUser()];
    const { searchId, reportId } = await search(owner);
    expect(await getReport(reportId, other)).toBeNull();
    expect(await getReport(reportId, null)).toBeNull();
    expect(await getSearch(other, searchId)).toBeNull();
    expect(await setShared(reportId, other, true)).toBe(false);
    expect(await deleteReport(reportId, other)).toBe(false);
    const findingId = (await getReport(reportId, owner))!.payload.findings[0]!.id;
    expect(await addMatchFeedback(other, reportId, findingId, "different_seller", null)).toBe(false);
    expect(await setShared(reportId, owner, true)).toBe(true);
    expect(await getReport(reportId, null)).toMatchObject({ isOwner: false });
    expect(await addMatchFeedback(other, reportId, findingId, "different_seller", null)).toBe(true);
    expect(await deleteReport(reportId, owner)).toBe(true);
    expect((await db().query("select 1 from findings")).rowCount).toBe(0);
  });

  it("removes expired searches and the posts only they used", async () => {
    const user = await newUser();
    await search(user);
    await db().query("update searches set created_at = now() - interval '40 days'");
    await db().query("update source_records set last_seen_at = now() - interval '40 days'");
    await purgeExpired();
    for (const table of ["searches", "reports", "findings", "source_records"]) expect((await db().query(`select 1 from ${table}`)).rowCount).toBe(0);
  });

  it("reports an interrupted search instead of leaving it running", async () => {
    const user = await newUser();
    const id = await createSearch(user, await upsertSeller(user, seller()), 30);
    await db().query("update searches set updated_at = now() - interval '1 hour' where id = $1", [id]);
    expect(await getSearch(user, id)).toMatchObject({ status: "failed", errorCode: "interrupted" });
  });
});

describe("watchlist", () => {
  it("is private, opt-in, and alerts once per new post", async () => {
    const [owner, other] = [await newUser(), await newUser()];
    const { reportId } = await search(owner);
    expect(await addToWatchlist(other, reportId)).toBe("not_found");
    const { id } = (await addToWatchlist(owner, reportId)) as { id: string };
    expect(await addToWatchlist(owner, reportId)).toEqual({ id });
    expect(await listWatchlist(other)).toEqual([]);
    expect(await setMonitoring(other, id, true)).toBe(false);
    expect(await removeFromWatchlist(other, id)).toBe(false);

    const due = async () => {
      await db().query("update notification_preferences set last_checked_at = now() - interval '2 days'");
      await db().query("delete from provider_cache");
      return runMonitor(5, 24);
    };
    expect(await due()).toMatchObject({ checked: 0 }); // not opted in
    expect(await setMonitoring(owner, id, true)).toBe(true);
    expect(await due()).toMatchObject({ checked: 1, alerts: 0 }); // everything is already known
    later.push(xRow("1100", "Zulakart sent me the wrong size again, third time", { days: 0 }));
    expect(await due()).toMatchObject({ checked: 1, alerts: 1 });
    later.push(xRow("1101", "RT @user1100: Zulakart sent me the wrong size again, third time", { days: 0, retweet: true }));
    expect(await due()).toMatchObject({ checked: 1, alerts: 0 }); // same content again
    expect(await runMonitor(5, 24)).toMatchObject({ checked: 0 }); // at most daily
    const [item] = await listWatchlist(owner);
    expect(item).toMatchObject({ monitoring: true, alerts: [{ read: false, finding: { url: expect.stringContaining("1100") } }] });
    await setMonitoring(owner, id, false);
    expect(await due()).toMatchObject({ checked: 0 }); // opted out
    expect(await removeFromWatchlist(owner, id)).toBe(true);
  });
});

it("counts requests atomically", async () => {
  const results = await Promise.all(Array.from({ length: 10 }, () => consume("t", 4, 3600)));
  expect(results.filter((r) => r.allowed)).toHaveLength(4);
});
