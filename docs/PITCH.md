# Pitch and go-to-market summary

**BeforeYouPay shows what people have already posted about an online seller, before you send the money.** It is built on Bittensor subnets 13 and 64, for Track 3 of the 2026 Bittensor Global Hackathon.

This page separates what exists today from what is planned. There are no customers, partners or revenue yet.

## The problem

In the first half of 2026, UK banks' customers reported about [95,830 purchase scams](https://ffnews.com/news/reading-between-the-lines-of-uk-finance-s-h1-2026-fraud-report-9557f456) and lost [£66 million](https://thepaypers.com/fraud-and-fincrime/news/uk-finance-fraud-losses-rise-to-gbp-660-mln-in-first-half-of-2026), or roughly £689 each, according to press reports of UK Finance's figures. In a purchase scam, a buyer pays in advance for goods or services that never arrive. That is one country, and only what was reported to banks.

Warnings are often public before the next buyer pays. They are hard to find and hard to judge at the moment of payment.

## Who it is for

1. **First users:** people in Nigeria and other English-speaking markets who buy from sellers on social media and are asked to pay by bank transfer first.
2. **Later customers:** businesses that carry the loss or the complaint when a purchase goes wrong: marketplaces, escrow and payment apps, and buyer-protection groups.

## Why not just search X yourself?

| | Searching by hand | Review sites | BeforeYouPay |
| --- | --- | --- | --- |
| Small or new sellers | Yes, if posts exist | Often no page | Yes, if posts exist |
| X and Reddit together | Two searches | No | One report |
| Copies grouped, other businesses separated | By eye | Not needed | Yes, with the reason shown |
| Asks for good experiences too | Only if you think of it | Yes | Every time |
| A record you can share and re-check | Screenshots | A page that can change | A report with a SHA-256 hash |
| Time | Seconds for one query, longer to sort | Seconds | About a minute |
| Reading tone | You are better at it | Star ratings | Fair with the model on subnet 64, weak without it. See the [evaluation](EVALUATION.md) |

Searching by hand is fine for one quick look. BeforeYouPay is for the sorting that comes after it.

## Why Bittensor

The product needs recent public posts from more than one platform, on demand, for any name. SN13 miners collect them and validators check samples. A small team gets that through one API instead of building and running its own collectors for each platform.

Reading tone needs a language model. Subnet 64 (Chutes) runs open models on independent miners, at a listed price far below one cent per report. It is built in and waits for account credit. The [notes](CHUTES_INTEGRATION.md) give the status.

## Reaching the first users (plan)

1. **Shared reports.** A report has a public link. Buyers can post it in the group chat where the seller was recommended.
2. **Buyer communities.** Offer it to moderators of consumer-complaint groups, who answer "is this seller real?" every day.
3. **Search.** Publish practical guides on paying unfamiliar sellers. Never publish pages that accuse a named seller.
4. **Partners.** A check inside an escrow or payment app, shown before the transfer.

## Income and cost (plan)

| | Plan | Basis |
| --- | --- | --- |
| Buyers | Free, with a limit per hour | The limit is live |
| Businesses | Paid API, priced per report | Not built. The price needs customer interviews |
| Sellers | **Never** pay to change or hide a report | A rule that protects trust |

**Cost of one report:** reports so far used 94 SN13 records on average, and the largest about 175. Web search results mention $0.15 per 1,000 records, which would be about **$0.01 to $0.03 per report**. We could not confirm that price. Repeat searches within six hours use saved answers and cost nothing extra.

## What happens next (plan)

| When | Goal | How we will know |
| --- | --- | --- |
| First month | Talk to 20 buyers and watch them use it | At least half say that a report changed or confirmed their decision |
| Months 2 and 3 | Prove tone reading on a larger sample with an independent labeller, and in other languages | At least 70% of real complaints found. The first test found 6 of 7 |
| Months 4 to 6 | Pilot with one payment, escrow or marketplace partner | A partner that uses the API every week |

## Main risks

- **Reliability.** Many SN13 requests time out. The README gives the current rate. Queries run in parallel, and a report says which ones failed.
- **Harm to honest sellers.** No score, uncertain matches are left out of the counts, and good experiences are searched for too. A right of reply is planned.
- **Coverage.** Many small sellers work on Instagram, Facebook and WhatsApp, which SN13 does not cover.
