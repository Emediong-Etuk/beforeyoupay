import { createHash } from "node:crypto";
import { sn13Fetch } from "./transport.ts";

// The feasibility check: six real queries against SN13, with people's details removed from what is returned.
// Used by scripts/sn13-spike.mjs and by the token-protected /api/v1/internal/sn13-sample endpoint.

export const SN13_ENDPOINT = "https://constellation.api.cloud.macrocosmos.ai/sn13.v1.Sn13Service/OnDemandData";
const daysAgo = (n: number) => new Date(Date.now() - n * 864e5).toISOString();

export type SampleQuery = { source: "X" | "Reddit"; keywords: string[]; keyword_mode: "any" | "all"; start_date: string; end_date?: string; limit: number };

const queries = (): Record<string, SampleQuery> => ({
  "known-business-x": { source: "X", keywords: ["Jumia"], keyword_mode: "any", start_date: daysAgo(30), limit: 10 },
  "seller-handle-x": { source: "X", keywords: ["@JumiaNigeria"], keyword_mode: "any", start_date: daysAgo(90), limit: 10 },
  "delivery-complaint-x": { source: "X", keywords: ["Jumia", "delivery"], keyword_mode: "all", start_date: daysAgo(365), limit: 10 },
  "positive-x": { source: "X", keywords: ["Jumia", "recommend"], keyword_mode: "all", start_date: daysAgo(365), limit: 10 },
  "known-business-reddit": { source: "Reddit", keywords: ["r/all", "Jumia"], keyword_mode: "all", start_date: daysAgo(365), limit: 10 },
  "no-subreddit-reddit": { source: "Reddit", keywords: ["Jumia"], keyword_mode: "any", start_date: daysAgo(365), limit: 10 },
});

// Names, handles, bios and pictures are not needed to document the shape.
const PERSONAL = /^(username|display_name|user_display_name|user_description|user_location|profile_image_url|cover_picture_url|user_id|in_reply_to.*|media)$/;

export function sanitise(value: unknown, name = ""): unknown {
  if (PERSONAL.test(name)) return value == null ? value : "[removed]";
  if (Array.isArray(value)) return value.map((v) => sanitise(v, name));
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, name === "user" && k === "id" ? "[removed]" : sanitise(v, k)]));
  }
  if (typeof value === "string") {
    return value.replace(/@\w+/g, "@[removed]").replace(/(x\.com|twitter\.com)\/\w+\//g, "$1/[removed]/")
      .replace(/[\w.+-]+@[\w-]+\.\w[\w.]*/g, "[email removed]").replace(/(?<![\w/.-])\+?\d(?:[\s().-]?\d){8,15}(?![\w/-])/g, "[number removed]");
  }
  return value;
}

export type Sample = { name: string; request: object; httpStatus: number | null; latencyMs: number; rows: number; responseSha256: string | null; response?: unknown; error?: string };

export async function runSamples(apiKey: string, timeoutMs: number, custom?: SampleQuery[], doFetch: typeof fetch = sn13Fetch): Promise<Sample[]> {
  return Promise.all(Object.entries(custom ? Object.fromEntries(custom.map((q, i) => [`custom-${i + 1}`, q])) : queries()).map(async ([name, query]): Promise<Sample> => {
    const request = { usernames: [], end_date: new Date().toISOString(), ...query };
    const started = Date.now();
    const base = { name, request };
    try {
      const response = await doFetch(SN13_ENDPOINT, {
        method: "POST",
        headers: { authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
        body: JSON.stringify(request),
        signal: AbortSignal.timeout(timeoutMs),
      });
      const body = await response.text();
      const done = { ...base, httpStatus: response.status, latencyMs: Date.now() - started, responseSha256: createHash("sha256").update(body).digest("hex") };
      let json: { data?: unknown[] } | null = null;
      try { json = JSON.parse(body); } catch { /* Reported below. */ }
      if (!response.ok || !json) return { ...done, rows: 0, error: body.slice(0, 300) };
      const rows = Array.isArray(json.data) ? json.data : [];
      return { ...done, rows: rows.length, response: { ...(sanitise(json) as object), data: sanitise(rows.slice(0, 2)) } };
    } catch (error) {
      const e = error as Error & { cause?: { code?: string } };
      return { ...base, httpStatus: null, latencyMs: Date.now() - started, rows: 0, responseSha256: null, error: `${e.name}: ${e.cause?.code ?? e.message}` };
    }
  }));
}
