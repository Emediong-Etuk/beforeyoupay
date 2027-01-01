# Methodology

Rules version `rules-1.0.0`, recorded in every report. The code is in [`src/lib/pipeline`](../src/lib/pipeline).

## Queries

Up to 9 queries per search: the name on X, the name on Reddit, the username and website if given, then pairs. Each pair has one problem word and one positive word: *refund* and *recommend*, *fake* and *received*. If the limit cuts the plan short, it cuts whole pairs, so a search never turns negative-only.

## Is the post about this seller?

Checked in this order:

| Result | Rule |
| --- | --- |
| Confirmed | Contains the exact username or website, or was written by that account |
| Likely | Contains the exact name, and the name is distinctive or the location or product also appears |
| Possible | The name is common or part of a longer name, or a similar but different username appears |
| Uncertain | Contains the words of the name, but apart |
| Left out | None of these. The report gives the number |

A similar name never counts as the same seller. Possible and uncertain posts are marked for the reader to check.

## What does the post say?

Word patterns assign delivery, refund or payment, product quality, suspicious account, good purchase, or other. The words that triggered a topic are shown. Negations ("not a scam"), conditions ("if it never arrives"), questions, adverts and the seller's own posts do not count as experiences.

A bare allegation such as "scam!" is shown as an unverified allegation under "Other or unclear". The app never repeats it as its own claim.

## Copies and order

Reposts and texts at least 80% alike, compared by three-word sequences, are shown once with links to the copies. Posts are ordered by match, then by whether they describe an experience, then by date. Problems and good experiences rank alike.

## No score

There is no safety or scam score. Counts by type and topic leave out possible and uncertain matches, because those posts may be about someone else. Counts are counts of posts, not of people, victims or proven events.

## Fingerprint

The report is stored as canonical JSON (sorted keys, no spaces). Its SHA-256 hash is in the manifest, and the **Check the hash** button recomputes it in the browser. This shows that the report matches its manifest. Both come from this app, so it does not protect against the operator replacing both, and it says nothing about whether a post is true.

## Limits

- English patterns only. Other languages mostly land in "Other or unclear".
- X and Reddit only. Many small sellers work on Instagram, Facebook or WhatsApp.
- Sarcasm, slang and context are sometimes misread.
- Few or no posts is the normal result for a small seller. It is not a sign of safety.
