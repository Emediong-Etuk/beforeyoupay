import { assertSameOrigin, handle, json } from "@/lib/http";
import { deleteCurrentUser } from "@/lib/session";

/** Deletes everything held for this browser: searches, reports, watchlist and feedback. */
export const DELETE = handle(async (request: Request) => {
  assertSameOrigin(request);
  return json({ deleted: await deleteCurrentUser() });
});
