import type { SourceRecord } from "../sn13/types";

export const CATEGORIES = ["delivery", "refund_payment", "product_quality", "impersonation", "positive_experience", "other"] as const;
export type Category = (typeof CATEGORIES)[number];
export type Signal = "problem" | "positive" | "mixed" | "neutral";
/** `evidence` is the phrase in the post that triggered the category. Null for "other". */
export type CategoryHit = { category: Category; evidence: string | null };
export type Classification = { signal: Signal; categories: CategoryHit[]; note: string | null };

type Rule = { category: Category; pattern: RegExp };

const N = "(?:n['’]?t|not|never)";
const GOODS = "(?:order|package|parcel|item|items|goods|product|delivery|shipment|purchase|stuff|shoes?|sneakers|clothes|phone|dress|bag|laptop|hair|wig|watch|jewell?ery)";

// Reported problems. Each pattern describes something that happened to a buyer, not a topic.
const PROBLEMS: Rule[] = [
  { category: "delivery", pattern: new RegExp(`\\b${GOODS}\\b[^.!?\\n]{0,40}\\b(?:(?:has|have|had|did|was|were|is)\\s?${N}|never)\\s(?:\\w+\\s){0,2}(?:arrived?|come|came|delivered|shipped|received|showed|shown)\\b`, "i") },
  { category: "delivery", pattern: new RegExp(`\\b(?:(?:have|has|did|was|were)\\s?${N}|never|yet to|still (?:haven['’]?t|not|waiting to))\\s(?:\\w+\\s){0,2}(?:receiv\\w*|deliver\\w*|got|gotten|get)\\b[^.!?\\n]{0,40}\\b${GOODS}\\b`, "i") },
  { category: "delivery", pattern: new RegExp(`\\b(?:never|${N}) (?:arrived|delivered|showed up|shipped|turned up)\\b`, "i") },
  { category: "delivery", pattern: new RegExp(`\\b(?:still |been )?waiting (?:for|on) (?:my|our|the|an?) (?:\\w+ ){0,2}${GOODS}\\b`, "i") },
  { category: "delivery", pattern: /\b(?:delivery|shipping|order|package|parcel) (?:is|was|has been|keeps? (?:being|getting)) (?:so |very |really |badly )?(?:late|delayed|missing|lost|overdue)\b/i },
  { category: "delivery", pattern: /\b(?:late|delayed|failed|terrible|awful|worst|poor|slow|horrible) (?:delivery|shipping|deliveries)\b/i },
  { category: "delivery", pattern: /\bnon[- ]?delivery\b/i },
  { category: "delivery", pattern: /\bstill (?:has |have )?(?:not|n['’]t) (?:been )?(?:shipped|delivered|arrived|dispatched|here)\b|\bwhere(?: is|['’]s| are) (?:my|our|the other|the rest of) (?:\w+ )?(?:orders?|package|parcel|items?|delivery|stuff|money)\b|\border\b[^.!?\n]{0,40}\bwhere is it\b/i },
  { category: "delivery", pattern: /(?<!\b(?:i|we|i['’]ve|have|i just) )\b(?:cancell?ed|delayed|postponed|rescheduled) my (?:\w+ )?(?:order|delivery|package|parcel)\b(?! (?:before|because i|after))|\b(?:delivery )?date (?:has |was )?(?:suddenly )?(?:changed|moved|pushed)\b|\bwas supposed to (?:get|receive|arrive|be delivered|come)\b/i },
  { category: "refund_payment", pattern: new RegExp(`\\b(?:(?:have|has|did|was|were|would|could|can|ca|wo|do|does|is|are)\\s?${N}|cannot|never|yet to|refus\\w+ to|still (?:have)?${N}?)\\s(?:\\w+\\s){0,3}(?:refund(?:ed|ing|s)?|(?:my|our|the) money back)\\b`, "i") },
  { category: "refund_payment", pattern: /\b(?:no|without(?: an?y?)?|denied|refused|rejected|declined|awaiting|pending|waiting (?:for|on)) (?:me |us )?(?:a |my |our |the |any )?refund\b/i },
  { category: "refund_payment", pattern: /\b(?:want|need|give me|return|give back|demand\w*|get) (?:back )?(?:my|our) (?:money|refund|cash)\b(?! worth)/i },
  { category: "refund_payment", pattern: /\brefund (?:me|my money|has not|hasn['’]?t|still|is (?:still )?(?:pending|not))\b/i },
  { category: "refund_payment", pattern: /\b(?:charged (?:me |my card |us )?(?:twice|double|again)|double[- ]charged|overcharged|unauthori[sz]ed charge|chargeback|deducted (?:my|from)|debited (?:me|my|twice))\b/i },
  { category: "refund_payment", pattern: /\b(?:took|stole|collected|kept|ate|run away with|ran off with|ran away with) (?:my|our|his|her|their|people['’]?s) (?:money|cash|deposit|payment)\b/i },
  { category: "product_quality", pattern: new RegExp(`\\b(?:${GOODS}|it|they|which|that|what i got)\\b[^.!?\\n]{0,30}\\b(?:is|was|are|were|came|arrived|looks?|turned out)\\b[^.!?\\n]{0,15}\\b(?:fake|counterfeit|damaged|broken|defective|faulty|expired|torn|spoil(?:ed|t)|used|substandard|wrong)\\b`, "i") },
  { category: "product_quality", pattern: new RegExp(`\\b(?:sent|sold|sell(?:s|ing)?|gave|deliver(?:ed|s|ing)?|received|got)(?: me| us)? (?:an? |the |some )?(?:\\w+ )?(?:fake|counterfeit|damaged|broken|defective|faulty|expired|wrong|substandard|inferior)\\b`, "i") },
  { category: "refund_payment", pattern: /\brefund (?:your|their|ur) (?:customers?|buyers?|clients?)\b/i },
  { category: "refund_payment", pattern: /\b(?:holding|withholding|withheld|keeping) (?:on to )?my (?:refund|money|cash)\b|\bstill (?:being )?charged\b|\bshould (?:\w+ ){0,2}(?:receive|get) a (?:full )?refund\b|\bonly (?:a )?(?:partial(?:ly)?|half) refund/i },
  { category: "refund_payment", pattern: /\b(?:kindly|please|pls|plz|just) (?:\w+ )?refund\b(?! policy)|\bpay back my (?:money|cash)\b/i },
  { category: "refund_payment", pattern: /\brefund\b[^.!?\n]{0,20}\b(?:is|has been|remains) (?:still )?(?:outstanding|overdue|delayed|unpaid)\b/i },
  { category: "product_quality", pattern: /\b(?:received|got|sent me|delivered)\b[^.!?\n]{0,40}\binstead\b|\binstead of\b[^.!?\n]{0,60}\bi (?:received|got|was sent)\b/i },
  { category: "product_quality", pattern: /\b(?:i )?only (?:received|got) (?:an? |the |one |half |part )|\b(?:missing|incomplete) (?:items?|parts?|order)\b|\b(?:product|item|it|they) (?:is|was|are|were) (?:\w+ )?(?:defective|counterfeits?)\b|\b(?:product|item|it|they) (?:does|did|do)(?:n['’]t| not) work\b/i },
  { category: "product_quality", pattern: /\b(?:full of|filled with|with their|nothing but|bought|buy|bought me) (?:\w+ )?(?:fake|counterfeit|substandard)\b/i },
  { category: "product_quality", pattern: /\b(?:poor|bad|terrible|low|awful|horrible|inferior)[- ]quality\b|\bquality (?:is|was) (?:\w+ )?(?:poor|bad|terrible|awful|trash|rubbish|low)\b/i },
  { category: "product_quality", pattern: /\b(?:not (?:as described|what i ordered|like the (?:picture|photo)s?)|nothing like the (?:picture|photo)s?|stopped working (?:after|within)|wrong (?:item|size|colou?r|product|order))\b/i },
  { category: "impersonation", pattern: /\b(?:fake|cloned?|impersonat\w+|parody|copycat|phishing|spoof\w*|bogus) (?:\w+ ){0,2}(?:accounts?|pages?|profiles?|websites?|sites?|handles?|agents?|numbers?|emails?|messages?|sms|links?|shops?|stores?)\b/i },
  { category: "impersonation", pattern: /\b(?:impersonat(?:ing|ed|es?|ors?|ion)|pretend(?:ing|ed|s)? to be|posing as|claim(?:ing|ed|s)? to be (?:from|an? agent))\b/i },
  { category: "impersonation", pattern: /\b(?:suspicious|not the (?:real|official)|isn['’]t the (?:real|official)) (?:account|page|profile|website|site|seller|handle)\b/i },
];

// An allegation that names no specific event. Kept as a reported problem, never turned into a finding of fraud.
const ALLEGATION = /\b(?:refused to help|(?:awful|terrible|horrible|pathetic|poor|useless|shocking) [^.!?\n]{0,25}(?:client|customer|support) (?:service|care|support)|how (?:awful|terrible|useless|pathetic)|waste of money|regret (?:buying|ordering)|was (?:a )?disaster|worst (?:purchase|mistake)|disappointing experience|scam(?:s|med|mer|mers|ming)?|fraud(?:sters?|ulent)?|rip[- ]?off|ripped (?:me|us) off|thie(?:f|ves)|avoid (?:this|them|like)|stay away from|beware of|do not (?:buy|order|patronize)|don['’]t (?:buy|order|patronize)|worst (?:customer service|experience|company|seller|store|shop)|terrible (?:customer )?service|disappointed (?:with|in|by))\b/i;

const NOT_RECOMMENDED = /\b(?:do not|don['’]t|won['’]t|wouldn['’]t|would not|never|can['’]?t|cannot) (?:\w+ )?(?:recommend|trust) (?:it|them|anyone|getting|buying|ordering|shopping|using|this|these|their)\b/i;

const POSITIVES: RegExp[] = [
  new RegExp(`\\b(?:just |finally |already )?(?:received|got) my (?:\\w+ ){0,2}${GOODS}\\b(?![^.!?\\n]{0,40}\\b(?:but|broken|damaged|wrong|fake|late)\\b)`, "i"),
  new RegExp(`\\b${GOODS}\\b[^.!?\\n]{0,30}\\b(?:arrived|came|delivered|got here)\\b[^.!?\\n]{0,25}\\b(?:on time|early|quickly|fast|same day|next day|safely|in perfect|in good|today|within|promptly|as described)\\b`, "i"),
  /\b(?:delivered|shipped|arrived)\b[^.!?\n]{0,40}\bin (?:good|perfect|great|excellent) (?:condition|shape|time)\b/i,
  /(?<!\b(?:get|for|with|offers?|free|want|need|your|and) )\b(?:fast|quick|prompt|swift|smooth|great|excellent|amazing|timely|same[- ]day|next[- ]day) (?:delivery|shipping|service|customer service|experience)\b/i,
  /\b(?:delivery|shipping|service|experience|customer (?:service|care|support)) (?:is|was|has been) (?:so |very |really |super |always )?(?:fast|quick|great|excellent|amazing|smooth|prompt|good|superb|top[- ]notch)\b/i,
  /\b(?:i |we |would |will |can |highly |definitely |totally |strongly )(?:(?!not |never |hardly )\w+ )?recommend(?:ed)?\b/i,
  /\b(?:never (?:had|have) (?:an?y? )?(?:issues?|problems?|bad experiences?)|no (?:issues?|problems?|complaints?) (?:so far|with|at all|from))\b/i,
  /\b(?:legit|trustworthy|reliable|trusted) (?:seller|vendor|store|shop|plug|business|site)\b|\b(?:is|are|they['’]?re|it['’]?s|very|totally|100%) (?:legit|reliable|trustworthy)\b/i,
  /\b(?:love|loved|happy with|pleased with|satisfied with|impressed (?:with|by)) (?:my|the|their|this|what i)\b/i,
  /\b(?:good|great|excellent|amazing|top|superb|nice|solid) quality\b|\bexactly (?:as described|what i ordered|like the (?:picture|photo))\b/i,
  /\breasons? (?:why )?i (?:love|like|enjoy)\b|\bno fakes? (?:items?|products?|goods)\b|\bnot (?:selling )?fakes?\b/i,
  /\b(?:got|received|issued|processed) (?:me )?(?:my |a |the )?(?:full )?refund(?:ed)?\b|\brefunded (?:me|my money)(?! not)\b/i,
];

const NEGATORS = /\b(?:not|never|no|n['’]t|haven['’]t|hasn['’]t|hadn['’]t|isn['’]t|aren['’]t|wasn['’]t|don['’]t|didn['’]t|wouldn['’]t|won['’]t|can['’]t|cannot|hardly|without)\s+(?:\w+\s+){0,2}$/i;
const PROMOTION = /\b(?:dm (?:me|us|to order|for)|send (?:a )?dm|link in (?:my )?bio|shop now|order now|buy now|use (?:my )?(?:promo |discount |referral )?code|call or whatsapp|whatsapp (?:us|me|:|\+?\d)|limited (?:time )?offer|\d+% off|giveaway|now available|pay on delivery|nationwide delivery|retweet|promo code|affiliate|sponsored|#ad)\b/i;
const QUESTION = /\b(?:has any(?:one|body)|anyone (?:here |ever )?(?:tried|used|bought|ordered|know)|is (?:\S+ ){1,4}(?:legit|a scam|safe|reliable|real|trustworthy|fake)|are (?:they|these people|these guys) (?:legit|reliable|safe)|should i (?:buy|order|trust)|can i trust|how (?:do|can|long|does)|does any(?:one|body)|what(?:['’]s| is) the best|recommendations?)\b[^.!\n]*\?/i;
/** "Would you recommend it?" and "will they refund me?" ask about an experience. They don't report one. */
const ASKING = /\b(?:(?:would|will|can|do|could) (?:you|u|y['’]?all|they|anyone|someone)|(?:any|some|runners?|shops?|sellers?|stores?|places?|sites?) (?:\w+ )?you|please|pls|kindly)\s*$/i;
const HYPOTHETICAL = /\b(?:hop(?:e|ing)|if|in case|unless|whether|when(?:ever)?) (?:\S+ ){0,6}$/i;

const LONG_POST = 400;
const NEAR_MENTION = 250;

/** "I recommend it" or "I recommend <seller>", but not "I recommend two podcasts". */
function recommendsSeller(after: string, near: RegExp): boolean {
  if (/^\s*(?:$|[.!,;)\n]|(?:it|them|you|buying|ordering|shopping|using|this (?:shop|store|seller|vendor|site|app|page))\b)/i.test(after)) return true;
  const start = after.replace(/^\s*(?:the )?/i, "").slice(0, 80);
  return start.search(new RegExp(near.source, near.flags.replace("g", ""))) === 0;
}

/** Finds the seller's name, username or website in a post. */
export function sellerMentions(seller: { name: string; handle: string | null; domain: string | null }): RegExp {
  const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const terms = [seller.name.trim(), seller.handle && `@${seller.handle}`, seller.domain].filter((t): t is string => Boolean(t));
  return new RegExp(terms.map((t) => escape(t).replace(/\s+/g, "\\s+")).join("|"), "giu");
}

/** First match that isn't negated ("not a scam") or conditional ("if it never arrives"). */
function find(pattern: RegExp, text: string, allowNegated = false, allowAsking = true, near?: RegExp): string | null {
  const global = new RegExp(pattern.source, pattern.flags.includes("g") ? pattern.flags : `${pattern.flags}g`);
  const mentions = near && text.length > LONG_POST ? [...text.matchAll(near)].map((m) => m.index) : [];
  for (const match of text.matchAll(global)) {
    // A long post can praise a podcast and mention the shop ten sentences later.
    if (mentions.length > 0 && !mentions.some((at) => Math.abs(at - match.index) <= NEAR_MENTION)) continue;
    if (near && /recommend(?:ed)?$/i.test(match[0]) && !recommendsSeller(text.slice(match.index + match[0].length), near)) continue;
    const clause = text.slice(Math.max(0, match.index - 60), match.index).split(/[.!?\n,;]/).pop() ?? "";
    if (HYPOTHETICAL.test(clause)) continue;
    if (!allowAsking && (ASKING.test(clause) || ASKING.test(clause + match[0].replace(/\s*recommend(?:ed)?$/i, "")))) continue;
    if (/\b(?:will|would|can|do) (?:they|you|it)\s*$/i.test(clause) && /^[^.!\n]*\?/.test(text.slice(match.index))) continue;
    if (!allowNegated && NEGATORS.test(clause)) continue;
    return match[0].replace(/\s+/g, " ").trim().slice(0, 120);
  }
  return null;
}

/**
 * Keyword rules, not a model: each category points to the words that triggered it. Anything that
 * doesn't clearly describe a purchase experience stays "other", with a neutral signal.
 */
export function classify(record: Pick<SourceRecord, "title" | "text">, fromSeller = false, near?: RegExp): Classification {
  const text = [record.title, record.text].filter(Boolean).join(".\n").replace(/https?:\/\/\S+/g, " ");
  const other = (note: string | null): Classification => ({ signal: "neutral", categories: [{ category: "other", evidence: null }], note });
  if (fromSeller) return other("Posted by the searched account itself, so it is not counted as a customer's experience.");

  const problems = new Map<Category, string>();
  for (const { category, pattern } of PROBLEMS) {
    if (problems.has(category)) continue;
    const evidence = find(pattern, text, false, true, near);
    if (evidence) problems.set(category, evidence);
  }
  let positive: string | null = null;
  for (const pattern of POSITIVES) {
    positive = find(pattern, text, /never|no \(|no fakes/.test(pattern.source), false, near);
    if (positive) break;
  }
  const allegation = find(ALLEGATION, text, false, true, near) ?? find(NOT_RECOMMENDED, text, true, true);

  const experience = problems.size > 0;
  if (!experience && PROMOTION.test(text)) return other("Reads like an advertisement, so it is not counted as a customer's experience.");
  if (!experience && QUESTION.test(text)) return other("Asks a question rather than describing an experience.");

  const categories: CategoryHit[] = [...problems].map(([category, evidence]) => ({ category, evidence }));
  if (positive) categories.push({ category: "positive_experience", evidence: positive });
  if (categories.length === 0 && !allegation) return other(null);

  if (allegation && !experience) {
    if (positive) return { signal: "mixed", categories, note: "Also contains a general negative opinion." };
    return {
      signal: "problem",
      categories: [{ category: "other", evidence: allegation }],
      note: "A general allegation or opinion. The post does not say what happened in a way these rules recognise.",
    };
  }
  return { signal: experience ? (positive ? "mixed" : "problem") : "positive", categories, note: null };
}

const SENTENCES: Record<Exclude<Category, "other">, string> = {
  delivery: "A post reports a problem with a delivery.",
  refund_payment: "A post reports a problem with a refund or payment.",
  product_quality: "A post reports a problem with what was received.",
  impersonation: "A post warns about a fake or suspicious account, page or message.",
  positive_experience: "A post describes a good purchase experience.",
};

/** Neutral, attributed wording. It says what the post says, never what the seller did. */
export function describe(c: Classification, fromSeller: boolean): string {
  if (fromSeller) return "A post by the account you searched.";
  const named = c.categories.map((h) => h.category).filter((v): v is Exclude<Category, "other"> => v !== "other");
  if (named.length === 0) {
    return c.signal === "problem" ? "A post expresses a negative opinion or an unverified allegation." : "A post mentions the name without clearly describing a purchase.";
  }
  if (named.length === 1) return SENTENCES[named[0]!];
  const topics = { delivery: "a delivery problem", refund_payment: "a refund or payment problem", product_quality: "a problem with what was received", impersonation: "a suspicious account", positive_experience: "a good experience" };
  const list = named.map((n) => topics[n]);
  return `A post mentions ${list.slice(0, -1).join(", ")} and ${list.at(-1)}.`;
}
