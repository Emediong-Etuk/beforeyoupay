import "server-only";
import pg from "pg";
import { env } from "./env";
import { log } from "./log";

const globals = globalThis as unknown as { bypPool?: pg.Pool };

export function db(): pg.Pool {
  if (!globals.bypPool) {
    const e = env();
    globals.bypPool = new pg.Pool({
      connectionString: e.DATABASE_URL,
      ssl: e.DATABASE_SSL === "require" ? { rejectUnauthorized: true } : undefined,
      max: 8,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 10_000,
    });
    // Managed databases drop idle connections. Without a handler that would crash the process.
    globals.bypPool.on("error", (error) => log.warn("idle database connection closed", { error: error.message }));
  }
  return globals.bypPool;
}

export type Queryable = Pick<pg.PoolClient, "query">;

export async function transaction<T>(fn: (client: pg.PoolClient) => Promise<T>): Promise<T> {
  const client = await db().connect();
  try {
    await client.query("begin");
    const result = await fn(client);
    await client.query("commit");
    return result;
  } catch (error) {
    await client.query("rollback").catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}
