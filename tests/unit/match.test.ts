import { describe, expect, it } from "vitest";
import { isDistinctive, isLookalike, matchSeller } from "@/lib/pipeline/match";
import { record, seller } from "../helpers";

const match = (s: Parameters<typeof seller>[0], text: string, hash: string | null = null) => matchSeller(seller(s), record(text, { authorHash: "me" }), hash);

describe("identity matching", () => {
  it("confirms an exact handle, not a longer one", () => {
    expect(match({ handle: "zulakart" }, "Hey @ZulaKart where is my order").status).toBe("confirmed");
    const other = match({ handle: "zulakart" }, "Hey @zulakart_ng where is my order");
    expect(other).toMatchObject({ status: "possible", needsReview: true });
    expect(other.reasons.join()).toContain("@zulakart_ng");
  });
  it("doesn't read an email address as a handle", () => {
    expect(match({ name: "Other Name Ltdx", handle: "zulakart" }, "write to help@zulakart today").status).toBe("unrelated");
  });
  it("confirms an exact domain, not a subdomain trick or a longer domain", () => {
    const s = { name: "Qwop Traders", domain: "zulakart.com" };
    expect(match(s, "ordered on zulakart.com last week").status).toBe("confirmed");
    expect(match(s, "ordered on https://zulakart.com/p/1").status).toBe("confirmed");
    expect(match(s, "ordered on zulakart.com.evil.io").status).toBe("unrelated");
    expect(match(s, "ordered on my-zulakart.com").status).toBe("unrelated");
  });
  it("marks a distinctive exact name as likely, never confirmed", () => {
    expect(match({}, "My Zulakart order came").status).toBe("likely");
    expect(match({}, "My Zulakarts order came").status).toBe("unrelated");
  });
  it("marks a generic name as possible until context supports it", () => {
    expect(match({ name: "Best Fashion" }, "the best fashion week ever").status).toBe("possible");
    expect(match({ name: "Best Fashion", location: "Ibadan" }, "best fashion shop in Ibadan sent me a dress").status).toBe("likely");
  });
  it("doesn't merge a longer business name", () => {
    const m = match({ name: "Mama Zeta" }, "Lunch at Mama Zeta Restaurant was great");
    expect(m).toMatchObject({ status: "possible", needsReview: true });
    expect(match({ name: "Mama Zeta" }, "Mama Zeta Store delivered today").status).toBe("likely");
    expect(match({ name: "Mama Zeta" }, "Mama Zeta delivered today").status).toBe("likely");
  });
  it("lowers the match when a look-alike account is mentioned next to the name", () => {
    expect(match({ handle: "zulakart" }, "Zulakart page @zulakart0 took my money").status).toBe("possible");
  });
  it("recognises the seller's own posts", () => {
    expect(match({ handle: "zulakart" }, "New stock!", "me")).toMatchObject({ status: "confirmed", fromSeller: true });
  });
  it("handles joined, scattered and missing names", () => {
    expect(match({ name: "Zula Kart" }, "#ZulaKart is late").status).toBe("possible");
    expect(match({ name: "Zula Brimworth" }, "Brimworth told Zula about it").status).toBe("uncertain");
    expect(match({ name: "Zula Kart" }, "nothing here").status).toBe("unrelated");
  });
  it("treats regex characters in names as text", () => {
    expect(match({ name: "A+ (Zulax)" }, "A+ (Zulax) is a fine shop").status).toBe("likely");
  });
});

it("judges distinctiveness", () => {
  for (const name of ["Zulakart", "Jumia", "Mama Zeta"]) expect(isDistinctive(name)).toBe(true);
  for (const name of ["Apple", "Best Shop", "Zara", "The Good Store", "Next"]) expect(isDistinctive(name)).toBe(false);
});
it("spots look-alike handles", () => {
  for (const h of ["zulakart1", "zula_kart", "zulakartofficial", "zu1akart"]) expect(isLookalike("zulakart", h)).toBe(true);
  for (const h of ["zulakart", "elonmusk", "zula"]) expect(isLookalike("zulakart", h)).toBe(false);
});

describe("names that are also ordinary words", () => {
  const konga = seller({ name: "Konga", handle: null, domain: null });
  const status = (text: string) => matchSeller(konga, record(text), null).status;
  it.each([
    "Seats in DR Konga are limited",
    "Selling Donkey Konga for $40, bongos included",
    "That Konga sound alone gives me goosebumps",
    "dumb konga with no source",
  ])("keeps %j for the reader to check", (text) => expect(status(text)).toBe("possible"));
  it.each(["I remember buying from Konga", "Is this how Konga handles customer complaints?", "konga refund my money"])(
    "accepts %j", (text) => expect(status(text)).toBe("likely"));
});
