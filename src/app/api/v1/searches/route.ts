import { after } from "next/server";
import { env } from "@/lib/env";
import { ApiError, assertSameOrigin, clientKey, handle, json, readJson } from "@/lib/http";
import { log } from "@/lib/log";
import { searchInput, toSeller } from "@/lib/pipeline/seller";
import { consume } from "@/lib/rate-limit";
import { createSearch, purgeExpired, runSearch, upsertSeller } from "@/lib/search-service";
import { ensureUser } from "@/lib/session";
import { isProviderConfigured } from "@/lib/sn13/client";

export const POST = handle(async (request: Request) => {
  assertSameOrigin(request);
  const input = await readJson(request, searchInput);
  if (!isProviderConfigured()) {
    throw new ApiError(503, "provider_not_configured", "Live search is not connected on this deployment, so no search was made.");
  }
  const limit = env().GUEST_SEARCHES_PER_HOUR;
  const userId = await ensureUser();
  // Per browser, and per network for anyone who clears the cookie. The daily SN13 budget is the final cap.
  const limits = [await consume(`search:user:${userId}`, limit, 3600), await consume(`search:ip:${clientKey(request)}`, limit * 4, 3600)];
  const blocked = limits.find((l) => !l.allowed);
  if (blocked) {
    const minutes = Math.ceil(blocked.retryAfterSeconds / 60);
    throw new ApiError(429, "rate_limited", `You have reached the search limit. Try again in ${minutes} minute${minutes === 1 ? "" : "s"}.`, {}, { "retry-after": String(blocked.retryAfterSeconds) });
  }
  const seller = toSeller(input);
  const searchId = await createSearch(userId, await upsertSeller(userId, seller), input.windowDays);
  after(async () => {
    await runSearch({ searchId, userId, seller, windowDays: input.windowDays });
    await purgeExpired().catch((error) => log.warn("purge failed", { error: String(error) }));
  });
  return json({ searchId }, 202, { location: `/api/v1/searches/${searchId}` });
});
