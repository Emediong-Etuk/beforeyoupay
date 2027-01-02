import { z } from "zod";
import { keyedHash } from "../crypto";
import type { Platform, SourceRecord } from "./types";

// Shapes from the official examples (macrocosm-os/sn13-data-universe-api-examples, LLM.md) and the
// subnet's content models (macrocosm-os/data-universe, scraping/{x,reddit}/model.py).
// X rows arrive nested ({ tweet, user }); miners store them flat (tweet_id, like_count, ...).
// Both are read. Numbers pass through a protobuf Struct, so integers arrive as floats.

const str = z.string().nullish().catch(null);
const num = z.number().finite().nullish().catch(null);
const bool = z.boolean().nullish().catch(null);

const row = z.looseObject({
  source: str,
  uri: str,
  url: str,
  datetime: str,
  timestamp: str,
  createdAt: str,
  text: str,
  content: str,
  // X
  tweet: z
    .looseObject({
      id: str, like_count: num, retweet_count: num, reply_count: num, view_count: num, is_retweet: bool,
    })
    .nullish()
    .catch(null),
  user: z.looseObject({ username: str }).nullish().catch(null),
  username: str,
  tweet_id: str, like_count: num, retweet_count: num, reply_count: num, view_count: num,
  // Reddit
  id: str, title: str, body: str, communityName: str, score: num, num_comments: num,
});

// The reference page shows a response with only `data`; the examples repository shows `status` and `meta` too.
// Protobuf JSON leaves out empty lists, so a success without `data` means no rows.
export const envelope = z.looseObject({
  status: z.string().nullish(),
  data: z.array(z.unknown()).nullish().transform((v) => v ?? []),
  meta: z.record(z.string(), z.unknown()).nullish().transform((v) => v ?? {}),
});
export const hasEnvelope = (json: unknown) => typeof json === "object" && json !== null && ("status" in json || "data" in json);

const HOSTS: Record<Platform, RegExp> = {
  x: /^(www\.|mobile\.)?(x|twitter)\.com$/,
  reddit: /^((www|old|new|np)\.)?reddit\.com$/,
};

/** The same post without its author's username, which X puts in every link and Reddit in links to profile posts. */
function withoutUsername(platform: Platform, url: URL): string | null {
  if (platform === "x") {
    const id = url.pathname.match(/\/status\/(\d+)/)?.[1];
    return id ? `https://x.com/i/status/${id}` : null;
  }
  if (/^\/(user|u|r\/u_[^/]+)\//i.test(url.pathname)) {
    const id = url.pathname.match(/\/comments\/(\w+)/)?.[1];
    return id ? `https://www.reddit.com/comments/${id}` : null;
  }
  return `https://${url.hostname}${url.pathname}`;
}

/** Only links to the platform the record claims to be from are ever shown. */
export function safeSourceUrl(platform: Platform, ...candidates: (string | null | undefined)[]): string | null {
  for (const candidate of candidates) {
    if (!candidate) continue;
    try {
      const url = new URL(candidate);
      if (url.protocol === "https:" && !url.username && !url.port && HOSTS[platform].test(url.hostname)) {
        return withoutUsername(platform, url);
      }
    } catch {
      // Not a URL: try the next candidate.
    }
  }
  return null;
}

const ENTITIES: Record<string, string> = { "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&#39;": "'" };
const clean = (value: string | null | undefined) =>
  (value ?? "")
    .replace(/&(amp|lt|gt|quot|#39);/g, (m) => ENTITIES[m] ?? m)
    .replace(/&#(x[\da-f]{1,6}|\d{1,7});/gi, (m, code: string) => {
      const point = /^x/i.test(code) ? parseInt(code.slice(1), 16) : Number(code);
      return point > 0 && point <= 0x10ffff && !(point >= 0xd800 && point <= 0xdfff) ? String.fromCodePoint(point) : m;
    })
    // Control, zero-width and bidi-override characters can make a post render as something it isn't.
    .replace(/[\u0000-\u0008\u000b-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]/g, "")
    .trim();

function isoDate(...candidates: (string | null | undefined)[]): string | null {
  for (const candidate of candidates) {
    if (!candidate) continue;
    const time = Date.parse(candidate);
    if (!Number.isNaN(time)) return new Date(time).toISOString();
  }
  return null;
}

const count = (...values: (number | null | undefined)[]) => {
  const value = values.find((v) => typeof v === "number");
  return value === undefined || value === null ? undefined : Math.trunc(value);
};

export const authorKey = (platform: Platform, handle: string) =>
  keyedHash("author", `${platform}:${handle.replace(/^(@|\/?u\/)/i, "").toLowerCase()}`);

/** Returns null when a row has no usable id or text, or is not from the platform that was asked. */
export function toSourceRecord(platform: Platform, raw: unknown): SourceRecord | null {
  const parsed = row.safeParse(raw);
  if (!parsed.success) return null;
  const r = parsed.data;
  if (r.source && r.source.toLowerCase() !== platform) return null;

  const url = safeSourceUrl(platform, r.uri, r.url);
  const author = clean(r.user?.username ?? r.username);
  const base = {
    platform,
    url,
    publishedAt: isoDate(r.datetime, r.timestamp, r.createdAt),
    authorHash: author && author !== "[deleted]" ? authorKey(platform, author) : null,
  };

  if (platform === "x") {
    const text = clean(r.text ?? r.content);
    const externalId = r.tweet?.id || r.tweet_id || url?.match(/\/status\/(\d+)/)?.[1];
    if (!externalId || !text) return null;
    return {
      ...base,
      externalId,
      title: null,
      text,
      community: null,
      isRepost: r.tweet?.is_retweet === true || /^RT @\w+:/.test(text),
      engagement: {
        likes: count(r.tweet?.like_count, r.like_count),
        reposts: count(r.tweet?.retweet_count, r.retweet_count),
        replies: count(r.tweet?.reply_count, r.reply_count),
        views: count(r.tweet?.view_count, r.view_count),
      },
    };
  }

  const title = clean(r.title) || null;
  const text = clean(r.body ?? r.text ?? r.content);
  const externalId = r.id || url?.match(/\/comments\/(\w+)/)?.[1];
  if (!externalId || (!text && !title)) return null;
  return {
    ...base,
    externalId,
    title,
    text,
    community: clean(r.communityName).replace(/^(r\/)?u[_/].*$/i, "") || null,
    isRepost: false,
    engagement: { score: count(r.score), comments: count(r.num_comments) },
  };
}
