import type { Metadata } from "next";
import { Watchlist } from "@/components/watchlist";
import { env } from "@/lib/env";
import { currentUser } from "@/lib/session";
import { isProviderConfigured } from "@/lib/sn13/client";
import { listWatchlist } from "@/lib/watchlist";

export const metadata: Metadata = { title: "Watchlist" };

export default async function WatchlistPage() {
  const userId = await currentUser();
  const items = userId ? await listWatchlist(userId) : [];
  return (
    <div className="max-w-4xl">
      <h1 className="text-4xl sm:text-5xl">Watchlist</h1>
      <p className="mt-4 max-w-[65ch] text-soft">Sellers you saved in this browser. The list is tied to this browser, not to an email address, so clearing your cookies removes your access to it.</p>
      <Watchlist items={items} monitorAvailable={Boolean(env().MONITOR_TOKEN) && isProviderConfigured()} />
    </div>
  );
}
