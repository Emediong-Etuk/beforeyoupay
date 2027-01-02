import { beforeAll, describe, expect, it, vi } from "vitest";
import { Sn13Client, SN13_PATH } from "@/lib/sn13/client";
import { authorKey, safeSourceUrl, toSourceRecord } from "@/lib/sn13/schema";
import type { Sn13Query } from "@/lib/sn13/types";
import { redact } from "@/lib/log";
import { empty, ok, redditRow, xRow } from "../fixtures/sn13";

beforeAll(() => { process.env.SESSION_SECRET = "unit-test-secret-unit-test-secret-1"; process.env.DATABASE_URL = "postgres://unused"; });

const query: Sn13Query = { source: "x", keywords: ["Zulakart"], keywordMode: "any", startDate: "2026-01-01T00:00:00Z", endDate: "2026-02-01T00:00:00Z", limit: 3 };
const json = (body: unknown, status = 200, headers = {}) => new Response(JSON.stringify(body), { status, headers });
function client(...responses: (() => Response | Promise<Response>)[]) {
  const fetch = vi.fn(async (...args: unknown[]) => { void args; return (responses.length > 1 ? responses.shift()! : responses[0]!)(); });
  return { fetch, sn13: new Sn13Client({ apiKey: "sk-test", baseUrl: "https://sn13.test", timeoutMs: 400, backoffMs: 1, fetch: fetch as never }) };
}

describe("SN13 client", () => {
  it("sends the documented request and reads both platforms", async () => {
    const { sn13, fetch } = client(() => json(ok([xRow("1", "hello &amp; hi")]), 200, { "x-request-id": "req-9" }));
    const result = await sn13.search(query);
    const [url, init] = fetch.mock.calls[0] as unknown as [URL, RequestInit];
    expect(url.pathname).toBe(SN13_PATH);
    expect(new Headers(init.headers).get("authorization")).toBe("Bearer sk-test");
    expect(JSON.parse(init.body as string)).toMatchObject({ source: "X", keywords: ["Zulakart"], keyword_mode: "any", start_date: query.startDate, limit: 3 });
    expect(result).toMatchObject({ rejected: 0, attempts: 1, providerRequestId: "req-9", records: [{ externalId: "1", text: "hello & hi", engagement: { likes: 1, views: 90 } }] });
    expect(JSON.stringify(result)).not.toContain("user1\"");
    const reddit = await client(() => json(ok([redditRow("a", "Title", "Body")]))).sn13.search({ ...query, source: "reddit" });
    expect(reddit.records[0]).toMatchObject({ externalId: "t3_a", title: "Title", community: "r/test", engagement: { score: 12, comments: 4 } });
  });
  it("treats no data as an empty success", async () => {
    expect((await client(() => json(empty())).sn13.search(query)).records).toEqual([]);
  });
  it("drops malformed rows, rows from another platform and rows over the limit, and counts them", async () => {
    const result = await client(() => json(ok([xRow("1", "a"), { nope: 1 }, redditRow("b", "t", "b"), xRow("4", "d")]))).sn13.search(query);
    expect(result).toMatchObject({ rejected: 2 });
    expect(result.records).toHaveLength(1);
  });
  it.each([[401, "auth"], [403, "auth"], [402, "quota"], [400, "bad_request"]])("doesn't retry HTTP %i", async (status, code) => {
    const { sn13, fetch } = client(() => json({ code: "x", message: "no" }, status));
    await expect(sn13.search(query)).rejects.toMatchObject({ code });
    expect(fetch).toHaveBeenCalledTimes(1);
  });
  it("recognises a wrong key, which the live API reports as HTTP 500", async () => {
    const { sn13, fetch } = client(() => json({ code: "internal", message: 'authentication failed with status 500: { "message": "Error on validating an API Key: Bad request" }' }, 500));
    await expect(sn13.search(query)).rejects.toMatchObject({ code: "auth" });
    expect(fetch).toHaveBeenCalledTimes(1);
  });
  it("accepts the documented response, which has no status field", async () => {
    const result = await client(() => json({ data: [xRow("1", "hi")] })).sn13.search(query);
    expect(result).toMatchObject({ records: [{ externalId: "1" }], meta: {} });
  });
  it("never reads an empty object as 'no posts'", async () => {
    const { sn13, fetch } = client(() => json({}));
    await expect(sn13.search(query)).rejects.toMatchObject({ code: "no_answer" });
    expect(fetch).toHaveBeenCalledTimes(1);
  });
  it("retries transient failures a bounded number of times", async () => {
    const recovered = client(() => json({}, 503), () => json(ok([])));
    expect((await recovered.sn13.search(query)).attempts).toBe(2);
    const down = client(() => json({}, 503));
    await expect(down.sn13.search(query)).rejects.toMatchObject({ code: "unavailable", details: { attempts: 3 } });
    const offline = client(() => Promise.reject(new TypeError("fetch failed")));
    await expect(offline.sn13.search(query)).rejects.toMatchObject({ code: "unavailable" });
  });
  it("stops at the timeout", async () => {
    const hang = new Sn13Client({ apiKey: "k", baseUrl: "https://sn13.test", timeoutMs: 30, fetch: ((_: URL, init: RequestInit) =>
      new Promise((_r, reject) => init.signal!.addEventListener("abort", () => reject(init.signal!.reason)))) as never });
    await expect(hang.search(query)).rejects.toMatchObject({ code: "timeout" });
  });
  it("rejects unexpected bodies and provider-reported errors", async () => {
    await expect(client(() => new Response("<html>")).sn13.search(query)).rejects.toMatchObject({ code: "invalid_response" });
    await expect(client(() => json({ message: "?" })).sn13.search(query)).rejects.toMatchObject({ code: "invalid_response" });
    await expect(client(() => json({ status: "error", data: [] })).sn13.search(query)).rejects.toMatchObject({ code: "unavailable" });
  });
});

describe("record parsing", () => {
  it("only accepts links to the record's own platform", () => {
    expect(safeSourceUrl("x", "javascript:alert(1)", "https://evil.com/x.com", "https://x.com/a/status/1?s=20")).toBe("https://x.com/i/status/1");
    expect(safeSourceUrl("reddit", "https://reddit.com.evil.io/r/a", "http://reddit.com/r/a")).toBeNull();
  });
  it("keeps usernames out of links and communities", () => {
    expect(safeSourceUrl("x", "https://twitter.com/jane/status/12/photo/1")).toBe("https://x.com/i/status/12");
    expect(safeSourceUrl("x", "https://x.com/jane")).toBeNull();
    expect(safeSourceUrl("reddit", "https://www.reddit.com/r/u_jane/comments/ab1/title/")).toBe("https://www.reddit.com/comments/ab1");
    expect(safeSourceUrl("reddit", "https://www.reddit.com/user/jane/comments/ab1/title/")).toBe("https://www.reddit.com/comments/ab1");
    expect(safeSourceUrl("reddit", "https://www.reddit.com/r/lagos/comments/ab1/title/")).toBe("https://www.reddit.com/r/lagos/comments/ab1/title/");
    expect(toSourceRecord("reddit", { id: "ab1", title: "hi", communityName: "r/u_jane" })!.community).toBeNull();
    expect(toSourceRecord("reddit", { id: "ab1", title: "hi", communityName: "r/uganda" })!.community).toBe("r/uganda");
  });
  it("reads the flat miner format and leaves missing data out", () => {
    const r = toSourceRecord("x", { username: "@Shop", text: "hi", url: "https://x.com/shop/status/77", timestamp: "2026-01-01T00:00:00Z", like_count: 3 });
    expect(r).toMatchObject({ externalId: "77", engagement: { likes: 3 }, authorHash: authorKey("x", "shop") });
    expect(r!.engagement.views).toBeUndefined();
    expect(toSourceRecord("x", { text: "hi", tweet: { id: "1" }, datetime: "garbage" })).toMatchObject({ url: null, publishedAt: null, authorHash: null });
  });
  it("strips invisible and direction-changing characters", () => {
    expect(toSourceRecord("x", { text: "a\u202Eb\u200Bc", tweet: { id: "1" } })!.text).toBe("abc");
  });
});

it("redacts secrets from log fields", () => {
  const out = JSON.stringify(redact({ apiKey: "sk-1", nested: { authorization: "x" }, error: "Bearer abc.def failed at postgres://u:p@h/db" }));
  for (const secret of ["sk-1", "abc.def", "u:p"]) expect(out).not.toContain(secret);
});
