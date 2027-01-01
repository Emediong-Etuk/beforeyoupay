"use client";
import { useState } from "react";

/** Downloads the exact report bytes and hashes them in the browser. */
export function IntegrityCheck({ reportId, sha256, logicVersion }: { reportId: string; sha256: string; logicVersion: string }) {
  const [state, setState] = useState<"idle" | "busy" | "match" | "differs" | "error">("idle");
  async function check() {
    setState("busy");
    try {
      const response = await fetch(`/api/v1/reports/${reportId}/payload`);
      if (!response.ok) throw new Error();
      const digest = await crypto.subtle.digest("SHA-256", await response.arrayBuffer());
      const hex = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
      setState(hex === sha256 ? "match" : "differs");
    } catch {
      setState("error");
    }
  }
  const messages = {
    idle: null, busy: "Checking…",
    match: "The hash matches. The stored report has not changed since it was made.",
    differs: "The hash does not match. Don't rely on this copy of the report.",
    error: "The check could not run. Try again.",
  };
  return (
    <div className="mt-7 max-w-3xl">
      <h3 className="text-lg">Report fingerprint</h3>
      <p className="mt-2 font-mono text-base break-all">{sha256}</p>
      <p className="mt-2 text-base text-soft">This SHA-256 hash covers the whole report, made with rules version {logicVersion}. It can show that the report has not been altered. It can&apos;t show that any post is true. Searching SN13 is an API request, not a blockchain transaction, so there is no transaction to show.</p>
      <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2">
        <button className="btn-quiet" onClick={check} disabled={state === "busy"}>Check the hash</button>
        <a className="link" href={`/api/v1/reports/${reportId}/manifest`}>Manifest</a>
        <a className="link" href={`/api/v1/reports/${reportId}/payload`}>Full report data</a>
      </div>
      <p role="status" className={`mt-3 min-h-6 ${state === "match" ? "text-positive" : state === "differs" || state === "error" ? "text-problem" : "text-soft"}`}>{messages[state]}</p>
    </div>
  );
}
