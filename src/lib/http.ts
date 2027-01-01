import "server-only";
import { z } from "zod";
import { keyedHash } from "./crypto";
import { env } from "./env";
import { log } from "./log";

const MAX_BODY_BYTES = 8 * 1024;

export class ApiError extends Error {
  constructor(readonly status: number, readonly code: string, message: string, readonly extra: Record<string, unknown> = {}, readonly headers: Record<string, string> = {}) {
    super(message);
  }
}
export const notFound = () => new ApiError(404, "not_found", "Not found, or not available to this browser.");

export const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  Response.json(body, { status, headers: { "cache-control": "no-store", ...headers } });

/** Turns anything a handler throws into a safe response. Internal details go to the log only. */
export function handle<A extends unknown[]>(fn: (...args: A) => Promise<Response>) {
  return async (...args: A): Promise<Response> => {
    try {
      return await fn(...args);
    } catch (error) {
      if (error instanceof ApiError) return json({ error: { code: error.code, message: error.message, ...error.extra } }, error.status, error.headers);
      const requestId = crypto.randomUUID();
      log.error("request failed", { requestId, error: error instanceof Error ? error.message : String(error) });
      return json({ error: { code: "internal", message: "Something went wrong on our side. Try again shortly.", requestId } }, 500);
    }
  };
}

/** CSRF: with SameSite=Lax cookies, a write must also come from this site's own pages. */
export function assertSameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  const host = request.headers.get("host");
  const allowed = new Set([env().APP_ORIGIN?.replace(/\/$/, ""), host && `https://${host}`, process.env.NODE_ENV !== "production" && `http://${host}`]);
  if (!origin || !allowed.has(origin)) throw new ApiError(403, "bad_origin", "This request did not come from this site.");
}

export async function readJson<T extends z.ZodType>(request: Request, schema: T): Promise<z.output<T>> {
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) {
    throw new ApiError(415, "unsupported_media_type", "Send JSON.");
  }
  let size = 0;
  const chunks: Uint8Array[] = [];
  for await (const chunk of (request.body ?? []) as unknown as AsyncIterable<Uint8Array>) {
    size += chunk.byteLength;
    if (size > MAX_BODY_BYTES) throw new ApiError(413, "too_large", "The request is too large.");
    chunks.push(chunk);
  }
  let body: unknown;
  try {
    body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    throw new ApiError(400, "invalid_json", "The request is not valid JSON.");
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    const fields: Record<string, string> = {};
    for (const issue of parsed.error.issues) fields[String(issue.path[0] ?? "form")] ??= issue.message;
    throw new ApiError(422, "invalid_input", "Check the highlighted fields.", { fields });
  }
  return parsed.data;
}

export function uuidParam(value: string): string {
  if (!z.uuid().safeParse(value).success) throw notFound();
  return value;
}

/** Rate-limit key for a client. IP addresses are only ever stored as a keyed hash. */
export function clientKey(request: Request): string {
  const header = env().CLIENT_IP_HEADER;
  const ip = header ? request.headers.get(header)?.split(",")[0]?.trim() : undefined;
  return keyedHash("ip", ip || "unknown");
}
