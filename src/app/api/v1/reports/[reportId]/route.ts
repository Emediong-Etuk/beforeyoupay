import { z } from "zod";
import { assertSameOrigin, handle, json, notFound, readJson, uuidParam } from "@/lib/http";
import { deleteReport, getReport, setShared } from "@/lib/reports";
import { currentUser } from "@/lib/session";

type Ctx = RouteContext<"/api/v1/reports/[reportId]">;

export const GET = handle(async (_request: Request, ctx: Ctx) => {
  const report = await getReport(uuidParam((await ctx.params).reportId), await currentUser());
  if (!report) throw notFound();
  return json({ report: report.payload, sha256: report.sha256, shared: report.shared, isOwner: report.isOwner });
});

export const PATCH = handle(async (request: Request, ctx: Ctx) => {
  assertSameOrigin(request);
  const reportId = uuidParam((await ctx.params).reportId);
  const { shared } = await readJson(request, z.object({ shared: z.boolean() }));
  const userId = await currentUser();
  if (!userId || !(await setShared(reportId, userId, shared))) throw notFound();
  return json({ shared });
});

export const DELETE = handle(async (request: Request, ctx: Ctx) => {
  assertSameOrigin(request);
  const reportId = uuidParam((await ctx.params).reportId);
  const userId = await currentUser();
  if (!userId || !(await deleteReport(reportId, userId))) throw notFound();
  return new Response(null, { status: 204 });
});
