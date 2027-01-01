import { createHash } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import { canonicalJson } from "@/lib/pipeline/canonical";
import { groupDuplicates } from "@/lib/pipeline/dedupe";
import { hideUsernames, makeExcerpt, redactPersonal } from "@/lib/pipeline/excerpt";
import { groupFindings, reviewRecords, summarize } from "@/lib/pipeline/report";
import { record, seller } from "../helpers";

beforeAll(() => { process.env.SESSION_SECRET = "unit-test-secret-unit-test-secret-1"; process.env.DATABASE_URL = "postgres://unused"; });

const group = (...records: ReturnType<typeof record>[]) => groupDuplicates(records.map((r) => ({ record: r })));

describe("deduplication", () => {
  const original = record("I ordered a phone from Zulakart three weeks ago and it has not arrived, nobody replies", { publishedAt: "2026-11-01T00:00:00.000Z" });
  it("groups reposts and light edits under the original", () => {
    const groups = group(
      record("RT @a: I ordered a phone from Zulakart three weeks ago and it has not arr…", { isRepost: true, publishedAt: "2026-10-01T00:00:00.000Z" }),
      record("I ordered a phone from Zulakart three weeks ago and it has not arrived, nobody replies!! @zulakart https://t.co/x"),
      original,
    );
    expect(groups).toHaveLength(1);
    expect(groups[0]!.lead.record).toBe(original);
    expect(groups[0]!.duplicates).toHaveLength(2);
  });
  it("keeps different complaints and short identical remarks by different people apart", () => {
    expect(group(original, record("I ordered shoes from Zulakart two days ago and they arrived this morning, thank you"))).toHaveLength(2);
    expect(group(record("Never again"), record("Never again"))).toHaveLength(2);
  });
});

describe("excerpts", () => {
  it("removes phone numbers, account numbers and emails but keeps prices, dates and order words", () => {
    const out = redactPersonal("Pay 0123456789 or +234 803 123 4567, mail a.b@shop.com. Paid ₦25,000 on 2026-12-01 for order 48213");
    expect(out).toBe("Pay [number removed] or [number removed], mail [email removed]. Paid ₦25,000 on 2026-12-01 for order 48213");
  });
  it("keeps the matched phrase in view when a post is long", () => {
    const { text, truncated } = makeExcerpt(null, `${"word ".repeat(400)}never arrived ${"tail ".repeat(200)}`, ["never arrived"]);
    expect(truncated).toBe(true);
    expect(text).toContain("never arrived");
    expect(text.length).toBeLessThanOrEqual(602);
  });
});

describe("report assembly", () => {
  const now = new Date("2026-12-15T00:00:00Z");
  const good = record("My Zulakart order arrived early, great service");
  const bad = record("My Zulakart order never arrived");
  const build = () => {
    const { reviewed, unique, unrelated } = reviewRecords(seller(), [
      { seq: 1, records: [good, bad, record("about something else")] },
      { seq: 2, records: [bad] },
    ], () => null, now);
    let id = 0;
    return { ...groupFindings(seller(), reviewed, () => `id-${++id}`), unique, unrelated };
  };
  it("merges records found by several queries and excludes unrelated ones", () => {
    const { grouped, unique, unrelated } = build();
    expect({ unique, unrelated, found: grouped.length }).toEqual({ unique: 3, unrelated: 1, found: 2 });
    expect(grouped.find((g) => g.record === bad)!.finding.querySeqs).toEqual([1, 2]);
  });
  it("gives good and bad experiences the same rank", () => {
    const [a, b] = build().grouped;
    expect(a!.finding.relevance).toBe(b!.finding.relevance);
  });
  it("counts posts and known authors separately", () => {
    const s = summarize(build().grouped, now);
    expect(s).toMatchObject({ findings: 2, distinctAuthors: 2, unknownAuthors: 0, problemAuthors: 1, bySignal: { problem: 1, positive: 1 }, last90Days: 2 });
  });
  it("never calls a seller a scammer, whatever the post says", () => {
    const scam = record("Zulakart are thieves, total scam, confirmed fraud");
    const { reviewed } = reviewRecords(seller(), [{ seq: 1, records: [scam] }], () => null, now);
    const { finding } = groupFindings(seller(), reviewed, () => "x").grouped[0]!;
    expect(`${finding.summary} ${finding.note}`).not.toMatch(/scam|fraud|thie|criminal/i);
    expect(finding.excerpt).toBe(scam.text);
  });
});

describe("canonical hashing", () => {
  it("ignores key order and changes with content", async () => {
    const { sealReport } = await import("@/lib/pipeline/manifest");
    expect(canonicalJson({ b: [1, { d: null, c: "é" }], a: undefined })).toBe('{"b":[1,{"c":"é","d":null}]}');
    const payload = { reportId: "r", searchId: "s", findings: [], queries: [], provider: {}, generatedAt: "t", logicVersion: "v" };
    const sealed = sealReport(payload as never);
    expect(sealed.sha256).toBe(createHash("sha256").update(sealed.text).digest("hex"));
    expect(sealReport(Object.fromEntries(Object.entries(payload).reverse()) as never).sha256).toBe(sealed.sha256);
    expect(sealReport({ ...payload, searchId: "z" } as never).sha256).not.toBe(sealed.sha256);
    expect(sealed.manifest.onChain.transaction).toBeNull();
  });
});

it("hides usernames that are not the seller's", () => {
  expect(hideUsernames("Hello @some_buyer, thanks. @zulakart u/buyer99 a@b", (h) => h === "zulakart")).toBe("Hello [username hidden], thanks. @zulakart [username hidden] a@b");
});
