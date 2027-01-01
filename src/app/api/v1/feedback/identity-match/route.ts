import { z } from "zod";
import { ApiError, assertSameOrigin, clientKey, handle, json, notFound, readJson } from "@/lib/http";
import { consume } from "@/lib/rate-limit";
import { addMatchFeedback } from "@/lib/reports";
import { ensureUser } from "@/lib/session";

const body = z.object({
  reportId: z.uuid(),
  findingId: z.uuid(),
  verdict: z.enum(["same_seller", "different_seller", "misread"]),
  note: z.string().trim().max(500).optional(),
});

export const POST = handle(async (request: Request) => {
  assertSameOrigin(request);
  const input = await readJson(request, body);
  const limit = await consume(`feedback:${clientKey(request)}`, 60, 3600);
  if (!limit.allowed) throw new ApiError(429, "rate_limited", "Too much feedback at once. Try again later.", {}, { "retry-after": String(limit.retryAfterSeconds) });
  const userId = await ensureUser();
  if (!(await addMatchFeedback(userId, input.reportId, input.findingId, input.verdict, input.note || null))) throw notFound();
  return json({ ok: true }, 201);
});
