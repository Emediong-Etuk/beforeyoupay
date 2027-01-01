import type { SourceRecord } from "@/lib/sn13/types";
import type { Seller } from "@/lib/pipeline/seller";

let n = 0;
export const record = (text: string, extra: Partial<SourceRecord> = {}): SourceRecord => ({
  platform: "x", externalId: String(++n), url: `https://x.com/i/status/${n}`, publishedAt: "2026-12-01T10:00:00.000Z",
  title: null, text, community: null, isRepost: false, engagement: {}, authorHash: `author-${n}`, ...extra,
});
export const seller = (extra: Partial<Seller> = {}): Seller => ({
  name: "Zulakart", handle: null, domain: null, profileUrl: null, location: null, context: null, ...extra,
});
