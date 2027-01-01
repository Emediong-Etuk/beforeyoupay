import { z } from "zod";
import { env, isOfficialProvider } from "@/lib/env";
import { handle, json, readJson } from "@/lib/http";
import { notConfigured, requireOperator } from "@/lib/internal-auth";
import { consume } from "@/lib/rate-limit";
import { runSamples } from "@/lib/sn13/sample";

export const maxDuration = 100;

const body = z.object({
  queries: z.array(z.object({
    source: z.enum(["X", "Reddit"]), keywords: z.array(z.string().min(1).max(100)).min(1).max(5), keyword_mode: z.enum(["any", "all"]),
    start_date: z.string().max(40), end_date: z.string().max(40).optional(), limit: z.number().int().min(1).max(200),
  })).min(1).max(6).optional(),
});

/** Operator check: runs the six feasibility queries, or up to six given ones, and returns sanitised samples. */
export const POST = handle(async (request: Request) => {
  requireOperator(request);
  const key = env().MACROCOSMOS_API_KEY;
  if (!key || !isOfficialProvider()) throw notConfigured();
  const { queries } = await readJson(request, body);
  await consume("sn13:daily", env().SN13_DAILY_REQUEST_BUDGET, 86_400, queries?.length ?? 6);
  return json({ ranAt: new Date().toISOString(), samples: await runSamples(key, 80_000, queries) });
});
