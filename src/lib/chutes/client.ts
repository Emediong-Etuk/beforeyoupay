import "server-only";
import { sha256 } from "../crypto";
import { env } from "../env";
import { PROMPT, parseReadings, type Reading, type ToneInput } from "./tone";

export type ToneErrorCode = "auth" | "quota" | "rate_limited" | "timeout" | "unavailable" | "bad_request" | "invalid_response" | "budget_exhausted" | "no_model";

/** One request to Chutes. Failed requests stay in the report, like failed SN13 queries. */
export type ToneRequest = {
  seq: number; model: string | null; posts: number; accepted: number; status: "success" | "error"; errorCode: ToneErrorCode | null;
  latencyMs: number; requestedAt: string; providerRequestId: string | null; responseSha256: string | null;
};

export class ToneError extends Error {
  constructor(readonly code: ToneErrorCode, readonly model: string | null = null) {
    super(code);
    this.name = "ToneError";
  }
}

export type ChutesOptions = {
  apiKey: string; baseUrl: string; timeoutMs: number;
  /** In order of preference, without the maker's name or a "-TEE" ending. */
  models: string[];
  fetch?: typeof fetch;
  /** Extra request fields. Used only by the evaluation. */
  extra?: Record<string, unknown>;
};

const MAX_RESPONSE_BYTES = 1024 * 1024;
const plainName = (id: string) => id.toLowerCase().split("/").pop()!.replace(/[-:]tee$/, "");
const isTee = (id: string) => /[-:]tee$/i.test(id);

function errorFor(status: number): ToneErrorCode {
  if (status === 401 || status === 403) return "auth";
  if (status === 402) return "quota";
  if (status === 429) return "rate_limited";
  if (status === 408 || status === 504) return "timeout";
  return status >= 500 ? "unavailable" : "bad_request";
}

/** Chutes' OpenAI-compatible API. Bittensor subnet 64 miners run the models. */
export class ChutesClient {
  private ids: string[] | undefined;
  constructor(private readonly options: ChutesOptions) {}

  private async call(path: string, signal: AbortSignal, body?: unknown): Promise<{ response: Response; text: string }> {
    try {
      const response = await (this.options.fetch ?? fetch)(`${this.options.baseUrl.replace(/\/$/, "")}${path}`, {
        method: body ? "POST" : "GET",
        headers: { authorization: `Bearer ${this.options.apiKey}`, accept: "application/json", ...(body ? { "content-type": "application/json" } : {}) },
        body: body ? JSON.stringify(body) : undefined, signal, redirect: "error", cache: "no-store",
      });
      const text = await response.text();
      if (text.length > MAX_RESPONSE_BYTES && body) throw new ToneError("invalid_response");
      return { response, text };
    } catch (error) {
      if (error instanceof ToneError) throw error;
      throw new ToneError(signal.aborted ? "timeout" : "unavailable");
    }
  }

  /** Every model id that Chutes serves now. */
  async served(signal = AbortSignal.timeout(8000)): Promise<string[]> {
    const { response, text } = await this.call("/v1/models", signal);
    if (!response.ok) throw new ToneError(errorFor(response.status));
    try {
      return (JSON.parse(text) as { data: { id: string }[] }).data.map((m) => String(m.id));
    } catch {
      throw new ToneError("invalid_response");
    }
  }

  /** The wanted models among them, by their current ids. Ids change, so they are looked up. */
  async available(signal = AbortSignal.timeout(8000)): Promise<string[]> {
    if (this.ids) return this.ids;
    const served = await this.served(signal);
    // A model can be served as a confidential-computing copy, an ordinary one, or both. The first kind is tried first.
    const ids = this.options.models.flatMap((want) => served.filter((id) => plainName(id) === want.toLowerCase()).sort((a, b) => Number(isTee(b)) - Number(isTee(a))));
    if (ids.length === 0) throw new ToneError("no_model");
    return (this.ids = ids);
  }

  /** Reads one batch. Tries the next model when one is slow, busy or sends something unusable. */
  async read(sellerName: string, posts: ToneInput[]): Promise<{ readings: Map<string, Reading>; model: string; providerRequestId: string | null; responseSha256: string }> {
    const deadline = Date.now() + this.options.timeoutMs;
    const models = await this.available(AbortSignal.timeout(Math.min(8000, this.options.timeoutMs)));
    let last = new ToneError("unavailable");
    for (const [i, model] of models.entries()) {
      const left = deadline - Date.now();
      if (left < 500) break;
      try {
        // The first model gets most of the time, but never all of it.
        const signal = AbortSignal.timeout(i < models.length - 1 ? Math.floor(left * 0.6) : left);
        const { response, text } = await this.call("/v1/chat/completions", signal, {
          model, temperature: 0, max_tokens: 4000, stream: false, response_format: { type: "json_object" },
          chat_template_kwargs: { enable_thinking: false },
          messages: [
            { role: "system", content: PROMPT },
            { role: "user", content: JSON.stringify({ seller: sellerName, posts: posts.map((p, n) => ({ n: n + 1, text: p.text })) }) },
          ],
          ...this.options.extra,
        });
        if (!response.ok) throw new ToneError(errorFor(response.status), model);
        const readings = parseReadings(text, posts);
        if (!readings) throw new ToneError("invalid_response", model);
        return { readings, model, providerRequestId: response.headers.get("x-request-id") ?? response.headers.get("x-chutes-invocationid"), responseSha256: sha256(text) };
      } catch (error) {
        last = new ToneError(error instanceof ToneError ? error.code : "unavailable", model);
        if (last.code === "auth" || last.code === "quota") break;
      }
    }
    throw last;
  }
}

let shared: { key: string; client: ChutesClient } | undefined;

/** Null without a key. Tone is then read by the word rules, and the report says so. */
export function chutes(): ChutesClient | null {
  const e = env();
  if (!e.CHUTES_API_KEY) return null;
  const key = `${e.CHUTES_API_KEY}\0${e.CHUTES_BASE_URL}\0${e.CHUTES_MODELS}`;
  if (shared?.key !== key) {
    shared = { key, client: new ChutesClient({ apiKey: e.CHUTES_API_KEY, baseUrl: e.CHUTES_BASE_URL, timeoutMs: e.CHUTES_TIMEOUT_MS, models: e.CHUTES_MODELS.split(",").map((m) => m.trim()).filter(Boolean) }) };
  }
  return shared.client;
}
