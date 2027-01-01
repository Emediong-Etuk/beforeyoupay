import { after } from "next/server";
import { handle, json } from "@/lib/http";
import { notConfigured, requireOperator } from "@/lib/internal-auth";
import { log } from "@/lib/log";
import { purgeExpired } from "@/lib/search-service";
import { isProviderConfigured } from "@/lib/sn13/client";
import { runMonitor } from "@/lib/watchlist";

/** Called on a schedule. Checks up to two due sellers per call, each at most once a day. Results go to the log. */
export const POST = handle(async (request: Request) => {
  requireOperator(request);
  await purgeExpired();
  if (!isProviderConfigured()) throw notConfigured();
  // Two sellers can take longer than the edge proxy keeps a request open.
  after(() => runMonitor(2, 24).catch((error) => log.error("monitor stopped", { error: String(error) })));
  return json({ accepted: true }, 202);
});
