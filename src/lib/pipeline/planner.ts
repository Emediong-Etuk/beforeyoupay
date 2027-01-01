import type { KeywordMode, Platform, Sn13Query } from "../sn13/types";
import type { Seller } from "./seller";

export type Intent = "broad" | "problem" | "positive" | "neutral";
export type PlannedQuery = Sn13Query & { seq: number; intent: Intent };

type Draft = { source: Platform; intent: Intent; keywords: string[]; mode: KeywordMode; limit?: number };

/**
 * SN13 treats each keyword as an exact phrase and can only join them with "any" or "all", so
 * `seller AND (refund OR ...)` needs one query per term. Every problem term is planned together with
 * a positive one: when the query limit cuts the plan short, both sides are cut alike.
 *
 * The shapes come from live tests (docs/SN13_INTEGRATION.md). SN13 often gives no answer at all when it
 * can't find as many posts as were asked for, so most queries ask for few. Two wide ones ask for more.
 * On Reddit, ["r/all", name] answers with "any" but not with "all". "all" works without the community.
 */
export function planQueries(
  seller: Seller,
  options: { maxQueries: number; limit: number; wideLimit: number; windowDays: number; now: Date },
): PlannedQuery[] {
  const { name } = seller;
  const identifiers = [seller.handle && `@${seller.handle}`, seller.domain].filter((v): v is string => Boolean(v));

  const xBroad: Draft = { source: "x", intent: "broad", keywords: [name], mode: "any" };
  const redditBroad: Draft = { source: "reddit", intent: "broad", keywords: ["r/all", name], mode: "any" };
  const drafts: Draft[] = [xBroad, redditBroad];
  if (identifiers.length > 0) drafts.push({ source: "x", intent: "broad", keywords: identifiers, mode: "any" });

  const term = (source: Platform, intent: Intent, word: string): Draft => ({ source, intent, keywords: [name, word], mode: "all" });
  const pairs: [Draft, Draft][] = [
    [term("x", "problem", "refund"), term("x", "positive", "recommend")],
    [term("x", "problem", "fake"), term("x", "positive", "received")],
    [term("reddit", "problem", "refund"), term("reddit", "positive", "recommend")],
  ];
  for (const pair of pairs) {
    if (drafts.length + 2 <= options.maxQueries) drafts.push(...pair);
  }
  drafts.push({ ...xBroad, limit: options.wideLimit }, { ...redditBroad, limit: options.wideLimit }, term("x", "neutral", "delivery"));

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
    limit: draft.limit ?? options.limit,
  }));
}
