import type { SourceRecord } from "../sn13/types";
import { normalizeName, type Seller } from "./seller";

export type MatchStatus = "confirmed" | "likely" | "possible" | "uncertain" | "unrelated";
export type Match = {
  status: MatchStatus;
  reasons: string[];
  needsReview: boolean;
  /** Written by the searched account itself, so not a customer's experience. */
  fromSeller: boolean;
};

// Words so common in shop names that they identify nobody on their own.
const GENERIC = new Set(
  `the a an and of for by my your our best good new big top one real true just all shop shops store stores online market
  mart mall fashion style styles beauty hair shoes bags clothing wears wear kitchen food foods gadget gadgets phone phones
  tech electronics home house world global express delivery deals deal sales sale buy sell direct official group company co
  ltd limited inc llc ng uk us usa africa nigeria lagos london luxury royal classic quality cheap first star prime gold
  golden smart super mega mini city life love apple orange target gap next amazon boots currys key wish shein bolt uber
  perfect trust trusted faith hope grace blessed divine unique elite supreme ultimate happy beautiful pretty simple easy
  fast quick fresh clean green blue black white red pink sweet lovely dream dreams star stars sun moon light bright power
  choice value plus pro max point place corner people family friends time day world great nice fine rich king queen`.split(/\s+/),
);
// Words that often follow a seller's name without making it a different name.
const NAME_SUFFIX = new Set(
  `ltd limited inc llc plc co company store stores shop official online app website support customer service delivery
  nigeria ng ghana kenya uk usa egypt africa black pay`.split(/\s+/),
);

// A name on its own can be a word in another language, a surname or a game. Words like these nearby make it a shop.
const SHOPPING = new RegExp(
  `\\b(?:order(?:s|ed|ing)?|b(?:uy|uying|ought)|sell(?:s|ing|ers?)?|sold|shop(?:s|ping|ped|pers?)?|stores?|vendors?|merchants?|customers?|` +
  `purchas\\w*|refund\\w*|deliver\\w*|shipp\\w*|package|parcel|pick[- ]?up|dispatch\\w*|price[sd]?|cheap\\w*|expensive|discounts?|vouchers?|deals|` +
  `sales|products?|items?|returned|paid|payment|pay|app|website|online|e-?commerce|marketplace|affiliate|black friday|customer (?:care|service)|` +
  `scam\\w*|legit|fake|counterfeit|hiring|founder|startup|sneakers|shoes|sent me|got from|issues? with|problems? with|wrong size|branch|complain\\w*|restock\\w*)\\b`, "i");
const PLAIN_BEFORE = new Set(
  `a an the and or but if so as at by for from in into of on to with via vs versus is are was were has have had do does did will would can could
  should why how what when where who which this that these those my your our their his her i we you they it not no yes only even just also than
  like love hate avoid try use using used buy buying bought order ordering ordered sell shop shopping visit check dear hello hi hey please
  thanks thank guys guy about between against dealing because since while after before through without compared`.split(/\s+/),
);
const NEARBY = 120;

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const wordIn = (haystack: string, needle: string) => ` ${haystack} `.includes(` ${needle} `);

/** One distinctive word, or several words that are not all generic. */
export function isDistinctive(name: string): boolean {
  const words = normalizeName(name).split(" ").filter(Boolean);
  const specific = words.filter((w) => !GENERIC.has(w) && w.length >= 3);
  if (words.length === 1) return specific.length === 1 && words[0]!.length >= 5;
  return specific.length >= 1;
}

function editDistance(a: string, b: string): number {
  let previous = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const current = [i];
    for (let j = 1; j <= b.length; j++) {
      current[j] = Math.min(previous[j]! + 1, current[j - 1]! + 1, previous[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    previous = current;
  }
  return previous[b.length]!;
}

/** True for handles such as shop_name1 or shopnameofficial next to shopname: close, but another account. */
export function isLookalike(handle: string, other: string): boolean {
  if (handle === other) return false;
  const strip = (h: string) => h.replace(/[._-]/g, "");
  const [a, b] = [strip(handle), strip(other)];
  if (a.length < 5 || b.length < 5) return false;
  return a === b || editDistance(a, b) <= (a.length >= 8 ? 2 : 1) || a.startsWith(b) || b.startsWith(a);
}

/** Is there a mention of the name with shopping words close to it? */
function aboutShopping(text: string, name: string): boolean {
  const pattern = new RegExp(`(?<![\\p{L}\\p{N}])${escape(name.trim()).replace(/\s+/g, "[\\s._-]*")}(?![\\p{L}\\p{N}])`, "giu");
  return [...text.matchAll(pattern)].some((m) =>
    SHOPPING.test(`${text.slice(Math.max(0, m.index - NEARBY), m.index)} ${text.slice(m.index + m[0].length, m.index + m[0].length + NEARBY)}`));
}

/** "Donkey Mama Gold": every mention follows another capitalised word, so it is probably a different name. */
function endOfLongerName(text: string, name: string): string | null {
  const pattern = new RegExp(`(?:([\\p{L}\\p{N}]+) )?(?<![\\p{L}\\p{N}])${escape(name.trim()).replace(/\s+/g, "\\s+")}(?![\\p{L}\\p{N}])`, "giu");
  const before = [...text.matchAll(pattern)].map((m) => m[1]);
  const isName = (w: string | undefined) => w !== undefined && /^\p{Lu}/u.test(w) && !PLAIN_BEFORE.has(w.toLowerCase()) && !NAME_SUFFIX.has(w.toLowerCase());
  return before.length > 0 && before.every(isName) ? before[0]! : null;
}

const mostlyCapitals = (text: string) => {
  const letters = text.replace(/[^\p{L}]/gu, "");
  return letters.length === 0 || letters.replace(/[^\p{Lu}]/gu, "").length / letters.length > 0.4;
};

/** "Mama Gold Restaurant" is probably not "Mama Gold". Only judged in normally capitalised text. */
function partOfLongerName(text: string, name: string): string | null {
  if (mostlyCapitals(text)) return null;
  const pattern = escape(name.trim()).replace(/\s+/g, "\\s+");
  const next = new RegExp(`(?<![\\p{L}\\p{N}])${pattern} (\\p{Lu}\\p{Ll}[\\p{L}\\p{N}]*)`, "iu").exec(text)?.[1];
  // The "i" flag also lets lower-case words match \p{Lu}, so the capital is checked here.
  if (!next || !/^\p{Lu}/u.test(next) || NAME_SUFFIX.has(next.toLowerCase())) return null;
  return next;
}

export function matchSeller(seller: Seller, record: SourceRecord, sellerAuthorHash: string | null): Match {
  const raw = [record.title, record.text].filter(Boolean).join("\n");
  const lower = raw.toLowerCase();
  const normalized = normalizeName(raw);
  const name = normalizeName(seller.name);
  const fromSeller = sellerAuthorHash !== null && record.authorHash === sellerAuthorHash;
  const mentions = [...lower.matchAll(/(?<![\w.])@([\w.]{2,50}\w)/g)].map((m) => m[1]!);

  const result = (status: MatchStatus, reasons: string[]): Match => ({
    status,
    reasons,
    needsReview: status === "possible" || status === "uncertain",
    fromSeller,
  });

  // 1. The exact handle.
  if (seller.handle) {
    if (fromSeller) return result("confirmed", [`Posted by @${seller.handle}, the account you searched`]);
    const redditUser = new RegExp(`(?<![\\w/])/?u/${escape(seller.handle)}(?![\\w-])`, "i").test(raw);
    if (mentions.includes(seller.handle) || redditUser) {
      return result("confirmed", [`Mentions the exact username @${seller.handle}`]);
    }
  }
  // 2. The exact website.
  if (seller.domain && new RegExp(`(?<![\\w-])${escape(seller.domain)}(?![\\w-]|\\.\\w)`, "i").test(raw)) {
    return result("confirmed", [`Mentions the exact website ${seller.domain}`]);
  }

  const lookalike = seller.handle ? mentions.find((m) => isLookalike(seller.handle!, m)) : undefined;
  const context = [seller.location, seller.context]
    .filter((v): v is string => Boolean(v))
    .filter((v) => wordIn(normalized, normalizeName(v)));
  const contextReasons = context.map((c) => `Also mentions “${c}”, which you gave as context`);

  // 3-4. The exact name, weighed by how distinctive it is and by context.
  if (name && wordIn(normalized, name)) {
    const exact = `Contains the exact name “${seller.name}”`;
    if (lookalike) {
      return result("possible", [exact, `Mentions @${lookalike}, which is similar to @${seller.handle} but not the same account`]);
    }
    const longer = partOfLongerName(raw, seller.name);
    if (longer) {
      return result("possible", [exact, `The name may be part of a longer one: “${seller.name} ${longer}”`]);
    }
    const earlier = mostlyCapitals(raw) ? null : endOfLongerName(raw, seller.name);
    if (earlier) return result("possible", [exact, `The name may be part of a longer one: “${earlier} ${seller.name}”`]);
    if (context.length === 0 && !aboutShopping(raw, seller.name)) {
      return result("possible", [exact, "Nothing near the name is about buying or selling, so it may mean something else"]);
    }
    if (isDistinctive(seller.name)) return result("likely", [exact, ...contextReasons]);
    if (context.length > 0) return result("likely", [exact, ...contextReasons]);
    return result("possible", [exact, "The name is short or uses common words, so the post may be about something else"]);
  }

  // 5. Similar, but not the same.
  if (lookalike) {
    return result("possible", [`Mentions @${lookalike}, which is similar to @${seller.handle} but not the same account`]);
  }
  const joined = name.replace(/ /g, "");
  if (joined.length >= 5 && normalized.split(" ").includes(joined)) {
    return result("possible", [`Contains “${joined}”, the name written as one word`]);
  }
  const words = name.split(" ").filter((w) => w.length >= 3 && !GENERIC.has(w));
  if (words.length >= 2 && words.every((w) => wordIn(normalized, w))) {
    return result("uncertain", ["Contains the words of the name, but not together"]);
  }
  // 6. Nothing ties the post to this seller.
  return result("unrelated", ["Neither the name, the username nor the website appears in the post"]);
}
