import { handle, json, notFound, uuidParam } from "@/lib/http";
import { getSearch } from "@/lib/search-service";
import { currentUser } from "@/lib/session";

export const GET = handle(async (_request: Request, ctx: RouteContext<"/api/v1/searches/[searchId]">) => {
  const searchId = uuidParam((await ctx.params).searchId);
  const userId = await currentUser();
  const search = userId && (await getSearch(userId, searchId));
  if (!search) throw notFound();
  return json(search);
});
