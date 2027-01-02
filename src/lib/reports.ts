import "server-only";
import { db } from "./db";
import { env } from "./env";
import type { Manifest } from "./pipeline/manifest";
import type { ReportPayload } from "./pipeline/report";

export type StoredReport = { payload: ReportPayload; payloadText: string; sha256: string; manifest: Manifest; shared: boolean; isOwner: boolean; sellerEntityId: string };

/** A report is visible to the browser that created it, or to anyone with its link once shared. */
export async function getReport(reportId: string, userId: string | null): Promise<StoredReport | null> {
  const { rows } = await db().query(
    `select r.payload, r.payload_sha256, r.manifest, r.shared, r.user_id, s.seller_entity_id
     from reports r join searches s on s.id = r.search_id
     where r.id = $1 and (r.shared or r.user_id = $2)`,
    [reportId, userId],
  );
  const r = rows[0];
  if (!r) return null;
  return {
    payload: JSON.parse(r.payload), payloadText: r.payload, sha256: r.payload_sha256, manifest: r.manifest, shared: r.shared,
    isOwner: r.user_id === userId, sellerEntityId: r.seller_entity_id,
  };
}

export async function setShared(reportId: string, userId: string, shared: boolean): Promise<boolean> {
  const { rowCount } = await db().query("update reports set shared = $3 where id = $1 and user_id = $2", [reportId, userId, shared]);
  return rowCount === 1;
}

/** Deletes the whole search: the report, its findings and its request log go with it. */
export async function deleteReport(reportId: string, userId: string): Promise<boolean> {
  const { rowCount } = await db().query(
    "delete from searches where id = (select search_id from reports where id = $1 and user_id = $2)",
    [reportId, userId],
  );
  return rowCount === 1;
}

export type ReportListItem = { id: string; sellerName: string; generatedAt: string; findings: number };

export async function listReports(userId: string): Promise<ReportListItem[]> {
  const { rows } = await db().query(
    `select r.id, r.generated_at, e.name, (select count(*)::int from findings f where f.report_id = r.id) as findings
     from reports r join searches s on s.id = r.search_id join seller_entities e on e.id = s.seller_entity_id
     where r.user_id = $1 and s.trigger = 'user' order by r.created_at desc limit 20`,
    [userId],
  );
  return rows.map((r) => ({ id: r.id, sellerName: r.name, generatedAt: r.generated_at.toISOString(), findings: r.findings }));
}

export async function showcaseReportId(): Promise<string | null> {
  const id = env().SHOWCASE_REPORT_ID;
  if (!id) return null;
  const { rowCount } = await db().query("select 1 from reports where id = $1 and shared", [id]);
  return rowCount ? id : null;
}

export async function addMatchFeedback(
  userId: string, reportId: string, findingId: string, verdict: "same_seller" | "different_seller" | "misread", note: string | null,
): Promise<boolean> {
  const { rowCount } = await db().query(
    `insert into match_feedback (finding_id, user_id, verdict, note)
     select f.id, $1, $4, $5 from findings f join reports r on r.id = f.report_id
     where f.id = $3 and r.id = $2 and (r.shared or r.user_id = $1)
     on conflict (finding_id, user_id) do update set verdict = excluded.verdict, note = excluded.note, created_at = now()`,
    [userId, reportId, findingId, verdict, note],
  );
  return rowCount === 1;
}

export type Metrics = {
  days: number; searches: number; completed: number; failed: number; medianReportSeconds: number | null; p95ReportSeconds: number | null;
  sn13Requests: number; sn13SuccessRate: number | null; medianQuerySeconds: number | null; cacheHitRate: number | null;
  findings: number; findingsWithLink: number | null; recordsPerReport: number | null; estimatedUsdPerReport: number | null; mismatchReports: number;
  lastSuccessAt: string | null;
  toneConfigured: boolean;
  toneRequests: number;
  toneSuccessRate: number | null;
  tonePostsRead: number;
  medianToneSeconds: number | null;
};

/** Aggregates only. Measured from this deployment's own request log. */
export async function getMetrics(): Promise<Metrics> {
  const days = Math.min(30, env().RETENTION_DAYS);
  const { rows } = await db().query(
    `with s as (select * from searches where created_at > now() - make_interval(days => $1)),
          p as (select p.* from provider_requests p join s on s.id = p.search_id),
          live as (select * from p where not cache_hit),
          t as (select r.* from tone_requests r join s on s.id = r.search_id),
          f as (select f.*, r.url from findings f join reports rp on rp.id = f.report_id join s on s.id = rp.search_id join source_records r on r.id = f.source_record_id)
     select (select count(*)::int from s) searches,
       (select count(*)::int from s where status = 'completed') completed,
       (select count(*)::int from s where status = 'failed') failed,
       (select percentile_cont(0.5) within group (order by extract(epoch from completed_at - created_at)) from s where status = 'completed')::float median_s,
       (select percentile_cont(0.95) within group (order by extract(epoch from completed_at - created_at)) from s where status = 'completed')::float p95_s,
       (select count(*)::int from live) requests,
       (select avg((status = 'success')::int)::float from live) success_rate,
       (select percentile_cont(0.5) within group (order by latency_ms) from live where status = 'success')::float median_ms,
       (select avg(cache_hit::int)::float from p) cache_rate,
       (select count(*)::int from f) findings,
       (select avg((url is not null)::int)::float from f) with_link,
       (select sum(result_count)::float from live) records,
       (select count(*)::int from match_feedback where verdict <> 'same_seller') mismatches,
       (select count(*)::int from t) tone_requests,
       (select avg((status = 'success')::int)::float from t) tone_rate,
       (select sum(accepted)::int from t) tone_posts,
       (select percentile_cont(0.5) within group (order by latency_ms) from t where status = 'success')::float tone_ms,
       (select max(completed_at) from live where status = 'success') last_success`,
    [days],
  );
  const r = rows[0]!;
  const perReport = r.completed > 0 && r.records !== null ? r.records / r.completed : null;
  return {
    days, searches: r.searches, completed: r.completed, failed: r.failed, medianReportSeconds: r.median_s, p95ReportSeconds: r.p95_s,
    sn13Requests: r.requests, sn13SuccessRate: r.success_rate, medianQuerySeconds: r.median_ms === null ? null : r.median_ms / 1000,
    cacheHitRate: r.cache_rate, findings: r.findings, findingsWithLink: r.with_link, recordsPerReport: perReport,
    estimatedUsdPerReport: perReport === null ? null : (perReport / 1000) * env().SN13_USD_PER_1K_RECORDS,
    mismatchReports: r.mismatches, lastSuccessAt: r.last_success?.toISOString() ?? null,
    toneConfigured: Boolean(env().CHUTES_API_KEY), toneRequests: r.tone_requests, toneSuccessRate: r.tone_rate, tonePostsRead: r.tone_posts ?? 0,
    medianToneSeconds: r.tone_ms === null ? null : r.tone_ms / 1000,
  };
}
