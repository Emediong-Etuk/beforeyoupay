import { db } from "@/lib/db";
import { isOfficialProvider } from "@/lib/env";
import { json } from "@/lib/http";
import { log } from "@/lib/log";
import { isProviderConfigured } from "@/lib/sn13/client";

export const dynamic = "force-dynamic";

/** Healthy means the app and its database work. SN13 has its own field, so an outage there can't cause a restart loop. */
export async function GET() {
  try {
    const { rows } = await db().query(
      "select max(completed_at) filter (where status = 'success' and not cache_hit) as ok, max(completed_at) filter (where status = 'error') as failed from provider_requests",
    );
    return json({
      status: "ok",
      database: "ok",
      sn13: {
        configured: isProviderConfigured(), officialEndpoint: isOfficialProvider(),
        lastSuccessAt: rows[0].ok, lastFailureAt: rows[0].failed,
      },
      commit: process.env.RENDER_GIT_COMMIT?.slice(0, 7) ?? null,
    });
  } catch (error) {
    log.error("health check failed", { error: error instanceof Error ? error.message : String(error) });
    return json({ status: "error", database: "unreachable" }, 503);
  }
}
