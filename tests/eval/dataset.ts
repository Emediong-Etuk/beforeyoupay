import type { Category, Signal } from "@/lib/pipeline/classify";
import type { MatchStatus } from "@/lib/pipeline/match";

/**
 * Hand-written and hand-labelled examples. They are NOT SN13 data: no real person or business is quoted.
 * They cover the cases the brief lists: exact, same-name, similar-handle, unrelated, ambiguous and positive.
 * `related` is the human answer to "is this about the searched seller?" (null: a person can't tell either).
 */
export type Example = { text: string; related: boolean | null; signal: Signal; categories: Category[]; expectStatus?: MatchStatus };
export const SELLER = { name: "Lumo Crate", handle: "lumocrate", domain: "lumocrate.com", profileUrl: null, location: "Accra", context: "sneakers" };

const e = (related: boolean | null, signal: Signal, categories: Category[], text: string): Example => ({ related, signal, categories, text });
export const EXAMPLES: Example[] = [
  e(true, "problem", ["delivery"], "@lumocrate I paid on the 3rd and my order still hasn't arrived. Please respond"),
  e(true, "problem", ["delivery"], "Lumo Crate delivery is so late, three weeks now and nobody picks calls"),
  e(true, "problem", ["delivery"], "Still waiting for my order from Lumo Crate"),
  e(true, "problem", ["delivery"], "I have not received my package from lumocrate.com since November"),
  e(true, "problem", ["delivery"], "lumo crate never delivered"),
  e(true, "problem", ["delivery", "refund_payment"], "Lumo Crate never delivered my shoes and now they refuse to refund me"),
  e(true, "problem", ["refund_payment"], "@lumocrate refund my money please, it's been a month"),
  e(true, "problem", ["refund_payment"], "I cancelled with Lumo Crate and they haven't refunded me"),
  e(true, "problem", ["refund_payment"], "lumocrate.com charged me twice for the same pair"),
  e(true, "problem", ["refund_payment"], "No refund from Lumo Crate after six emails"),
  e(true, "problem", ["refund_payment"], "I want my money back @lumocrate"),
  e(true, "problem", ["product_quality"], "Got my sneakers from Lumo Crate and they are fake"),
  e(true, "problem", ["product_quality"], "Lumo Crate sent me the wrong size again"),
  e(true, "problem", ["product_quality"], "The bag from @lumocrate came damaged, zip broken"),
  e(true, "problem", ["product_quality"], "Lumo Crate shoes are poor quality, sole came off in a week"),
  e(true, "problem", ["product_quality"], "What I got from Lumo Crate was nothing like the picture"),
  e(true, "problem", ["impersonation"], "Be careful, there is a fake Lumo Crate account asking for deposits"),
  e(true, "problem", ["impersonation"], "Someone is impersonating @lumocrate on WhatsApp"),
  e(true, "problem", ["other"], "Lumo Crate is a scam"),
  e(true, "problem", ["other"], "Avoid Lumo Crate, worst customer service"),
  e(true, "positive", ["positive_experience"], "Just received my order from Lumo Crate, packaging was lovely"),
  e(true, "positive", ["positive_experience"], "My sneakers from @lumocrate arrived on time"),
  e(true, "positive", ["positive_experience"], "Highly recommend Lumo Crate, ordered three times"),
  e(true, "positive", ["positive_experience"], "Fast delivery from lumocrate.com, thank you"),
  e(true, "positive", ["positive_experience"], "Lumo Crate is legit, I buy there every month"),
  e(true, "positive", ["positive_experience"], "I've never had any issues with Lumo Crate"),
  e(true, "positive", ["positive_experience"], "Great quality sneakers from Lumo Crate"),
  e(true, "positive", ["positive_experience"], "Lumo Crate refunded me within two days when the size was out of stock"),
  e(true, "positive", ["positive_experience"], "Not a scam, Lumo Crate delivered my order in good condition"),
  e(true, "mixed", ["delivery", "positive_experience"], "Lumo Crate delivery was late but the shoes are great quality"),
  e(true, "mixed", ["refund_payment", "positive_experience"], "Took a month and I still have not got my refund, though the customer service was great @lumocrate"),
  e(true, "neutral", ["other"], "Has anyone ordered from Lumo Crate before?"),
  e(true, "neutral", ["other"], "Is Lumo Crate legit? thinking of ordering"),
  e(true, "neutral", ["other"], "Does Lumo Crate have a refund policy?"),
  e(true, "neutral", ["other"], "Lumo Crate is opening a second branch in Kumasi"),
  e(true, "neutral", ["other"], "If my Lumo Crate order never arrives I will cry"),
  e(true, "neutral", ["other"], "Saw a Lumo Crate advert on the bus today"),
  e(true, "neutral", ["other"], "New drop at Lumo Crate! 20% off, fast delivery, DM to order"),
  e(true, "neutral", ["other"], "Use my code SHOE10 at lumocrate.com for free shipping"),
  e(false, "problem", ["delivery"], "@lumocrates my order never arrived"),
  e(false, "problem", ["refund_payment"], "@lumo_crate_gh refund my money"),
  e(false, "positive", ["positive_experience"], "Lumo Crate Festival was an amazing experience, would recommend"),
  e(false, "neutral", ["other"], "Lumo Crate Studios released a new trailer"),
  e(false, "neutral", ["other"], "lumo put the vegetables in a crate"),
  e(false, "neutral", ["other"], "A crate of lumo lamps for sale"),
  e(false, "problem", ["delivery"], "My order never arrived from some random shop"),
  e(false, "positive", ["positive_experience"], "I love my new sneakers, great quality"),
  e(false, "neutral", ["other"], "Illumo Crates are stackable"),
  e(false, "neutral", ["other"], "check notlumocrate.com for details"),
  e(null, "problem", ["other"], "#LumoCrate disappointed in you"),
  e(null, "neutral", ["other"], "lumocrate"),
];
