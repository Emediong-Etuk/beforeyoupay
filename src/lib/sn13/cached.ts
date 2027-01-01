import "server-only";
import { sha256 } from "../crypto";
import { db } from "../db";
import { env } from "../env";
import { log } from "../log";
import { consume } from "../rate-limit";
import type { QueryRun } from "../pipeline/report";
import type { PlannedQuery } from "../pipeline/planner";
import { ProviderError, type Sn13Result, type SocialSearchProvider, type SourceRecord } from "./types";

export type Execution = { run: QueryRun; records: SourceRecord[]; attempts: number; httpStatus: number | null; meta: Sn13Result["meta"] | null };

/** Search windows end "now", so the key uses the day, and the TTL decides how stale a hit can be. */
const cacheKey = (q: PlannedQuery) =>
  sha256(JSON.stringify(["v1", env().SN13_BASE_URL, q.source, q.keywords.map((k) => k.toLowerCase()), q.keywordMode, q.startDate.slice(0, 10), q.limit]));

/**
 * Runs one planned query through the cache, the daily request budget and the provider.
 * Never throws for a provider failure: the failure is the result.
 */
export async function executeQuery(provider: SocialSearchProvider, query: PlannedQuery): Promise<Execution> {
  const requestedAt = new Date();
  const base = {
    seq: query.seq, source: query.source, intent: query.intent, keywords: query.keywords, keywordMode: query.keywordMode,
    startDate: query.startDate, endDate: query.endDate, limit: query.limit, requestedAt: requestedAt.toISOString(),
  };
  const finish = (extra: Omit<QueryRun, keyof typeof base | "completedAt">): QueryRun => ({
    ...base, completedAt: new Date().toISOString(), ...extra,
  });
  const key = cacheKey(query);
  const ttl = env().CACHE_TTL_HOURS;

  const hit = ttl > 0
    ? await db().query<{ response: Sn13Result }>("select response from provider_cache where cache_key = $1 and expires_at > now()", [key])
    : null;
  const cached = hit?.rows[0]?.response;
  if (cached) {
    return {
      records: cached.records, attempts: 0, httpStatus: cached.httpStatus, meta: cached.meta,
      run: finish({
        latencyMs: Date.now() - requestedAt.getTime(), cacheHit: true, status: "success", errorCode: null,
        returned: cached.records.length + cached.rejected, rejected: cached.rejected,
        providerRequestId: cached.providerRequestId, responseSha256: cached.responseSha256,
      }),
    };
  }

  try {
    const budget = await consume("sn13:daily", env().SN13_DAILY_REQUEST_BUDGET, 86_400);
    if (!budget.allowed) throw new ProviderError("budget_exhausted", "The daily SN13 request budget is used up");
    const result = await provider.search(query);
    if (ttl > 0) {
      await db().query(
        `insert into provider_cache (cache_key, response, expires_at) values ($1, $2, now() + make_interval(hours => $3))
         on conflict (cache_key) do update set response = excluded.response, created_at = now(), expires_at = excluded.expires_at`,
        [key, JSON.stringify(result), ttl],
      );
    }
    return {
      records: result.records, attempts: result.attempts, httpStatus: result.httpStatus, meta: result.meta,
      run: finish({
        latencyMs: result.latencyMs, cacheHit: false, status: "success", errorCode: null,
        returned: result.records.length + result.rejected, rejected: result.rejected,
        providerRequestId: result.providerRequestId, responseSha256: result.responseSha256,
      }),
    };
  } catch (error) {
    if (!(error instanceof ProviderError)) throw error;
    log.warn("sn13 query failed", { seq: query.seq, source: query.source, code: error.code, ...error.details });
    return {
      records: [], attempts: error.details.attempts ?? 0, httpStatus: error.details.httpStatus ?? null, meta: null,
      run: finish({
        latencyMs: error.details.latencyMs ?? 0, cacheHit: false, status: "error", errorCode: error.code,
        returned: 0, rejected: 0, providerRequestId: error.details.providerRequestId ?? null, responseSha256: null,
      }),
    };
  }
}
