import { Agent, fetch as undiciFetch } from "undici";

/**
 * The Macrocosmos API accepts HTTP/2 only: its load balancer answers HTTP/1.1 with status 464.
 * Node's built-in fetch uses HTTP/1.1, so SN13 requests go through an agent that offers HTTP/2.
 */
export function http2Fetch(connect: { ca?: string } = {}): typeof fetch {
  const dispatcher = new Agent({ allowH2: true, connect: { timeout: 15_000, ...connect }, headersTimeout: 190_000, bodyTimeout: 190_000 });
  return ((url: string | URL, init?: RequestInit) => undiciFetch(url, { ...(init as object), dispatcher })) as unknown as typeof fetch;
}

let shared: typeof fetch | undefined;
export const sn13Fetch: typeof fetch = (input, init) => (shared ??= http2Fetch())(input, init);
