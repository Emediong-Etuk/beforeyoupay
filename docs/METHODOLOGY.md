# Methodology

Rules version `rules-1.3.1`, recorded in every report. The code is in [`src/lib/pipeline`](../src/lib/pipeline).

## Queries

Up to 11 queries per search: the name on X, the name on Reddit, the username and website if given, then pairs, then two that ask for more posts. Each pair has one problem word and one positive word: *refund* and *recommend*, *fake* and *received*. If the limit cuts the plan short, it cuts whole pairs, so a search never turns negative-only. If more queries of one kind fail, the report says which side may be undercounted.

## Is the post about this seller?

Checked in this order:

| Result | Rule |
| --- | --- |
| Confirmed | Contains the exact username or website, or was written by that account |
| Likely | Contains the exact name, the name is distinctive, and words about shopping are near it. Or the location or product you gave also appears |
| Possible | The name is common, part of a longer name, or has nothing about shopping near it. Or a similar but different username appears |
| Uncertain | Contains the words of the name, but apart |
| Left out | None of these. The report gives the number |

A similar name never counts as the same seller. Possible and uncertain posts are marked for the reader to check.

## What does the post say?

When a Chutes key is set, an open AI model on Bittensor subnet 64 reads each post except the seller's own. It answers *problem*, *positive*, *mixed* or *neutral*, with topics and a quote. Prompt and checks: [`tone.ts`](../src/lib/chutes/tone.ts), version `tone-1.0.0`.

- **The model proposes and our code decides.** Any answer except *neutral* is accepted only if its quote really is in the post.
- It never decides whether a post is about the seller. That stays with the rules above, so a wrong label on an uncertain match is not counted.
- It writes nothing that readers see. The sentences come from our code and the quotes from the posts.
- A post without an accepted answer is sorted by the word patterns below. The report says how many were, and each post's details say what read it.

Word patterns assign delivery, refund or payment, product quality, suspicious account, good purchase, or other. The words that triggered a topic are shown. In a long post they must be near the seller's name. Negations ("not a scam"), conditions ("if it never arrives"), questions, adverts and the seller's own posts do not count as experiences.

A bare allegation such as "scam!" is shown as an unverified allegation under "Other or unclear". The app never repeats it as its own claim.

## Copies and order

Reposts and texts at least 80% alike, compared by three-word sequences, are shown once with links to the copies. Posts are ordered by match, then by whether they describe an experience, then by date. Problems and good experiences rank alike.

## No score

There is no safety or scam score. Counts by type and topic leave out possible and uncertain matches, because those posts may be about someone else. Counts are counts of posts, not of people, victims or proven events. One person can post the same complaint many times, so the report also says how many accounts the problem posts come from.

## Excerpts

An excerpt holds at most 600 characters. Email addresses, phone and account numbers, and usernames other than the seller's or a lookalike are hidden.

## Fingerprint

The report is stored as canonical JSON (sorted keys, no spaces). Its SHA-256 hash is in the manifest, and the **Check the hash** button recomputes it in the browser. This shows that the report matches its manifest. Both come from this app, so it does not protect against the operator replacing both, and it says nothing about whether a post is true.

## Limits

- **The rules miss many complaints.** See the [evaluation](EVALUATION.md). Missed ones are shown as neutral, so read those too.
- English patterns only. Other languages mostly land in "Other or unclear".
- X and Reddit only. Many small sellers work on Instagram, Facebook or WhatsApp.
- Sarcasm, slang and context are sometimes misread.
- Few or no posts is the normal result for a small seller. It is not a sign of safety.
