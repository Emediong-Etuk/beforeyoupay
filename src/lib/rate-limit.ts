import "server-only";
import { db } from "./db";

export type Limit = { allowed: boolean; remaining: number; retryAfterSeconds: number };

/** Fixed-window counter in Postgres, so it holds across restarts and instances. */
export async function consume(bucket: string, limit: number, windowSeconds: number, amount = 1): Promise<Limit> {
  const windowMs = windowSeconds * 1000;
  const start = Math.floor(Date.now() / windowMs) * windowMs;
  const { rows } = await db().query<{ count: number }>(
    `insert into rate_limits (bucket, window_start, count) values ($1, $2, $3)
     on conflict (bucket, window_start) do update set count = rate_limits.count + $3
     returning count`,
    [bucket, new Date(start), amount],
  );
  const count = rows[0]!.count;
  return {
    allowed: count <= limit,
    remaining: Math.max(0, limit - count),
    retryAfterSeconds: Math.max(1, Math.ceil((start + windowMs - Date.now()) / 1000)),
  };
}
