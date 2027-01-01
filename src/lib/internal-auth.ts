import "server-only";
import { safeEqual } from "./crypto";
import { env } from "./env";
import { ApiError, notFound } from "./http";

/** Guards the operator endpoints. Without a configured token they don't exist. */
export function requireOperator(request: Request) {
  const token = env().MONITOR_TOKEN;
  if (!token) throw notFound();
  const given = request.headers.get("authorization")?.replace(/^Bearer /, "") ?? "";
  if (!safeEqual(given, token)) throw new ApiError(401, "unauthorized", "A valid token is required.");
}
export const notConfigured = () => new ApiError(503, "provider_not_configured", "Live search is not connected on this deployment, so no search was made.");
