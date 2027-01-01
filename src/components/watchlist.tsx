"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import type { WatchItem } from "@/lib/watchlist";
import { api, messageOf } from "./api";
import { formatDate, MATCH, PLATFORM, SIGNAL } from "./format";

export function Watchlist({ items, monitorAvailable }: { items: WatchItem[]; monitorAvailable: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const act = (fn: () => Promise<unknown>) => () => start(async () => {
    setError(null);
    try { await fn(); } catch (e) { setError(messageOf(e)); }
    router.refresh();
  });

  if (items.length === 0) {
    return (
      <div className="mt-10 rounded-2xl border border-line bg-card p-7">
        <h2 className="text-2xl">No sellers saved yet</h2>
        <p className="mt-2 text-soft">Run a search, then choose “Save seller” on the report.</p>
        <Link href="/search" className="btn-primary mt-5">Search for a seller</Link>
      </div>
    );
  }
  return (
    <>
      <p className="mt-6 rounded-lg border border-edge px-4 py-3"><strong>No alert does not mean a seller is safe.</strong> It only means that no new matching post was found on X or Reddit.</p>
      {!monitorAvailable && <p className="mt-3 rounded-lg bg-mixed-wash px-4 py-3 text-mixed">Scheduled checks are not running on this deployment yet. You can turn alerts on now, and checks will start once they are.</p>}
      {error && <p role="alert" className="mt-4 rounded-lg bg-problem-wash px-4 py-3 text-problem">{error}</p>}
      <ul className="mt-8 space-y-5">
        {items.map((item) => {
          const unread = item.alerts.filter((a) => !a.read).length;
          return (
            <li key={item.id} className="rounded-2xl border border-line bg-card p-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h2 className="text-2xl break-words">{item.seller.name}</h2>
                  <p className="text-base text-soft">{[item.seller.handle && `@${item.seller.handle}`, item.seller.domain, item.seller.location].filter(Boolean).join(", ") || "Name only"}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {item.latestReportId && <Link className="btn-quiet" href={`/reports/${item.latestReportId}`}>Latest report</Link>}
                  <button className="btn-quiet" disabled={pending} onClick={act(() => api(`/api/v1/watchlist/${item.id}`, { method: "DELETE" }))}>Remove<span className="sr-only"> {item.seller.name}</span></button>
                </div>
              </div>
              <label className="mt-4 flex items-start gap-3">
                <input type="checkbox" className="mt-1 size-5 accent-accent" checked={item.monitoring} disabled={pending}
                  onChange={(e) => { const monitoring = e.target.checked; act(() => api(`/api/v1/watchlist/${item.id}`, { method: "PATCH", body: { monitoring } }))(); }} />
                <span><span className="font-semibold">Alert me here about new posts</span><br />
                  <span className="text-base text-soft">{item.monitoring ? `Checked about once a day. Last checked ${formatDate(item.lastCheckedAt)}. Untick to stop.` : "Off. If you turn this on, we check about once a day and show new posts on this page."}</span></span>
              </label>
              {item.alerts.length > 0 && (
                <div className="mt-5 border-t border-line pt-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h3 className="text-lg">New posts{unread > 0 && ` (${unread} unread)`}</h3>
                    {unread > 0 && <button className="link" disabled={pending} onClick={act(() => api(`/api/v1/watchlist/${item.id}`, { method: "PATCH", body: { alertsRead: true } }))}>Mark as read</button>}
                  </div>
                  <ul className="mt-3 space-y-4">
                    {item.alerts.map((a) => (
                      <li key={a.id}>
                        <p className="text-base text-soft">{SIGNAL[a.finding.signal].label}, {MATCH[a.finding.match].label.toLowerCase()}, {PLATFORM[a.finding.platform]}, {formatDate(a.finding.publishedAt)}</p>
                        <p className="break-words">{a.finding.excerpt}</p>
                        {a.finding.url ? <a className="link" href={a.finding.url} target="_blank" rel="noopener noreferrer nofollow ugc">Open on {PLATFORM[a.finding.platform]}</a> : <span className="text-soft">Link not provided</span>}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </>
  );
}
