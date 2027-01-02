import type { ToneRequest } from "../chutes/client";
import type { Platform, SourceRecord } from "../sn13/types";
import { CATEGORIES, classify, sellerMentions, describe, type Category, type CategoryHit, type Signal } from "./classify";
import { contentKey, groupDuplicates } from "./dedupe";
import { makeExcerpt } from "./excerpt";
import { isLookalike, matchSeller, type Match, type MatchStatus } from "./match";
import type { Intent } from "./planner";
import type { Seller } from "./seller";

/** One planned query with what came back. Failed queries stay in the report: a gap is part of the evidence. */
export type QueryRun = {
  seq: number;
  source: Platform;
  intent: Intent;
  keywords: string[];
  keywordMode: "any" | "all";
  startDate: string;
  endDate: string;
  limit: number;
  requestedAt: string;
  completedAt: string;
  latencyMs: number;
  cacheHit: boolean;
  status: "success" | "error";
  errorCode: string | null;
  returned: number;
  rejected: number;
  providerRequestId: string | null;
  responseSha256: string | null;
};

export type ReviewedRecord = {
  record: SourceRecord;
  querySeqs: number[];
  match: Match & { status: Exclude<MatchStatus, "unrelated"> };
  signal: Signal;
  categories: CategoryHit[];
  note: string | null;
  /** What decided the signal and topics. */
  readBy: "rules" | "chutes";
  relevance: number;
};

export type Finding = {
  id: string;
  recordId: string;
  platform: Platform;
  url: string | null;
  publishedAt: string | null;
  community: string | null;
  excerpt: string;
  excerptTruncated: boolean;
  engagement: SourceRecord["engagement"];
  signal: Signal;
  categories: CategoryHit[];
  summary: string;
  note: string | null;
  match: { status: Exclude<MatchStatus, "unrelated">; reasons: string[]; needsReview: boolean };
  fromSeller: boolean;
  querySeqs: number[];
  duplicates: { url: string | null; publishedAt: string | null }[];
  /** Missing in reports made before Chutes was added. Those used the word rules only. */
  readBy?: "rules" | "chutes";
  relevance: number;
};

export type ReportSummary = {
  findings: number;
  /** Signals and topics leave out possible and uncertain matches, which may be about someone else. */
  bySignal: Record<Signal, number>;
  byCategory: Record<Category, number>;
  byMatch: Record<Exclude<MatchStatus, "unrelated">, number>;
  byPlatform: Record<Platform, number>;
  fromSeller: number;
  /** Distinct author hashes among findings, and findings without a known author. Not a count of people. */
  distinctAuthors: number;
  unknownAuthors: number;
  /** Distinct accounts behind the posts counted as problems. One upset buyer can post many times. */
  problemAuthors: number;
  oldest: string | null;
  newest: string | null;
  last90Days: number;
};

export type Processing = {
  recordsReturned: number;
  recordsRejected: number;
  uniqueRecords: number;
  unrelatedExcluded: number;
  duplicatesGrouped: number;
  queriesSucceeded: number;
  queriesFailed: number;
};

export type ToneSummary = {
  provider: { id: "SN64"; name: string; netuid: 64; endpoint: string; testData: boolean };
  version: string;
  postsSent: number;
  postsRead: number;
  requests: ToneRequest[];
};

export type ReportPayload = {
  schema: "beforeyoupay.report/1";
  reportId: string;
  searchId: string;
  seller: Seller;
  window: { days: number; from: string; to: string };
  provider: { id: "SN13"; name: string; netuid: 13; endpoint: string; testData: boolean };
  /** How tone was read. Null when Chutes is not set up. Missing in older reports. */
  tone?: ToneSummary | null;
  logicVersion: string;
  searchedAt: string;
  generatedAt: string;
  partial: boolean;
  queries: QueryRun[];
  processing: Processing;
  summary: ReportSummary;
  findings: Finding[];
};

const MATCH_WEIGHT = { confirmed: 50, likely: 35, possible: 15, uncertain: 5 } as const;

function relevance(match: ReviewedRecord["match"], signal: Signal, categories: CategoryHit[], publishedAt: string | null, now: Date): number {
  // The same weight for problems and for good experiences, so the order favours neither.
  const described = match.fromSeller ? 0 : categories.some((c) => c.category !== "other") ? 30 : signal !== "neutral" ? 15 : 0;
  const ageDays = publishedAt ? (now.getTime() - Date.parse(publishedAt)) / 86_400_000 : Infinity;
  return MATCH_WEIGHT[match.status] + described + (ageDays <= 30 ? 20 : ageDays <= 90 ? 14 : ageDays <= 365 ? 7 : 0);
}

/** Step 1: merge records returned by several queries, then match and classify each one. */
export function reviewRecords(
  seller: Seller,
  batches: { seq: number; records: SourceRecord[] }[],
  authorHash: (platform: Platform) => string | null,
  now: Date,
): { reviewed: ReviewedRecord[]; unique: number; unrelated: number } {
  const merged = new Map<string, { record: SourceRecord; querySeqs: number[] }>();
  for (const { seq, records } of batches) {
    for (const record of records) {
      const key = `${record.platform}:${record.externalId}`;
      const existing = merged.get(key);
      if (!existing) merged.set(key, { record, querySeqs: [seq] });
      else if (!existing.querySeqs.includes(seq)) existing.querySeqs.push(seq);
    }
  }
  const reviewed: ReviewedRecord[] = [];
  let unrelated = 0;
  const mentions = sellerMentions(seller);
  for (const { record, querySeqs } of merged.values()) {
    const match = matchSeller(seller, record, authorHash(record.platform));
    if (match.status === "unrelated") {
      unrelated++;
      continue;
    }
    const { signal, categories, note } = classify(record, match.fromSeller, mentions);
    const kept = { ...match, status: match.status };
    reviewed.push({ record, querySeqs, match: kept, signal, categories, note, readBy: "rules", relevance: relevance(kept, signal, categories, record.publishedAt, now) });
  }
  return { reviewed, unique: merged.size, unrelated };
}

/** Replaces the word rules' answer for one post. The match is never touched. */
export function applyReading(r: ReviewedRecord, reading: { signal: Signal; categories: CategoryHit[] }, now: Date): ReviewedRecord {
  return { ...r, ...reading, note: null, readBy: "chutes", relevance: relevance(r.match, reading.signal, reading.categories, r.record.publishedAt, now) };
}

export type GroupedFinding = { finding: Finding; record: SourceRecord; contentKey: string };

/** Step 2: group duplicates and turn each group into one finding. */
export function groupFindings(seller: Seller, reviewed: ReviewedRecord[], newId: () => string): { grouped: GroupedFinding[]; duplicates: number } {
  const groups = groupDuplicates(reviewed);
  const grouped = groups.map(({ lead, duplicates }): GroupedFinding => {
    const { record } = lead;
    const excerpt = makeExcerpt(record.title, record.text, [seller.name, ...lead.categories.map((c) => c.evidence)],
      (h) => seller.handle !== null && (h === seller.handle || isLookalike(seller.handle, h)));
    return {
      record,
      contentKey: contentKey(record),
      finding: {
        id: newId(),
        recordId: `${record.platform}:${record.externalId}`,
        platform: record.platform,
        url: record.url,
        publishedAt: record.publishedAt,
        community: record.community,
        excerpt: excerpt.text,
        excerptTruncated: excerpt.truncated,
        engagement: record.engagement,
        signal: lead.signal,
        categories: lead.categories,
        summary: describe(lead, lead.match.fromSeller),
        note: lead.note,
        readBy: lead.readBy,
        match: { status: lead.match.status, reasons: lead.match.reasons, needsReview: lead.match.needsReview },
        fromSeller: lead.match.fromSeller,
        querySeqs: [...new Set([lead, ...duplicates].flatMap((d) => d.querySeqs))].sort((a, b) => a - b),
        duplicates: duplicates.slice(0, 20).map((d) => ({ url: d.record.url, publishedAt: d.record.publishedAt })),
        relevance: lead.relevance,
      },
    };
  });
  grouped.sort(
    (a, b) =>
      b.finding.relevance - a.finding.relevance ||
      (b.finding.publishedAt ?? "").localeCompare(a.finding.publishedAt ?? "") ||
      a.finding.recordId.localeCompare(b.finding.recordId),
  );
  return { grouped, duplicates: reviewed.length - groups.length };
}

export function summarize(grouped: GroupedFinding[], now: Date): ReportSummary {
  const findings = grouped.map((g) => g.finding);
  const tally = <K extends string>(keys: readonly K[], of: (f: Finding) => readonly K[]) =>
    Object.fromEntries(keys.map((k) => [k, findings.filter((f) => of(f).includes(k)).length])) as Record<K, number>;
  const ifClear = <K>(f: Finding, keys: K[]): K[] => (f.match.needsReview ? [] : keys);
  const dates = findings.map((f) => f.publishedAt).filter((d): d is string => d !== null).sort();
  const authors = grouped.map((g) => g.record.authorHash && `${g.record.platform}:${g.record.authorHash}`);
  const recent = new Date(now.getTime() - 90 * 86_400_000).toISOString();
  return {
    findings: findings.length,
    bySignal: tally(["problem", "positive", "mixed", "neutral"], (f) => ifClear(f, [f.signal])),
    byCategory: tally(CATEGORIES, (f) => ifClear(f, f.categories.map((c) => c.category))),
    byMatch: tally(["confirmed", "likely", "possible", "uncertain"], (f) => [f.match.status]),
    byPlatform: tally(["x", "reddit"], (f) => [f.platform]),
    fromSeller: findings.filter((f) => f.fromSeller).length,
    distinctAuthors: new Set(authors.filter(Boolean)).size,
    unknownAuthors: authors.filter((a) => !a).length,
    problemAuthors: new Set(authors.filter((a, i) => a && findings[i]!.signal === "problem" && !findings[i]!.match.needsReview)).size,
    oldest: dates[0] ?? null,
    newest: dates.at(-1) ?? null,
    last90Days: dates.filter((d) => d >= recent).length,
  };
}
