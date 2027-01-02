import "server-only";
import { db } from "../db";
import { env, OFFICIAL_CHUTES_ORIGIN } from "../env";
import { log } from "../log";
import { makeExcerpt } from "../pipeline/excerpt";
import { isLookalike } from "../pipeline/match";
import { applyReading, type ReviewedRecord, type ToneSummary } from "../pipeline/report";
import type { Seller } from "../pipeline/seller";
import { consume } from "../rate-limit";
import { chutes, ToneError, type ChutesClient, type ToneRequest } from "./client";
import { TONE_VERSION, type ToneInput } from "./tone";

const BATCH = 20;

/** What leaves the server: the shortened post, without usernames, email addresses or phone numbers. */
export function toneInput(seller: Seller, r: ReviewedRecord): ToneInput {
  const keep = (h: string) => seller.handle !== null && (h === seller.handle || isLookalike(seller.handle, h));
  return { id: `${r.record.platform}:${r.record.externalId}`, text: makeExcerpt(r.record.title, r.record.text, [seller.name], keep).text };
}

/** Asks Chutes about every post except the seller's own. Never throws: a failed batch is left to the word rules. */
export async function readTone(
  searchId: string, seller: Seller, reviewed: ReviewedRecord[], now: Date, client: ChutesClient | null = chutes(),
): Promise<{ reviewed: ReviewedRecord[]; tone: ToneSummary | null }> {
  if (!client) return { reviewed, tone: null };
  const inputs = reviewed.filter((r) => !r.match.fromSeller).map((r) => toneInput(seller, r));
  const batches = Array.from({ length: Math.ceil(inputs.length / BATCH) }, (_, i) => inputs.slice(i * BATCH, (i + 1) * BATCH));
  const readings = new Map<string, Parameters<typeof applyReading>[1]>();
  const requests = await Promise.all(batches.map(async (posts, i): Promise<ToneRequest> => {
    const started = Date.now();
    const base = { seq: i + 1, posts: posts.length, requestedAt: new Date(started).toISOString() };
    try {
      const budget = await consume("chutes:daily", env().CHUTES_DAILY_REQUEST_BUDGET, 86_400);
      if (!budget.allowed) throw new ToneError("budget_exhausted");
      const out = await client.read(seller.name, posts);
      for (const [id, reading] of out.readings) readings.set(id, reading);
      return { ...base, model: out.model, accepted: out.readings.size, status: "success", errorCode: null, latencyMs: Date.now() - started, providerRequestId: out.providerRequestId, responseSha256: out.responseSha256 };
    } catch (error) {
      const failure = error instanceof ToneError ? error : new ToneError("unavailable");
      log.warn("chutes request failed", { searchId, seq: i + 1, code: failure.code, model: failure.model });
      return { ...base, model: failure.model, accepted: 0, status: "error", errorCode: failure.code, latencyMs: Date.now() - started, providerRequestId: null, responseSha256: null };
    }
  }));
  for (const r of requests) {
    await db().query(
      `insert into tone_requests (search_id, seq, model, posts, accepted, status, error_code, latency_ms, provider_request_id, response_sha256, requested_at)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
      [searchId, r.seq, r.model, r.posts, r.accepted, r.status, r.errorCode, r.latencyMs, r.providerRequestId, r.responseSha256, r.requestedAt],
    );
  }
  return {
    reviewed: reviewed.map((r) => {
      const reading = readings.get(`${r.record.platform}:${r.record.externalId}`);
      return reading ? applyReading(r, reading, now) : r;
    }),
    tone: {
      provider: { id: "SN64", name: "Chutes (Bittensor subnet 64)", netuid: 64, endpoint: new URL(env().CHUTES_BASE_URL).host, testData: new URL(env().CHUTES_BASE_URL).origin !== OFFICIAL_CHUTES_ORIGIN },
      version: TONE_VERSION, postsSent: inputs.length, postsRead: readings.size, requests,
    },
  };
}
