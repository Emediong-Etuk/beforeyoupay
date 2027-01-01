import { z } from "zod";

/** Collapses whitespace and removes characters that don't belong in a name, a handle or a query. */
const tidy = (value: string) =>
  value
    .normalize("NFKC")
    .replace(/[\p{Cc}\p{Cf}]/gu, " ")
    .replace(/["“”<>\\{}]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const optional = <T extends z.ZodType>(inner: T) =>
  z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? undefined : v), inner.optional());

const PROFILE_HOSTS: Record<string, RegExp> = {
  "x.com": /^\/@?(\w{1,30})\/?$/,
  "twitter.com": /^\/@?(\w{1,30})\/?$/,
  "instagram.com": /^\/([\w.]{1,30})\/?$/,
  "facebook.com": /^\/([\w.]{5,50})\/?$/,
  "tiktok.com": /^\/@([\w.]{2,30})\/?$/,
  "youtube.com": /^\/@([\w.-]{3,30})\/?$/,
  "threads.net": /^\/@([\w.]{1,30})\/?$/,
  "reddit.com": /^\/(?:u|user)\/([\w-]{3,30})\/?$/,
};
// A shared host says nothing about which seller is meant, so its domain is never used as an identifier.
const SHARED_HOSTS = new Set([
  ...Object.keys(PROFILE_HOSTS), "wa.me", "whatsapp.com", "t.me", "linktr.ee", "etsy.com", "ebay.com", "amazon.com",
  "jiji.ng", "linkedin.com", "google.com", "bit.ly", "medium.com", "github.com",
]);

export type Website = { url: string; domain: string | null; handle: string | null };

/** Parses a user-supplied address. It is only ever compared with text; the server never fetches it. */
export function parseWebsite(input: string): Website | null {
  const candidate = /^[a-z][a-z\d+.-]*:/i.test(input) ? input : `https://${input}`;
  let url: URL;
  try {
    url = new URL(candidate);
  } catch {
    return null;
  }
  const host = url.hostname.toLowerCase().replace(/^(www|m|mobile)\./, "");
  if (!/^https?:$/.test(url.protocol) || url.username || url.password || url.port) return null;
  if (!/^(?=.{4,253}$)([a-z\d]([a-z\d-]*[a-z\d])?\.)+[a-z][a-z\d-]*[a-z]$/.test(host)) return null;
  const handle = PROFILE_HOSTS[host]?.exec(url.pathname)?.[1]?.toLowerCase() ?? null;
  return { url: `https://${host}${url.pathname === "/" ? "" : url.pathname}`, domain: SHARED_HOSTS.has(host) ? null : host, handle };
}

export const WINDOWS = [30, 90, 365] as const;

export const searchInput = z.object({
  name: z
    .string("Enter the seller's name")
    .max(200, "Use 80 characters or fewer")
    .transform(tidy)
    .pipe(z.string().min(2, "Enter the seller's name").max(80, "Use 80 characters or fewer"))
    .refine((v) => /[\p{L}\p{N}]{2}/u.test(v), "Enter a name with letters or numbers"),
  handle: optional(
    z
      .string()
      .max(60)
      .transform((v) => v.trim().replace(/^(@|\/?u\/)/i, "").toLowerCase())
      .refine((v) => /^[\w.-]{2,50}$/.test(v), "Use the username only, for example @shopname"),
  ),
  website: optional(
    z.string().max(300).transform((value, ctx) => {
      const site = parseWebsite(value.trim());
      if (site) return site;
      ctx.addIssue({ code: "custom", message: "Enter a web address, for example shopname.com" });
      return z.NEVER;
    }),
  ),
  location: optional(z.string().max(80).transform(tidy)),
  context: optional(z.string().max(80).transform(tidy)),
  windowDays: z.coerce.number().refine((v) => (WINDOWS as readonly number[]).includes(v)).default(365),
});

export type SearchInput = z.infer<typeof searchInput>;

export type Seller = {
  name: string;
  handle: string | null;
  domain: string | null;
  profileUrl: string | null;
  location: string | null;
  context: string | null;
};

export function toSeller(input: SearchInput): Seller {
  return {
    name: input.name,
    handle: input.handle ?? input.website?.handle ?? null,
    domain: input.website?.domain ?? null,
    profileUrl: input.website?.handle ? input.website.url : null,
    location: input.location || null,
    context: input.context || null,
  };
}

export const normalizeName = (name: string) =>
  name.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();

export const sellerFingerprint = (s: Seller) =>
  JSON.stringify([normalizeName(s.name), s.handle, s.domain, s.location?.toLowerCase() ?? null, s.context?.toLowerCase() ?? null]);
