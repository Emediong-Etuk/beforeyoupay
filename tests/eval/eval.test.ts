import { writeFileSync } from "node:fs";
import { expect, it } from "vitest";
import { CATEGORIES, classify, sellerMentions } from "@/lib/pipeline/classify";
import { matchSeller } from "@/lib/pipeline/match";
import { record } from "../helpers";
import { EXAMPLES, SELLER } from "./dataset";

const pct = (a: number, b: number) => (b === 0 ? "n/a" : `${((100 * a) / b).toFixed(1)}% (${a}/${b})`);

it("measures matching and categories on the hand-labelled set", () => {
  const rows = EXAMPLES.map((e) => ({ e, match: matchSeller(SELLER, record(e.text), null).status, c: classify(record(e.text), false, sellerMentions(SELLER)) }));
  const strong = rows.filter((r) => r.match === "confirmed" || r.match === "likely");
  const strongRight = strong.filter((r) => r.e.related === true).length;
  const related = rows.filter((r) => r.e.related === true);
  const unrelated = rows.filter((r) => r.e.related === false);
  const falsePositives = unrelated.filter((r) => r.match === "confirmed" || r.match === "likely").length;

  const lines = [
    `examples: ${rows.length}`,
    `identity precision (confirmed or likely): ${pct(strongRight, strong.length)}`,
    `identity recall (confirmed or likely): ${pct(strongRight, related.length)}`,
    `false-positive rate (unrelated shown as confirmed or likely): ${pct(falsePositives, unrelated.length)}`,
    `signal accuracy: ${pct(rows.filter((r) => r.c.signal === r.e.signal).length, rows.length)}`,
  ];
  for (const category of CATEGORIES) {
    const predicted = rows.filter((r) => r.c.categories.some((c) => c.category === category));
    const actual = rows.filter((r) => r.e.categories.includes(category));
    const right = predicted.filter((r) => r.e.categories.includes(category)).length;
    lines.push(`${category}: precision ${pct(right, predicted.length)}, recall ${pct(right, actual.length)}`);
  }
  const misses = rows.filter((r) => r.c.signal !== r.e.signal || JSON.stringify(r.c.categories.map((c) => c.category).sort()) !== JSON.stringify([...r.e.categories].sort()) ||
    (r.e.related === false && ["confirmed", "likely"].includes(r.match)) || (r.e.related === true && !["confirmed", "likely"].includes(r.match)));
  for (const m of misses) lines.push(`MISS [${m.match}] ${m.c.signal} ${m.c.categories.map((c) => c.category)} | want ${m.e.related} ${m.e.signal} ${m.e.categories} | ${m.e.text}`);
  console.log(lines.join("\n"));
  if (process.env.EVAL_OUT) writeFileSync(process.env.EVAL_OUT, `${lines.join("\n")}\n`);

  expect(falsePositives).toBe(0);
  expect(strongRight / strong.length).toBeGreaterThanOrEqual(0.95);
});
