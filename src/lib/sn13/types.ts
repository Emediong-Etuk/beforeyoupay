export type Platform = "x" | "reddit";
export type KeywordMode = "any" | "all";

export type Sn13Query = {
  source: Platform;
  keywords: string[];
  keywordMode: KeywordMode;
  startDate: string;
  endDate: string;
  limit: number;
};

/** A provider record reduced to the fields the product uses. Missing values stay null. */
export type SourceRecord = {
  platform: Platform;
  externalId: string;
  url: string | null;
  publishedAt: string | null;
  title: string | null;
  text: string;
  community: string | null;
  isRepost: boolean;
  engagement: { likes?: number; reposts?: number; replies?: number; views?: number; score?: number; comments?: number };
  /** HMAC of the author's handle. The handle itself is dropped. */
  authorHash: string | null;
};

export type Sn13Result = {
  records: SourceRecord[];
  /** Rows the provider returned that did not have a usable id, platform or text. */
  rejected: number;
  httpStatus: number;
  attempts: number;
  latencyMs: number;
  providerRequestId: string | null;
  /** Hash of the response body exactly as received. */
  responseSha256: string;
  /** Numeric and boolean entries of the provider's own `meta` object. */
  meta: Record<string, number | boolean | string>;
};

export type ProviderErrorCode =
  | "not_configured"
  | "auth"
  | "quota"
  | "rate_limited"
  | "timeout"
  /** An empty `{}`: SN13 gave up. It does this even for names that have posts, so it never means "no posts". */
  | "no_answer"
  | "unavailable"
  | "bad_request"
  | "invalid_response"
  | "budget_exhausted";

export class ProviderError extends Error {
  constructor(
    readonly code: ProviderErrorCode,
    message: string,
    readonly details: { httpStatus?: number; attempts?: number; latencyMs?: number; providerRequestId?: string | null; shape?: string } = {},
  ) {
    super(message);
    this.name = "ProviderError";
  }
}

/** The rest of the app depends on this, not on the SN13 wire format. */
export interface SocialSearchProvider {
  search(query: Sn13Query): Promise<Sn13Result>;
}
