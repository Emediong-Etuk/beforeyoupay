import "server-only";
import { randomUUID } from "node:crypto";
import type pg from "pg";
import { readTone } from "./chutes/read";
import { sha256 } from "./crypto";
import { db, transaction } from "./db";
import { env, isOfficialProvider } from "./env";
import { log } from "./log";
import { sealReport } from "./pipeline/manifest";
import { planQueries } from "./pipeline/planner";
import { groupFindings, reviewRecords, summarize, type GroupedFinding, type Processing, type ReportPayload } from "./pipeline/report";
import { normalizeName, sellerFingerprint, type Seller } from "./pipeline/seller";
import { LOGIC_VERSION } from "./pipeline/version";
import { executeQuery, type Execution } from "./sn13/cached";
import { sn13 } from "./sn13/client";
import { authorKey } from "./sn13/schema";
import type { ProviderErrorCode, SocialSearchProvider } from "./sn13/types";

export type Stage = "preparing" | "querying" | "reviewing" | "grouping" | "reporting" | "done";

export async function upsertSeller(userId: string, seller: Seller): Promise<string> {
  return transaction(async (tx) => {
    const { rows } = await tx.query<{ id: string }>(
      `insert into seller_entities (user_id, name, normalized_name, location, product_context, fingerprint)
       values ($1, $2, $3, $4, $5, $6)
       on conflict (user_id, fingerprint) do update set name = excluded.name
       returning id`,
      [userId, seller.name, normalizeName(seller.name), seller.location, seller.context, sellerFingerprint(seller)],
    );
    const id = rows[0]!.id;
    for (const [kind, value] of [["handle", seller.handle], ["domain", seller.domain], ["profile_url", seller.profileUrl]]) {
      if (value) await tx.query("insert into seller_identifiers (seller_entity_id, kind, value) values ($1, $2, $3) on conflict do nothing", [id, kind, value]);
    }
    return id;
  });
}

export async function createSearch(userId: string, sellerId: string, windowDays: number, trigger: "user" | "monitor" = "user"): Promise<string> {
  const { rows } = await db().query<{ id: string }>(
    "insert into searches (user_id, seller_entity_id, window_days, trigger) values ($1, $2, $3, $4) returning id",
    [userId, sellerId, windowDays, trigger],
  );
  return rows[0]!.id;
}

const setStage = (id: string, stage: Stage) =>
  db().query("update searches set stage = $2, updated_at = now() where id = $1", [id, stage]);

async function failSearch(id: string, code: ProviderErrorCode | "internal") {
  await db().query(
    "update searches set status = 'failed', error_code = $2, updated_at = now(), completed_at = now() where id = $1 and status = 'running'",
    [id, code],
  );
}

async function pooled<T, R>(items: T[], size: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const results = new Array<R>(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(size, items.length) }, async () => {
      while (next < items.length) {
        const i = next++;
        results[i] = await fn(items[i]!);
      }
    }),
  );
  return results;
}

/** When every query fails, the reason a user can act on is more useful than whichever came first. */
function overallError(executions: Execution[]): ProviderErrorCode {
  const codes = new Set(executions.map((e) => e.run.errorCode));
  const order: ProviderErrorCode[] = ["not_configured", "auth", "quota", "budget_exhausted", "rate_limited", "timeout", "no_answer", "unavailable", "invalid_response", "bad_request"];
  return order.find((c) => codes.has(c)) ?? "unavailable";
}

async function recordRequest(searchId: string, { run, attempts, httpStatus, meta }: Execution) {
  await db().query(
    `insert into provider_requests (search_id, seq, source, intent, keywords, keyword_mode, start_date, end_date, record_limit,
       status, cache_hit, attempts, http_status, provider_request_id, result_count, rejected_count, latency_ms,
       response_sha256, response_meta, error_code, requested_at, completed_at)
     values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22)`,
    [searchId, run.seq, run.source, run.intent, run.keywords, run.keywordMode, run.startDate, run.endDate, run.limit,
      run.status, run.cacheHit, attempts, httpStatus, run.providerRequestId, run.returned, run.rejected, run.latencyMs,
      run.responseSha256, meta ? JSON.stringify(meta) : null, run.errorCode, run.requestedAt, run.completedAt],
  );
  await db().query("update searches set queries_done = queries_done + 1, updated_at = now() where id = $1", [searchId]);
}

async function saveReport(tx: pg.PoolClient, userId: string, payload: ReportPayload, grouped: GroupedFinding[]) {
  const sealed = sealReport(payload);
  await tx.query(
    `insert into reports (id, search_id, user_id, payload, payload_sha256, logic_version, manifest, generated_at)
     values ($1,$2,$3,$4,$5,$6,$7,$8)`,
    [payload.reportId, payload.searchId, userId, sealed.text, sealed.sha256, payload.logicVersion, JSON.stringify(sealed.manifest), payload.generatedAt],
  );
  // Sorted, so that two searches saving the same posts lock the rows in the same order.
  for (const { finding, record, contentKey } of [...grouped].sort((a, b) => a.finding.recordId.localeCompare(b.finding.recordId))) {
    const { rows } = await tx.query<{ id: string }>(
      `insert into source_records (platform, external_id, url, published_at, excerpt, community, engagement, author_hash, content_sha256)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9)
       on conflict (platform, external_id) do update set engagement = excluded.engagement, last_seen_at = now()
       returning id`,
      [record.platform, record.externalId, record.url, record.publishedAt, finding.excerpt, record.community,
        JSON.stringify(record.engagement), record.authorHash, sha256(contentKey)],
    );
    await tx.query(
      `insert into findings (id, report_id, source_record_id, match_status, match_reasons, needs_review, signal, from_seller, query_seqs, duplicate_count, relevance)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
      [finding.id, payload.reportId, rows[0]!.id, finding.match.status, JSON.stringify(finding.match.reasons), finding.match.needsReview,
        finding.signal, finding.fromSeller, finding.querySeqs, finding.duplicates.length, finding.relevance],
    );
    for (const hit of finding.categories) {
      await tx.query("insert into finding_categories (finding_id, category, evidence) values ($1,$2,$3)", [finding.id, hit.category, hit.evidence]);
    }
  }
}

/** Runs a search to the end. Each stage is written to the database when its work starts. */
export async function runSearch(
  input: { searchId: string; userId: string; seller: Seller; windowDays: number },
  provider?: SocialSearchProvider,
): Promise<{ reportId: string } | { error: string }> {
  const { searchId, userId, seller, windowDays } = input;
  const startedAt = new Date();
  try {
    const source = provider ?? sn13();
    const e = env();
    const plan = planQueries(seller, { maxQueries: e.SN13_MAX_QUERIES, limit: e.SN13_RECORDS_PER_QUERY, wideLimit: e.SN13_WIDE_RECORDS, windowDays, now: startedAt });
    await db().query("update searches set stage = 'querying', queries_total = $2, updated_at = now() where id = $1", [searchId, plan.length]);

    const executions = await pooled(plan, e.SN13_CONCURRENCY, async (query) => {
      const execution = await executeQuery(source, query);
      await recordRequest(searchId, execution);
      return execution;
    });
    const succeeded = executions.filter((x) => x.run.status === "success");
    if (succeeded.length === 0) {
      const code = overallError(executions);
      await failSearch(searchId, code);
      log.warn("search failed", { searchId, code });
      return { error: code };
    }

    await setStage(searchId, "reviewing");
    const { reviewed: byRules, unique, unrelated } = reviewRecords(
      seller,
      succeeded.map((x) => ({ seq: x.run.seq, records: x.records })),
      (platform) => (seller.handle ? authorKey(platform, seller.handle) : null),
      startedAt,
    );

    const { reviewed, tone } = await readTone(searchId, seller, byRules, startedAt);

    await setStage(searchId, "grouping");
    const { grouped, duplicates } = groupFindings(seller, reviewed, randomUUID);

    await setStage(searchId, "reporting");
    const processing: Processing = {
      recordsReturned: executions.reduce((n, x) => n + x.run.returned, 0),
      recordsRejected: executions.reduce((n, x) => n + x.run.rejected, 0),
      uniqueRecords: unique,
      unrelatedExcluded: unrelated,
      duplicatesGrouped: duplicates,
      queriesSucceeded: succeeded.length,
      queriesFailed: executions.length - succeeded.length,
    };
    const reportId = randomUUID();
    const payload: ReportPayload = {
      schema: "beforeyoupay.report/1",
      reportId, searchId, seller,
      window: { days: windowDays, from: plan[0]!.startDate, to: plan[0]!.endDate },
      provider: {
        id: "SN13", name: "Bittensor Data Universe (subnet 13), through the Macrocosmos API", netuid: 13,
        endpoint: new URL(e.SN13_BASE_URL).host, testData: !isOfficialProvider(),
      },
      tone,
      logicVersion: LOGIC_VERSION,
      searchedAt: startedAt.toISOString(),
      generatedAt: new Date().toISOString(),
      partial: processing.queriesFailed > 0,
      queries: executions.map((x) => x.run),
      processing,
      summary: summarize(grouped, startedAt),
      findings: grouped.map((g) => g.finding),
    };
    await transaction(async (tx) => {
      await saveReport(tx, userId, payload, grouped);
      await tx.query(
        "update searches set status = 'completed', stage = 'done', processing = $2, updated_at = now(), completed_at = now() where id = $1",
        [searchId, JSON.stringify(processing)],
      );
    });
    log.info("search completed", { searchId, reportId, ms: Date.now() - startedAt.getTime(), ...processing, findings: grouped.length });
    return { reportId };
  } catch (error) {
    const code = error instanceof Error && "code" in error && error.name === "ProviderError" ? (error.code as ProviderErrorCode) : "internal";
    log.error("search stopped", { searchId, code, error: error instanceof Error ? error.message : String(error) });
    await failSearch(searchId, code).catch(() => undefined);
    return { error: code };
  }
}

export type SearchStatus = {
  id: string; status: "running" | "completed" | "failed"; stage: Stage; queriesDone: number; queriesTotal: number;
  errorCode: string | null; sellerName: string; createdAt: string; completedAt: string | null; reportId: string | null;
};

export async function getSearch(userId: string, searchId: string): Promise<SearchStatus | null> {
  // A restart kills the in-process job. Report that instead of showing progress forever.
  await db().query(
    `update searches set status = 'failed', error_code = 'interrupted', completed_at = now()
     where id = $1 and status = 'running' and updated_at < now() - make_interval(secs => $2)`,
    [searchId, Math.ceil(env().SN13_TIMEOUT_MS / 1000) + 60],
  );
  const { rows } = await db().query(
    `select s.*, e.name as seller_name, r.id as report_id from searches s
     join seller_entities e on e.id = s.seller_entity_id left join reports r on r.search_id = s.id
     where s.id = $1 and s.user_id = $2`,
    [searchId, userId],
  );
  const s = rows[0];
  if (!s) return null;
  return {
    id: s.id, status: s.status, stage: s.stage, queriesDone: s.queries_done, queriesTotal: s.queries_total, errorCode: s.error_code,
    sellerName: s.seller_name, createdAt: s.created_at.toISOString(), completedAt: s.completed_at?.toISOString() ?? null, reportId: s.report_id,
  };
}

/** Deletes expired data. Cheap enough to run with any search. */
export async function purgeExpired(): Promise<void> {
  const e = env();
  const keep = e.SHOWCASE_REPORT_ID ?? null;
  await db().query("delete from provider_cache where expires_at < now()");
  await db().query("delete from rate_limits where window_start < now() - interval '2 days'");
  await db().query(
    `delete from searches s where s.created_at < now() - make_interval(days => $1)
     and not exists (select 1 from reports r where r.search_id = s.id and r.id = $2)`,
    [e.RETENTION_DAYS, keep],
  );
  await db().query(
    `delete from source_records s where s.last_seen_at < now() - interval '1 day'
     and not exists (select 1 from findings f where f.source_record_id = s.id)`,
  );
  await db().query(
    `delete from users u where u.last_seen_at < now() - make_interval(days => $1)
     and not exists (select 1 from watchlists w where w.user_id = u.id)
     and not exists (select 1 from searches s where s.user_id = u.id)`,
    [e.RETENTION_DAYS],
  );
}
