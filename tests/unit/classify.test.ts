import { describe, expect, it } from "vitest";
import { classify } from "@/lib/pipeline/classify";
import { toSourceRecord } from "@/lib/sn13/schema";

const signal = (text: string) => classify({ title: null, text }).signal;

// Reworded from mistakes seen in live SN13 posts.
describe("classification", () => {
  it.each([
    ["Is the shop still good? For those who used it, would you recommend?", "neutral"],
    ["If I cancel an order, will they refund me?", "neutral"],
    ["Can anyone recommend a cheap phone?", "neutral"],
    ["Refund your customers their money", "problem"],
    ["my order was cancelled, kindly refund", "problem"],
    ["It's November and my refund is still outstanding", "problem"],
    ["That site is filled with fake products", "problem"],
    ["Bro bought fake fireworks there", "problem"],
    ["Why don't you refund your customers?", "problem"],
    ["No fake items there, I've bought a lot", "positive"],
    ["I have shopped there since 2023 and the reasons I love it are the prices", "positive"],
    ["I will recommend it", "positive"],
  ])("%s → %s", (text, expected) => expect(signal(text)).toBe(expected));
});

it("decodes numeric HTML entities and drops invisible characters", () => {
  const row = { source: "x", tweet: { id: "1" }, text: "a&#x200B;b &#8217; &#xD800; &#0;", uri: "https://x.com/a/status/1" };
  expect(toSourceRecord("x", row)?.text).toBe("ab ’ &#xD800; &#0;");
});
