# Demo video scripts

**No video has been recorded.** Record these on the deployed site, after live search works. Use a large public business, show whatever results come back, and blur nothing except personal details in posts. If a search is slow, cut the wait and say on screen that you did.

## Pitch (about 2 minutes)

| Time | Show | Say |
| --- | --- | --- |
| 0:00 | Home page | You found a seller online. The price is good, and they want a deposit. Do you pay? |
| 0:12 | Home page, cursor in the search box | The warning signs may already be public, but they're scattered across X and Reddit, mixed with posts about other people. |
| 0:25 | Type the seller's name, add the username | BeforeYouPay does that search for you. Enter a name, and a username if you have one. No account, no wallet. |
| 0:40 | Progress screen | The posts come from Data Universe, subnet 13 of Bittensor, where independent miners compete to return fresh public posts. |
| 0:55 | Report overview | Here is the report. Problems and good experiences, side by side. |
| 1:10 | One post, then the original | Every post has its date, its link, and the reason we think it's about this seller. |
| 1:25 | A "Possible match" post | When we're not sure, we say so. Names are shared, and a wrong match can hurt an honest business. |
| 1:40 | Warning text | There is no scam score. A post isn't proof, and silence isn't safety. |
| 1:50 | Home page | Check the evidence before you send the money. BeforeYouPay. |

## Technical walkthrough (about 2 minutes 30 seconds)

| Time | Show | Say |
| --- | --- | --- |
| 0:00 | Architecture diagram in the README | One Next.js app, one Postgres database, and one source of posts: SN13. |
| 0:15 | Start a search, progress screen | The server plans up to eleven queries. Each problem word is paired with a positive one. |
| 0:35 | Report, **Show every query** | This is every query, with its time, row count and a hash of the response. |
| 0:55 | `src/lib/sn13/client.ts` | The client has a timeout, limited retries and strict parsing. The API accepts HTTP/2 only, so it has its own transport. |
| 1:15 | Finding details | Matching uses readable rules. Here are the reasons for this one, and the words that set its topic. |
| 1:35 | **Check the hash** | The hash shows that the report matches its manifest. It is not a blockchain transaction, and it can't make a post true. |
| 1:55 | Technology page | These are measured numbers from this deployment. |
| 2:10 | CI run on GitHub | Unit, integration, end-to-end and accessibility tests run on every push. |
| 2:20 | Limits section | Coverage is partial, and the rules work best in English. Every report says what it doesn't know. |
