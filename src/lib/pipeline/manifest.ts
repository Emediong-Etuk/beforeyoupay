import "server-only";
import { sha256 } from "../crypto";
import { canonicalJson } from "./canonical";
import type { ReportPayload } from "./report";

export type Manifest = {
  schema: "beforeyoupay.manifest/1";
  searchId: string;
  reportId: string;
  provider: ReportPayload["provider"];
  queries: { seq: number; source: string; keywords: string[]; requestedAt: string; completedAt: string; status: string; cacheHit: boolean; providerRequestId: string | null; responseSha256: string | null }[];
  tone: { provider: string; version: string; requests: { seq: number; model: string | null; status: string; providerRequestId: string | null; responseSha256: string | null }[] } | null;
  sourceRecordIds: string[];
  generatedAt: string;
  logicVersion: string;
  payload: { algorithm: "SHA-256"; canonicalization: string; sha256: string; bytes: number };
  onChain: { transaction: null; note: string };
};

export function sealReport(payload: ReportPayload): { text: string; sha256: string; manifest: Manifest } {
  const text = canonicalJson(payload);
  const hash = sha256(text);
  return {
    text,
    sha256: hash,
    manifest: {
      schema: "beforeyoupay.manifest/1",
      searchId: payload.searchId,
      reportId: payload.reportId,
      provider: payload.provider,
      queries: payload.queries.map((q) => ({
        seq: q.seq, source: q.source, keywords: q.keywords, requestedAt: q.requestedAt, completedAt: q.completedAt,
        status: q.status, cacheHit: q.cacheHit, providerRequestId: q.providerRequestId, responseSha256: q.responseSha256,
      })),
      tone: payload.tone
        ? {
            provider: payload.tone.provider.name, version: payload.tone.version,
            requests: payload.tone.requests.map((r) => ({ seq: r.seq, model: r.model, status: r.status, providerRequestId: r.providerRequestId, responseSha256: r.responseSha256 })),
          }
        : null,
      sourceRecordIds: payload.findings.map((f) => f.recordId),
      generatedAt: payload.generatedAt,
      logicVersion: payload.logicVersion,
      payload: {
        algorithm: "SHA-256",
        canonicalization: "JSON, UTF-8, object keys sorted, no whitespace",
        sha256: hash,
        bytes: Buffer.byteLength(text, "utf8"),
      },
      onChain: {
        transaction: null,
        note: "Querying SN13 is an API request, not a blockchain transaction. The hash shows that this report has not changed since it was generated. It does not show that any post is true.",
      },
    },
  };
}
