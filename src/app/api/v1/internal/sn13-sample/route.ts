import { env, isOfficialProvider } from "@/lib/env";
import { handle, json } from "@/lib/http";
import { notConfigured, requireOperator } from "@/lib/internal-auth";
import { consume } from "@/lib/rate-limit";
import { runSamples } from "@/lib/sn13/sample";

export const maxDuration = 100;

/** Operator check: runs the six feasibility queries against SN13 from this deployment and returns sanitised samples. */
export const POST = handle(async (request: Request) => {
  requireOperator(request);
  const key = env().MACROCOSMOS_API_KEY;
  if (!key || !isOfficialProvider()) throw notConfigured();
  await consume("sn13:daily", env().SN13_DAILY_REQUEST_BUDGET, 86_400, 6);
  return json({ ranAt: new Date().toISOString(), samples: await runSamples(key, 80_000) });
});
