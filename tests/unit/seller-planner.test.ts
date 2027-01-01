import { describe, expect, it } from "vitest";
import { planQueries } from "@/lib/pipeline/planner";
import { parseWebsite, searchInput, sellerFingerprint, toSeller } from "@/lib/pipeline/seller";
import { seller } from "../helpers";

describe("search input", () => {
  it("normalises names, handles and empty optional fields", () => {
    const input = searchInput.parse({ name: '  Zula\u200b  "Kart" ', handle: "@ZulaKart", website: "", location: " " });
    expect(input).toMatchObject({ name: "Zula Kart", handle: "zulakart", windowDays: 365 });
    expect(input.website).toBeUndefined();
  });
  it.each([{}, { name: " " }, { name: "!!" }, { name: "a".repeat(81) }, { name: "Ok shop", handle: "two words" },
    { name: "Ok shop", website: "not a site" }, { name: "Ok shop", windowDays: 7 }])("rejects %j", (value) => {
    expect(searchInput.safeParse(value).success).toBe(false);
  });
  it("keeps a seller's own domain but not a shared one", () => {
    expect(parseWebsite("https://www.zulakart.com/shop?x=1")).toEqual({ url: "https://zulakart.com/shop", domain: "zulakart.com", handle: null });
    expect(parseWebsite("instagram.com/Zula.Kart/")).toMatchObject({ domain: null, handle: "zula.kart" });
  });
  it.each(["javascript:alert(1)", "ftp://a.com", "http://127.0.0.1", "http://localhost", "http://user:pw@shop.com", "http://[::1]/", "shop.com:8080"])(
    "refuses %s", (value) => expect(parseWebsite(value)).toBeNull(),
  );
  it("takes the handle from a profile link unless one was typed", () => {
    expect(toSeller(searchInput.parse({ name: "Zulakart", website: "x.com/zulakart_ng" })).handle).toBe("zulakart_ng");
    expect(toSeller(searchInput.parse({ name: "Zulakart", handle: "zk", website: "x.com/zulakart_ng" })).handle).toBe("zk");
  });
  it("fingerprints ignore case and accents in the name", () => {
    expect(sellerFingerprint(seller({ name: "Café Zula" }))).toBe(sellerFingerprint(seller({ name: "cafe  ZULA" })));
  });
});

describe("query planner", () => {
  const now = new Date("2027-01-01T12:00:30Z");
  const plan = (maxQueries: number, extra = {}) => planQueries(seller(extra), { maxQueries, limit: 15, wideLimit: 40, windowDays: 90, now });

  it("plans as many positive as problem queries at every limit", () => {
    for (let max = 2; max <= 16; max++) {
      for (const extra of [{}, { handle: "zulakart" }]) {
        const queries = plan(max, extra);
        const count = (intent: string) => queries.filter((q) => q.intent === intent).length;
        expect(queries.length).toBeLessThanOrEqual(max);
        expect(count("problem")).toBe(count("positive"));
        expect(count("broad")).toBeGreaterThanOrEqual(2);
      }
    }
  });
  it("searches for the exact handle and website when given", () => {
    expect(plan(9, { handle: "zulakart", domain: "zulakart.com" })).toContainEqual(
      expect.objectContaining({ source: "x", keywords: ["@zulakart", "zulakart.com"], keywordMode: "any" }),
    );
  });
  it("uses only the query shapes that SN13 answered in live tests", () => {
    for (const q of plan(16, { handle: "zulakart" })) {
      expect(q.keywords.includes("r/all")).toBe(q.source === "reddit" && q.keywordMode === "any");
      expect(q.keywords.length).toBeLessThanOrEqual(5);
    }
    expect(plan(11, { handle: "zulakart" }).filter((q) => q.limit === 40).map((q) => q.source)).toEqual(["x", "reddit"]);
  });
  it("uses a whole-minute window of the requested length", () => {
    expect(plan(2)[0]).toMatchObject({ startDate: "2026-10-03T12:00:00.000Z", endDate: "2027-01-01T12:00:00.000Z" });
  });
});
