import "server-only";
import { sha256 } from "../crypto";
import { env } from "../env";
import { envelope, hasEnvelope, toSourceRecord } from "./schema";
import { sn13Fetch } from "./transport";
import { ProviderError, type ProviderErrorCode, type Sn13Query, type Sn13Result, type SocialSearchProvider, type SourceRecord } from "./types";

/** Documented HTTP+JSON form of the Sn13Service/OnDemandData RPC. See docs/SN13_INTEGRATION.md. */
export const SN13_PATH = "/sn13.v1.Sn13Service/OnDemandData";
const MAX_ATTEMPTS = 3;
const MAX_RESPONSE_BYTES = 8 * 1024 * 1024;
const RETRYABLE: ReadonlySet<ProviderErrorCode> = new Set(["rate_limited", "unavailable"]);

export type Sn13ClientOptions = {
  apiKey: string;
  baseUrl: string;
  timeoutMs: number;
  /** First retry delay. Later ones double. */
  backoffMs?: number;
  fetch?: typeof fetch;
};

function classify(status: number, body: string): ProviderErrorCode {
  // Connect/gRPC-gateway errors are JSON: { "code": "unauthenticated", "message": "..." }
  let code = "";
  try {
    code = String((JSON.parse(body) as { code?: unknown }).code ?? "");
  } catch {
    // Plain-text or HTML error page.
  }
  // Seen live: a wrong key answers HTTP 500, code "internal", "authentication failed with status 500: ... Invalid token".
  if (/authentication failed|validating an api key/i.test(body)) return "auth";
  if (status === 402 || /credit|billing|insufficient|quota/i.test(body)) return "quota";
  if (status === 401 || status === 403 || code === "unauthenticated" || code === "permission_denied") return "auth";
  if (status === 429 || code === "resource_exhausted") return "rate_limited";
  if (status === 408 || status === 504 || code === "deadline_exceeded") return "timeout";
  if (status >= 500) return "unavailable";
  return "bad_request";
}

async function readBounded(response: Response): Promise<string> {
  if (!response.body) return "";
  const chunks: Uint8Array[] = [];
  let size = 0;
  for await (const chunk of response.body as unknown as AsyncIterable<Uint8Array>) {
    size += chunk.byteLength;
    if (size > MAX_RESPONSE_BYTES) throw new ProviderError("invalid_response", "SN13 response was larger than the size limit");
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString("utf8");
}

export class Sn13Client implements SocialSearchProvider {
  constructor(private readonly options: Sn13ClientOptions) {}

  async search(query: Sn13Query): Promise<Sn13Result> {
    const started = Date.now();
    const deadline = started + this.options.timeoutMs;
    for (let attempt = 1; ; attempt++) {
      try {
        const result = await this.attempt(query, deadline);
        return { ...result, attempts: attempt, latencyMs: Date.now() - started };
      } catch (error) {
        const failure =
          error instanceof ProviderError ? error : new ProviderError("unavailable", "SN13 could not be reached");
        const delay = (this.options.backoffMs ?? 800) * 2 ** (attempt - 1) * (0.75 + Math.random() / 2);
        if (!RETRYABLE.has(failure.code) || attempt >= MAX_ATTEMPTS || Date.now() + delay >= deadline) {
          throw new ProviderError(failure.code, failure.message, {
            ...failure.details,
            attempts: attempt,
            latencyMs: Date.now() - started,
          });
        }
        await new Promise((resolve) => setTimeout(resolve, delay));
      }
    }
  }

  private async attempt(query: Sn13Query, deadline: number) {
    const signal = AbortSignal.timeout(Math.max(1, deadline - Date.now()));
    let response: Response;
    let body: string;
    try {
      response = await (this.options.fetch ?? sn13Fetch)(new URL(SN13_PATH, this.options.baseUrl), {
        method: "POST",
        headers: {
          authorization: `Bearer ${this.options.apiKey}`,
          "content-type": "application/json",
          accept: "application/json",
          "x-source": "beforeyoupay",
        },
        // Field names and source names as in the official curl example.
        body: JSON.stringify({
          source: query.source === "x" ? "X" : "Reddit",
          usernames: [],
          keywords: query.keywords,
          start_date: query.startDate,
          end_date: query.endDate,
          limit: query.limit,
          keyword_mode: query.keywordMode,
        }),
        signal,
        redirect: "error",
        cache: "no-store",
      });
      body = await readBounded(response);
    } catch (error) {
      if (error instanceof ProviderError) throw error;
      if (signal.aborted) throw new ProviderError("timeout", "SN13 did not answer in time");
      throw new ProviderError("unavailable", "SN13 could not be reached");
    }

    const providerRequestId = response.headers.get("x-request-id") ?? response.headers.get("x-correlation-id");
    const details = { httpStatus: response.status, providerRequestId };
    if (!response.ok) {
      const code = classify(response.status, body);
      throw new ProviderError(code, `SN13 answered with HTTP ${response.status}`, details);
    }

    let json: unknown;
    try {
      json = JSON.parse(body);
    } catch {
      throw new ProviderError("invalid_response", "SN13 sent a response that is not JSON", details);
    }
    if (json && typeof json === "object" && Object.keys(json).length === 0) throw new ProviderError("no_answer", "SN13 returned an empty answer", details);
    const parsed = envelope.safeParse(json);
    if (!parsed.success || !hasEnvelope(json)) {
      // Field names and size only, so an unknown shape can be diagnosed without logging content.
      const shape = `${body.length} bytes, fields: ${json && typeof json === "object" ? Object.keys(json).slice(0, 10).join(",") || "none" : typeof json}`;
      throw new ProviderError("invalid_response", "SN13 sent an unexpected response shape", { ...details, shape });
    }
    if (parsed.data.status && parsed.data.status.toLowerCase() !== "success") {
      throw new ProviderError("unavailable", "SN13 reported an error for this query", details);
    }

    const rows = parsed.data.data.slice(0, query.limit);
    const records = rows.map((r) => toSourceRecord(query.source, r)).filter((r): r is SourceRecord => r !== null);
    const meta = Object.fromEntries(
      Object.entries(parsed.data.meta)
        .filter((e): e is [string, number | boolean | string] => ["number", "boolean", "string"].includes(typeof e[1]))
        .slice(0, 20)
        .map(([k, v]) => [k, typeof v === "string" ? v.slice(0, 120) : v]),
    );
    return {
      records,
      rejected: rows.length - records.length,
      httpStatus: response.status,
      providerRequestId,
      responseSha256: sha256(body),
      meta,
    };
  }
}

/** The configured client. Throws when there is no API key: there is no other data source to fall back to. */
export function sn13(): SocialSearchProvider {
  const e = env();
  if (!e.MACROCOSMOS_API_KEY) throw new ProviderError("not_configured", "No SN13 API key is configured");
  return new Sn13Client({ apiKey: e.MACROCOSMOS_API_KEY, baseUrl: e.SN13_BASE_URL, timeoutMs: e.SN13_TIMEOUT_MS });
}

export const isProviderConfigured = () => Boolean(env().MACROCOSMOS_API_KEY);
