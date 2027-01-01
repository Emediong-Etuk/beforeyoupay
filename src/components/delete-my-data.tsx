"use client";
import { useState } from "react";
import { api, messageOf } from "./api";

export function DeleteMyData() {
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  async function remove() {
    if (!confirm("Delete all searches, reports and watchlist entries linked to this browser? This can't be undone.")) return;
    setBusy(true);
    try {
      const { deleted } = await api<{ deleted: boolean }>("/api/v1/session", { method: "DELETE" });
      setMessage(deleted ? "Deleted. Nothing is linked to this browser any more." : "There was nothing stored for this browser.");
    } catch (e) {
      setMessage(messageOf(e));
    } finally {
      setBusy(false);
    }
  }
  return <div><button className="btn-quiet" disabled={busy} onClick={remove}>Delete my data</button><p role="status" className="mt-2 min-h-6">{message}</p></div>;
}
