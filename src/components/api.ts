"use client";

export class RequestError extends Error {
  constructor(message: string, readonly code: string, readonly fields: Record<string, string> = {}) {
    super(message);
  }
}

/** Calls this app's own API. Throws RequestError with a message that can be shown as it is. */
export async function api<T>(path: string, options: { method?: string; body?: unknown } = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(path, {
      method: options.method ?? "GET",
      headers: options.body === undefined ? undefined : { "content-type": "application/json" },
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    });
  } catch {
    throw new RequestError("We couldn't reach the server. Check your connection and try again.", "network");
  }
  if (response.status === 204) return undefined as T;
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new RequestError(data?.error?.message ?? "Something went wrong. Try again shortly.", data?.error?.code ?? "unknown", data?.error?.fields);
  }
  return data as T;
}
export const messageOf = (error: unknown) => (error instanceof Error ? error.message : "Something went wrong.");
