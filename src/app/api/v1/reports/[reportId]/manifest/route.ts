import { handle, json, notFound, uuidParam } from "@/lib/http";
import { getReport } from "@/lib/reports";
import { currentUser } from "@/lib/session";

export const GET = handle(async (_request: Request, ctx: RouteContext<"/api/v1/reports/[reportId]/manifest">) => {
  const report = await getReport(uuidParam((await ctx.params).reportId), await currentUser());
  if (!report) throw notFound();
  return json(report.manifest);
});
