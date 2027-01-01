"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, messageOf } from "./api";

export function ReportActions({ reportId, shared: initialShared, saved: initialSaved }: { reportId: string; shared: boolean; saved: boolean }) {
  const router = useRouter();
  const [shared, setShared] = useState(initialShared);
  const [saved, setSaved] = useState(initialSaved);
  const [message, setMessage] = useState<React.ReactNode>(null);
  const [busy, setBusy] = useState(false);

  const run = (fn: () => Promise<void>) => async () => {
    setBusy(true);
    try { await fn(); } catch (e) { setMessage(messageOf(e)); } finally { setBusy(false); }
  };
  const save = run(async () => {
    await api("/api/v1/watchlist", { method: "POST", body: { reportId } });
    setSaved(true);
    setMessage(<>Saved. Turn on alerts in your <Link className="link" href="/watchlist">watchlist</Link>.</>);
  });
  const share = run(async () => {
    const next = !shared;
    await api(`/api/v1/reports/${reportId}`, { method: "PATCH", body: { shared: next } });
    setShared(next);
    if (!next) return setMessage("Sharing is off. The link works only in this browser.");
    const copied = await navigator.clipboard?.writeText(location.href).then(() => true, () => false);
    setMessage(copied ? "Link copied. Anyone who has it can read this report." : "Sharing is on. Copy the address of this page to share it.");
  });
  const remove = run(async () => {
    if (!confirm("Delete this report? This can't be undone.")) return;
    await api(`/api/v1/reports/${reportId}`, { method: "DELETE" });
    router.replace("/search");
    router.refresh();
  });

  return (
    <div className="max-w-sm">
      <div className="flex flex-wrap gap-2">
        {saved ? <Link href="/watchlist" className="btn-quiet">In your watchlist</Link> : <button className="btn-primary" disabled={busy} onClick={save}>Save seller</button>}
        <button className="btn-quiet" disabled={busy} onClick={share}>{shared ? "Stop sharing" : "Share link"}</button>
        <button className="btn-quiet" disabled={busy} onClick={remove}>Delete</button>
      </div>
      <p role="status" className="mt-2 min-h-6 text-base text-soft">{message}</p>
    </div>
  );
}
