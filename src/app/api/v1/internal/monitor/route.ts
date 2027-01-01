import { safeEqual } from "@/lib/crypto";
import { env } from "@/lib/env";
import { ApiError, handle, json, notFound } from "@/lib/http";
import { purgeExpired } from "@/lib/search-service";
import { isProviderConfigured } from "@/lib/sn13/client";
import { runMonitor } from "@/lib/watchlist";

export const maxDuration = 300;

/** Called on a schedule. Checks up to two due sellers per call, each at most once a day. */
export const POST = handle(async (request: Request) => {
  const token = env().MONITOR_TOKEN;
  if (!token) throw notFound();
  const given = request.headers.get("authorization")?.replace(/^Bearer /, "") ?? "";
  if (!safeEqual(given, token)) throw new ApiError(401, "unauthorized", "A valid token is required.");
  await purgeExpired();
  if (!isProviderConfigured()) throw new ApiError(503, "provider_not_configured", "Live search is not connected.");
  return json(await runMonitor(2, 24));
});
