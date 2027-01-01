import "server-only";
import { sha256 } from "./crypto";
import { db, transaction } from "./db";
import { log } from "./log";
import { contentKey } from "./pipeline/dedupe";
import type { Finding, ReportPayload } from "./pipeline/report";
import type { Seller } from "./pipeline/seller";
import { createSearch, runSearch } from "./search-service";
import type { SocialSearchProvider } from "./sn13/types";

const MAX_ITEMS = 20;
const MONITOR_WINDOW_DAYS = 30;

export type WatchItem = {
  id: string; seller: Seller; createdAt: string; monitoring: boolean; lastCheckedAt: string | null; latestReportId: string | null;
  alerts: { id: string; createdAt: string; read: boolean; reportId: string | null; finding: AlertFinding }[];
};
type AlertFinding = Pick<Finding, "platform" | "url" | "publishedAt" | "excerpt" | "summary" | "signal"> & { match: Finding["match"]["status"] };

const SELLER_SQL = `json_build_object('name', e.name, 'location', e.location, 'context', e.product_context,
  'handle', (select value from seller_identifiers i where i.seller_entity_id = e.id and kind = 'handle' limit 1),
  'domain', (select value from seller_identifiers i where i.seller_entity_id = e.id and kind = 'domain' limit 1),
  'profileUrl', (select value from seller_identifiers i where i.seller_entity_id = e.id and kind = 'profile_url' limit 1))`;

/** The same content gets one alert per saved seller, even when it is reposted under another id. */
const alertKey = (f: Finding) =>
  sha256(contentKey({ platform: f.platform, externalId: "", url: null, publishedAt: null, title: null, text: f.excerpt, community: null, isRepost: false, engagement: {}, authorHash: null }));

export async function addToWatchlist(userId: string, reportId: string): Promise<{ id: string } | "not_found" | "full"> {
  return transaction(async (tx) => {
    await tx.query("select 1 from users where id = $1 for update", [userId]);
    const entity = await tx.query<{ id: string }>(
      "select s.seller_entity_id as id from reports r join searches s on s.id = r.search_id where r.id = $1 and r.user_id = $2",
      [reportId, userId],
    );
    if (!entity.rows[0]) return "not_found";
    const existing = await tx.query<{ id: string }>("select id from watchlists where user_id = $1 and seller_entity_id = $2", [userId, entity.rows[0].id]);
    if (existing.rows[0]) return existing.rows[0];
    const { rows: count } = await tx.query<{ n: number }>("select count(*)::int n from watchlists where user_id = $1", [userId]);
    if (count[0]!.n >= MAX_ITEMS) return "full";
    const { rows } = await tx.query<{ id: string }>("insert into watchlists (user_id, seller_entity_id) values ($1, $2) returning id", [userId, entity.rows[0].id]);
    await tx.query("insert into notification_preferences (watchlist_id) values ($1)", [rows[0]!.id]);
    return rows[0]!;
  });
}

export async function removeFromWatchlist(userId: string, id: string): Promise<boolean> {
  const { rowCount } = await db().query("delete from watchlists where id = $1 and user_id = $2", [id, userId]);
  return rowCount === 1;
}

export async function listWatchlist(userId: string): Promise<WatchItem[]> {
  const { rows } = await db().query(
    `select w.id, w.created_at, n.monitoring_enabled, n.last_checked_at, ${SELLER_SQL} as seller,
       (select r.id from reports r join searches s on s.id = r.search_id where s.seller_entity_id = e.id order by r.created_at desc limit 1) as report_id,
       coalesce((select json_agg(a) from (
         select v.id, v.created_at as "createdAt", v.read_at is not null as read, v.report_id as "reportId", v.finding
         from notification_events v where v.watchlist_id = w.id and v.kind = 'alert' order by v.created_at desc limit 20) a), '[]') as alerts
     from watchlists w join seller_entities e on e.id = w.seller_entity_id join notification_preferences n on n.watchlist_id = w.id
     where w.user_id = $1 order by w.created_at desc`,
    [userId],
  );
  return rows.map((r) => ({
    id: r.id, seller: r.seller, createdAt: r.created_at.toISOString(), monitoring: r.monitoring_enabled,
    lastCheckedAt: r.last_checked_at?.toISOString() ?? null, latestReportId: r.report_id, alerts: r.alerts,
  }));
}

/** Opting in records what is already known, so only later posts raise an alert. Opting out stops checks at once. */
export async function setMonitoring(userId: string, id: string, enabled: boolean): Promise<boolean> {
  return transaction(async (tx) => {
    const { rows } = await tx.query<{ seller_entity_id: string }>("select seller_entity_id from watchlists where id = $1 and user_id = $2 for update", [id, userId]);
    if (!rows[0]) return false;
    await tx.query(
      `update notification_preferences set monitoring_enabled = $2, updated_at = now(),
         opted_in_at = case when $2 then now() else null end, last_checked_at = case when $2 then now() else last_checked_at end
       where watchlist_id = $1`,
      [id, enabled],
    );
    if (enabled) {
      const reports = await tx.query<{ payload: string }>(
        "select r.payload from reports r join searches s on s.id = r.search_id where s.seller_entity_id = $1",
        [rows[0].seller_entity_id],
      );
      const known = new Set(reports.rows.flatMap((r) => (JSON.parse(r.payload) as ReportPayload).findings.map(alertKey)));
      await tx.query(
        "insert into notification_events (watchlist_id, kind, content_sha256) select $1, 'baseline', unnest($2::text[]) on conflict do nothing",
        [id, [...known]],
      );
    }
    return true;
  });
}

export async function markAlertsRead(userId: string, id: string): Promise<boolean> {
  const { rowCount } = await db().query(
    `update notification_events set read_at = coalesce(read_at, now())
     where kind = 'alert' and watchlist_id = (select id from watchlists where id = $1 and user_id = $2)`,
    [id, userId],
  );
  return (rowCount ?? 0) > 0;
}

/** Worth an alert: a described experience that plausibly concerns this seller. */
const alertable = (f: Finding) =>
  !f.fromSeller && (f.match.status === "confirmed" || f.match.status === "likely") && f.signal !== "neutral";

/** Checks the sellers that are due. Called by the protected monitor endpoint. */
export async function runMonitor(limit: number, minHours: number, provider?: SocialSearchProvider) {
  const { rows: due } = await db().query(
    `update notification_preferences set last_checked_at = now() where watchlist_id in (
       select watchlist_id from notification_preferences
       where monitoring_enabled and (last_checked_at is null or last_checked_at < now() - make_interval(hours => $2))
       order by last_checked_at nulls first limit $1 for update skip locked)
     returning watchlist_id`,
    [limit, minHours],
  );
  let alerts = 0;
  let failed = 0;
  for (const { watchlist_id: id } of due) {
    const { rows } = await db().query(
      `select w.user_id, e.id as entity_id, ${SELLER_SQL} as seller from watchlists w join seller_entities e on e.id = w.seller_entity_id where w.id = $1`,
      [id],
    );
    const w = rows[0];
    if (!w) continue;
    const searchId = await createSearch(w.user_id, w.entity_id, MONITOR_WINDOW_DAYS, "monitor");
    const result = await runSearch({ searchId, userId: w.user_id, seller: w.seller, windowDays: MONITOR_WINDOW_DAYS }, provider);
    if ("error" in result) {
      failed++;
      continue;
    }
    await db().query("update notification_preferences set last_search_id = $2 where watchlist_id = $1", [id, searchId]);
    const report = await db().query<{ payload: string }>("select payload from reports where id = $1", [result.reportId]);
    const payload = JSON.parse(report.rows[0]!.payload) as ReportPayload;
    for (const f of payload.findings) {
      const finding: AlertFinding = {
        platform: f.platform, url: f.url, publishedAt: f.publishedAt, excerpt: f.excerpt, summary: f.summary, signal: f.signal, match: f.match.status,
      };
      // The monitoring_enabled check covers someone opting out while this check was running.
      const { rowCount } = await db().query(
        `insert into notification_events (watchlist_id, kind, content_sha256, finding, report_id)
         select $1, $2, $3, $4, $5 from notification_preferences where watchlist_id = $1 and monitoring_enabled
         on conflict (watchlist_id, content_sha256) do nothing`,
        [id, alertable(f) ? "alert" : "baseline", alertKey(f), JSON.stringify(finding), result.reportId],
      );
      if (rowCount && alertable(f)) alerts++;
    }
  }
  log.info("monitor run", { checked: due.length, alerts, failed });
  return { checked: due.length, alerts, failed };
}
