import { z } from "zod";
import { ApiError, assertSameOrigin, handle, json, notFound, readJson } from "@/lib/http";
import { currentUser } from "@/lib/session";
import { addToWatchlist, listWatchlist } from "@/lib/watchlist";

export const GET = handle(async () => {
  const userId = await currentUser();
  return json({ items: userId ? await listWatchlist(userId) : [] });
});

export const POST = handle(async (request: Request) => {
  assertSameOrigin(request);
  const { reportId } = await readJson(request, z.object({ reportId: z.uuid() }));
  const userId = await currentUser();
  const result = userId ? await addToWatchlist(userId, reportId) : "not_found";
  if (result === "not_found") throw notFound();
  if (result === "full") throw new ApiError(409, "watchlist_full", "The watchlist holds 20 sellers. Remove one to add another.");
  return json(result, 201);
});
