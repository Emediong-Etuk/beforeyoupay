import { z } from "zod";
import { ApiError, handle, json, notFound, uuidParam } from "@/lib/http";
import { CATEGORIES } from "@/lib/pipeline/classify";
import { getReport } from "@/lib/reports";
import { currentUser } from "@/lib/session";

const filters = z.object({
  platform: z.enum(["x", "reddit"]).optional(),
  category: z.enum(CATEGORIES).optional(),
  signal: z.enum(["problem", "positive", "mixed", "neutral"]).optional(),
  match: z.enum(["confirmed", "likely", "possible", "uncertain"]).optional(),
  since: z.iso.date().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
  offset: z.coerce.number().int().min(0).default(0),
});

export const GET = handle(async (request: Request, ctx: RouteContext<"/api/v1/reports/[reportId]/findings">) => {
  const parsed = filters.safeParse(Object.fromEntries(new URL(request.url).searchParams));
  if (!parsed.success) throw new ApiError(422, "invalid_input", "One of the filters is not valid.");
  const f = parsed.data;
  const report = await getReport(uuidParam((await ctx.params).reportId), await currentUser());
  if (!report) throw notFound();
  const all = report.payload.findings.filter(
    (x) =>
      (!f.platform || x.platform === f.platform) &&
      (!f.category || x.categories.some((c) => c.category === f.category)) &&
      (!f.signal || x.signal === f.signal) &&
      (!f.match || x.match.status === f.match) &&
      (!f.since || (x.publishedAt !== null && x.publishedAt >= f.since)),
  );
  return json({ total: all.length, limit: f.limit, offset: f.offset, findings: all.slice(f.offset, f.offset + f.limit) });
});
