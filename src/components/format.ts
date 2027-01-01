import type { Category, Signal } from "@/lib/pipeline/classify";
import type { Finding } from "@/lib/pipeline/report";

export const SIGNAL: Record<Signal, { label: string; className: string }> = {
  problem: { label: "Reported problem", className: "bg-problem-wash text-problem" },
  positive: { label: "Good experience", className: "bg-positive-wash text-positive" },
  mixed: { label: "Mixed", className: "bg-mixed-wash text-mixed" },
  neutral: { label: "Neutral", className: "bg-neutral-wash text-soft" },
};
export const CATEGORY: Record<Category, string> = {
  delivery: "Delivery",
  refund_payment: "Refund or payment",
  product_quality: "Product quality",
  impersonation: "Fake or suspicious account",
  positive_experience: "Good purchase experience",
  other: "Other or unclear",
};
export const MATCH: Record<Finding["match"]["status"], { label: string; level: number; meaning: string }> = {
  confirmed: { label: "Confirmed match", level: 4, meaning: "The post names the exact username or website you entered." },
  likely: { label: "Likely match", level: 3, meaning: "The post contains the exact name, and the name is distinctive or fits your context." },
  possible: { label: "Possible match", level: 2, meaning: "The name is similar or common. This may be a different seller." },
  uncertain: { label: "Uncertain match", level: 1, meaning: "Only parts of the name appear. Treat it as unrelated unless you can tell otherwise." },
};
export const PLATFORM = { x: "X", reddit: "Reddit" } as const;

// A fixed locale and UTC, so the server and the browser render the same text.
const day = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const minute = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "UTC" });
export const formatDate = (iso: string | null) => (iso ? day.format(new Date(iso)) : "Date not provided");
export const formatDateTime = (iso: string | null) => (iso ? `${minute.format(new Date(iso))} UTC` : "Not provided");
export const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString("en-GB")} ${n === 1 ? one : many}`;

const ENGAGEMENT: [keyof Finding["engagement"], string, string][] = [
  ["likes", "like", "likes"], ["reposts", "repost", "reposts"], ["replies", "reply", "replies"],
  ["views", "view", "views"], ["score", "point", "points"], ["comments", "comment", "comments"],
];
export const engagementText = (e: Finding["engagement"]) =>
  ENGAGEMENT.filter(([key]) => e[key] !== undefined).map(([key, one, many]) => plural(e[key]!, one, many)).join(", ");

export const ERRORS: Record<string, { title: string; body: string }> = {
  not_configured: { title: "Live search is not connected", body: "This deployment has no SN13 key, so no search was made." },
  auth: { title: "SN13 did not accept our key", body: "This is a problem on our side. No results were returned, and we don't show results from anywhere else." },
  quota: { title: "Our SN13 credit has run out", body: "No results were returned. Searches will work again once credit is added." },
  budget_exhausted: { title: "Today's search budget is used up", body: "We cap how many SN13 requests we make each day. The cap resets at midnight UTC." },
  rate_limited: { title: "SN13 is limiting our requests", body: "It asked us to slow down. Wait a few minutes, then search again." },
  timeout: { title: "SN13 had no answer in time", body: "This happens most with sellers who are rarely mentioned. It does not mean that there are no posts, or that the seller is safe. Try the name without extra words, or try again later." },
  no_answer: { title: "SN13 had no answer in time", body: "This happens most with sellers who are rarely mentioned. It does not mean that there are no posts, or that the seller is safe. Try the name without extra words, or try again later." },
  unavailable: { title: "SN13 is not responding", body: "None of the queries returned an answer. Try again in a few minutes." },
  invalid_response: { title: "SN13 sent an answer we couldn't read", body: "We discarded it rather than guess at its meaning. Try again in a few minutes." },
  bad_request: { title: "SN13 refused this search", body: "Try a simpler form of the seller's name." },
  interrupted: { title: "The search was interrupted", body: "Our server restarted while it was running. Start it again." },
  internal: { title: "Something went wrong on our side", body: "The search stopped before a report could be made. Try again shortly." },
};
