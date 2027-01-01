import type { KeywordMode, Platform, Sn13Query } from "../sn13/types";
import type { Seller } from "./seller";

export type Intent = "broad" | "problem" | "positive" | "neutral";
export type PlannedQuery = Sn13Query & { seq: number; intent: Intent };

type Draft = { source: Platform; intent: Intent; keywords: string[]; mode: KeywordMode };

/**
 * SN13 treats each keyword as an exact phrase and can only join them with "any" or "all", so
 * `seller AND (refund OR ...)` needs one query per term. Every problem term is planned together with
 * a positive one: when the query limit cuts the plan short, both sides are cut alike.
 *
 * On Reddit the first keyword names the community; r/all searches everywhere.
 */
export function planQueries(
  seller: Seller,
  options: { maxQueries: number; limit: number; windowDays: number; now: Date },
): PlannedQuery[] {
  const { name } = seller;
  const identifiers = [seller.handle && `@${seller.handle}`, seller.domain].filter((v): v is string => Boolean(v));

  const drafts: Draft[] = [
    { source: "x", intent: "broad", keywords: [name], mode: "any" },
    { source: "reddit", intent: "broad", keywords: ["r/all", name], mode: "all" },
  ];
  if (identifiers.length > 0) drafts.push({ source: "x", intent: "broad", keywords: identifiers, mode: "any" });

  const x = (intent: Intent, term: string): Draft => ({ source: "x", intent, keywords: [name, term], mode: "all" });
  const reddit = (intent: Intent, term: string): Draft => ({
    source: "reddit", intent, keywords: ["r/all", name, term], mode: "all",
  });
  const pairs: [Draft, Draft][] = [
    [x("problem", "refund"), x("positive", "recommend")],
    [x("problem", "fake"), x("positive", "received")],
    [reddit("problem", "refund"), reddit("positive", "recommend")],
  ];
  for (const pair of pairs) {
    if (drafts.length + 2 <= options.maxQueries) drafts.push(...pair);
  }
  if (drafts.length < options.maxQueries) drafts.push(x("neutral", "delivery"));

  const endDate = new Date(Math.floor(options.now.getTime() / 60_000) * 60_000);
  const startDate = new Date(endDate.getTime() - options.windowDays * 86_400_000);
  return drafts.slice(0, options.maxQueries).map((draft, index) => ({
    seq: index + 1,
    intent: draft.intent,
    source: draft.source,
    keywords: draft.keywords.slice(0, 5),
    keywordMode: draft.mode,
    startDate: startDate.toISOString(),
    endDate: endDate.toISOString(),
    limit: options.limit,
  }));
}
