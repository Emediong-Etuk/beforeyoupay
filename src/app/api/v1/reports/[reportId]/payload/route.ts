import { handle, notFound, uuidParam } from "@/lib/http";
import { getReport } from "@/lib/reports";
import { currentUser } from "@/lib/session";

/** The exact bytes that were hashed: `curl -s …/payload | sha256sum` gives the manifest's hash. */
export const GET = handle(async (_request: Request, ctx: RouteContext<"/api/v1/reports/[reportId]/payload">) => {
  const report = await getReport(uuidParam((await ctx.params).reportId), await currentUser());
  if (!report) throw notFound();
  return new Response(report.payloadText, {
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-payload-sha256": report.sha256 },
  });
});
