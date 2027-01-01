import { z } from "zod";
import { assertSameOrigin, handle, json, notFound, readJson, uuidParam } from "@/lib/http";
import { currentUser } from "@/lib/session";
import { markAlertsRead, removeFromWatchlist, setMonitoring } from "@/lib/watchlist";

type Ctx = RouteContext<"/api/v1/watchlist/[id]">;

export const PATCH = handle(async (request: Request, ctx: Ctx) => {
  assertSameOrigin(request);
  const id = uuidParam((await ctx.params).id);
  const body = await readJson(request, z.union([z.object({ monitoring: z.boolean() }), z.object({ alertsRead: z.literal(true) })]));
  const userId = await currentUser();
  if (!userId) throw notFound();
  const ok = "monitoring" in body ? await setMonitoring(userId, id, body.monitoring) : await markAlertsRead(userId, id);
  if (!ok) throw notFound();
  return json({ ok: true });
});

export const DELETE = handle(async (request: Request, ctx: Ctx) => {
  assertSameOrigin(request);
  const id = uuidParam((await ctx.params).id);
  const userId = await currentUser();
  if (!userId || !(await removeFromWatchlist(userId, id))) throw notFound();
  return new Response(null, { status: 204 });
});
