// Feasibility spike: runs real SN13 queries and saves a sanitised sample.
// Usage: MACROCOSMOS_API_KEY=... npm run spike [-- --save docs/samples]
// Behind an HTTPS proxy, also set NODE_USE_ENV_PROXY=1.
import { mkdir, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";

const key = process.env.MACROCOSMOS_API_KEY;
if (!key) {
  console.error("MACROCOSMOS_API_KEY is not set. Create one at https://app.macrocosmos.ai/account?tab=api-keys");
  process.exit(1);
}
const ENDPOINT = "https://constellation.api.cloud.macrocosmos.ai/sn13.v1.Sn13Service/OnDemandData";
const endDate = new Date().toISOString();
const daysAgo = (n) => new Date(Date.now() - n * 864e5).toISOString();

const QUERIES = [
  ["known-business-x", { source: "X", keywords: ["Jumia"], keyword_mode: "any", start_date: daysAgo(30), limit: 10 }],
  ["seller-handle-x", { source: "X", keywords: ["@JumiaNigeria"], keyword_mode: "any", start_date: daysAgo(90), limit: 10 }],
  ["delivery-complaint-x", { source: "X", keywords: ["Jumia", "delivery"], keyword_mode: "all", start_date: daysAgo(365), limit: 10 }],
  ["positive-x", { source: "X", keywords: ["Jumia", "recommend"], keyword_mode: "all", start_date: daysAgo(365), limit: 10 }],
  ["known-business-reddit", { source: "Reddit", keywords: ["r/all", "Jumia"], keyword_mode: "all", start_date: daysAgo(365), limit: 10 }],
  ["no-subreddit-reddit", { source: "Reddit", keywords: ["Jumia"], keyword_mode: "any", start_date: daysAgo(365), limit: 10 }],
];

// People's names, handles, bios and pictures are not needed to document the shape.
const PERSONAL = /^(username|display_name|user_display_name|user_description|user_location|profile_image_url|cover_picture_url|user_id|in_reply_to.*|media)$/;
function sanitise(value, name = "") {
  if (PERSONAL.test(name)) return value == null ? value : "[removed]";
  if (Array.isArray(value)) return value.map((v) => sanitise(v, name));
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([k, v]) => [k, name === "user" && k === "id" ? "[removed]" : sanitise(v, k)]),
    );
  }
  if (typeof value === "string") return value.replace(/@\w+/g, "@[removed]").replace(/(x\.com|twitter\.com)\/\w+\//, "$1/[removed]/");
  return value;
}

const saveAt = process.argv.indexOf("--save");
const dir = saveAt > 0 ? process.argv[saveAt + 1] : null;
if (dir) await mkdir(dir, { recursive: true });

const results = await Promise.all(
  QUERIES.map(async ([name, query]) => {
    const started = Date.now();
    try {
      const response = await fetch(ENDPOINT, {
        method: "POST",
        headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
        body: JSON.stringify({ usernames: [], ...query, end_date: endDate }),
        signal: AbortSignal.timeout(120_000),
      });
      const body = await response.text();
      let json;
      try {
        json = JSON.parse(body);
      } catch {
        json = { unparsed: body.slice(0, 300) };
      }
      if (dir && response.ok) {
        const sample = { request: { ...query, end_date: endDate }, httpStatus: response.status, latencyMs: Date.now() - started,
          responseSha256: createHash("sha256").update(body).digest("hex"),
          response: { ...sanitise(json), data: sanitise((json.data ?? []).slice(0, 2)) } };
        await writeFile(`${dir}/${name}.json`, JSON.stringify(sample, null, 2) + "\n");
      }
      return { name, http: response.status, ms: Date.now() - started, status: json.status, rows: json.data?.length ?? 0,
        meta: json.meta, error: response.ok ? undefined : json, headers: [...response.headers.keys()].join(",") };
    } catch (error) {
      return { name, ms: Date.now() - started, error: `${error.name}: ${error.cause?.code ?? error.message}` };
    }
  }),
);
for (const r of results) console.log(JSON.stringify(r));
process.exit(results.every((r) => r.http === 200) ? 0 : 1);
