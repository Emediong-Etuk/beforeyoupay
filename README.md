# BeforeYouPay

**Check the evidence before you send the money.** Enter an online seller's name and get one report of what people have posted about them on X and Reddit, with dates, links and how sure each match is.

**[Live app](https://beforeyoupay-miya.onrender.com)** · **[Pitch video (1:28)](https://beforeyoupay-miya.onrender.com/videos/pitch.mp4)** · **[Go-to-market summary](docs/PITCH.md)** · 2026 Bittensor Global Hackathon, **Track 3: Build with Bittensor Subnets**

> **Live with real data.** Every post comes from Bittensor subnet 13 (SN13) through the Macrocosmos API. [See a real report](https://beforeyoupay-miya.onrender.com/reports/d48dd075-bf91-4201-ac47-6ccf86ed18b4).

![Home page of the live app](docs/screenshots/home.png)

## Judges, start here

No account, key or wallet is needed. The free server sleeps when idle, so the first page can take about a minute.

1. **Do:** open the [sample report](https://beforeyoupay-miya.onrender.com/reports/d48dd075-bf91-4201-ac47-6ccf86ed18b4). **See:** 142 real posts about Jumia, a large African online shop, with problems and good experiences counted separately and no score.
2. **Do:** choose **Details** on a post. **See:** why it was matched, its date, and a link to the original.
3. **Do:** open the list of queries under **How this report was made**. **See:** 11 live requests to SN13. Nine were answered and two timed out, and the report says so.
4. **Do:** run the command below. **See:** the same SHA-256 hash as on the report page.
5. **Do:** [search for a seller yourself](https://beforeyoupay-miya.onrender.com/search). **See:** each stage as the server reaches it, then your own report in about a minute.

```bash
curl -s https://beforeyoupay-miya.onrender.com/api/v1/reports/d48dd075-bf91-4201-ac47-6ccf86ed18b4/payload | sha256sum
```

**Judge tour**, at the bottom of every page, shows the same things on screen. The [judge guide](docs/JUDGE_GUIDE.md) answers likely questions.

## The problem

A seller on social media asks for a bank transfer before delivery. The buyer pays, and nothing arrives. In the UK alone, banks' customers reported about [95,830 purchase scams](https://ffnews.com/news/reading-between-the-lines-of-uk-finance-s-h1-2026-fraud-report-9557f456) in the first half of 2026, costing roughly £689 each, according to press reports of UK Finance's figures.

Complaints about missing orders, refused refunds or copycat accounts may already be public. They are scattered across platforms, buried in reposts, and mixed with posts about other businesses with the same name. Few buyers have time to sort that out before paying a deposit.

BeforeYouPay is for that moment. It is not a blacklist, a credit score or a fraud verdict.

## What you get

- Problems **and** good experiences, by topic: delivery, refunds and payment, product quality, suspicious accounts.
- The reason each post was matched to the seller, and a warning when it may be about someone else.
- The date, an excerpt and a link to the original for each post. Copies are grouped.
- A watchlist with optional alerts inside the app.
- No account, no wallet and no score.

Both screenshots show a real report from SN13 data:

| Report | Details of one post |
| --- | --- |
| ![Report about Jumia](docs/screenshots/report.png) | ![Details of one post](docs/screenshots/finding.png) |

### Compared with searching yourself

A quick search on X is faster for one look. BeforeYouPay does the sorting that follows: two platforms in one report, copies grouped, posts about other businesses separated, good experiences searched for as well, and a result you can share and re-check. It is worse than you at reading tone. [Full comparison](docs/PITCH.md#why-not-just-search-x-yourself).

## Videos

| Pitch (1:28) | Technical walkthrough (1:48) |
| --- | --- |
| [![Watch the pitch](docs/videos/pitch.jpg)](https://beforeyoupay-miya.onrender.com/videos/pitch.mp4) | [![Watch the technical walkthrough](docs/videos/technical.jpg)](https://beforeyoupay-miya.onrender.com/videos/technical.mp4) |

Recorded on the live site on 2 January 2027, with one real search that used both subnets. Only the wait was cut, and the videos say so. The voice is AI-generated with [ElevenLabs](https://elevenlabs.io). [Transcript and details](docs/DEMO_SCRIPT.md).

## How it uses Bittensor

**Subnet 13 finds the posts. Subnet 64 reads their tone.**

> **Status on 2 January 2027:** both subnets are live. In the sample report, subnet 13 answered all 11 queries and subnet 64 answered all 8 requests, reading 144 of the 148 posts sent to it. Word rules read the other 4. The [Technology page](https://beforeyoupay-miya.onrender.com/about) shows the current state.

```mermaid
flowchart LR
  B[Browser] --> W[BeforeYouPay server] --> M[Macrocosmos API] --> V[SN13 validators and miners] --> X[X and Reddit]
  W --> C[Chutes API] --> K[SN64 miners running open AI models]
  W --> P[(PostgreSQL)]
```

Each search sends up to 11 queries to the documented `OnDemandData` endpoint. SN13 is the only source of posts. If it fails, the app says so and uses nothing else.

An open AI model on SN64 (Chutes) then reads whether each post reports a problem, a good experience, both or neither. The model only proposes: our server accepts “problem” or “good” only with a quote that really is in the post. It never decides who a post is about, and it never judges the seller. If it fails, word rules are used and the report says so. [Details](docs/CHUTES_INTEGRATION.md).

| Decentralised | Run by one company or person |
| --- | --- |
| SN13 miners collect posts, and validators check samples. SN64 miners run the AI models | The Macrocosmos and Chutes APIs, and all of this app: matching, database, reports |

A search is an API request, **not a blockchain transaction**, so there is no transaction hash to show.

### Where to find each Track 3 criterion

| Criterion | What to look at |
| --- | --- |
| Product relevance and utility | [The problem](#the-problem), [who it is for](docs/PITCH.md#who-it-is-for) |
| Effective use of subnets | SN13 calls in [`client.ts`](src/lib/sn13/client.ts), balanced queries in [`planner.ts`](src/lib/pipeline/planner.ts), [integration notes](docs/SN13_INTEGRATION.md). SN64 calls in [`chutes/client.ts`](src/lib/chutes/client.ts), checks in [`tone.ts`](src/lib/chutes/tone.ts), [notes](docs/CHUTES_INTEGRATION.md) |
| Creativity and innovation | Evidence with reasons instead of a score: [`match.ts`](src/lib/pipeline/match.ts), [`report.ts`](src/lib/pipeline/report.ts) |
| Technical execution and reliability | [Tests](#tests), [what the app guarantees](#what-the-app-guarantees), [live request figures](https://beforeyoupay-miya.onrender.com/about) |
| Product design and user experience | [Live app](https://beforeyoupay-miya.onrender.com), [judge guide](docs/JUDGE_GUIDE.md) |
| Competitive advantage | [Comparison](docs/PITCH.md#why-not-just-search-x-yourself) |
| Growth and commercialisation | [Pitch](docs/PITCH.md) |
| Bonus for several subnets | Two subnets, both live: SN13 finds the posts and SN64 reads their tone |

Official references: [subnet 13](https://bittensor.ai/subnets/13), [documentation](https://datauniverse.macrocosmos.ai/docs/subnet), [API](https://datauniverse.macrocosmos.ai/docs/api/getting-started/), [incentive mechanism](https://datauniverse.macrocosmos.ai/docs/subnet/incentive-mechanism), [source code](https://github.com/macrocosm-os/data-universe).

## What is real and what is not

| Real | Not real, or not built |
| --- | --- |
| Every post on the live app, from SN13 | The posts in automated tests are invented. The app labels any report made from them as test data |
| Query times, request IDs and response hashes | They are our server's records, not proof signed by the subnet |
| Figures on the Technology page, from the request log | Customers, partners and revenue. There are none yet |
| The sample report and both videos | A blockchain transaction. None is made or claimed |

## What the app guarantees

| Guarantee | How | Where |
| --- | --- | --- |
| An uncertain match never adds to the problem or praise counts | Such posts are skipped when counting | [`report.ts`](src/lib/pipeline/report.ts) |
| SN13 is never swapped for another source | If every query fails, the search fails and says why | [`search-service.ts`](src/lib/search-service.ts) |
| The AI model can't invent evidence | Its answer is dropped unless the quote is in the post | [`tone.ts`](src/lib/chutes/tone.ts) |
| No seller gets a score | The report has no such field | [`report.ts`](src/lib/pipeline/report.ts) |
| A changed report no longer matches its hash | SHA-256 over the exact stored text | [`manifest.ts`](src/lib/pipeline/manifest.ts) |
| A private report stays private | Ownership is checked in the database query | [`reports.ts`](src/lib/reports.ts) |
| Links do not name the person who posted | Links are rewritten before they are saved | [`schema.ts`](src/lib/sn13/schema.ts) |

## Run it locally

You need Docker and a [Macrocosmos API key](https://datauniverse.macrocosmos.ai/docs/api/api-keys/). Without a key everything except search works.

```bash
printf 'SESSION_SECRET=%s\nMACROCOSMOS_API_KEY=\n' "$(openssl rand -hex 32)" > .env
```

Add your key to `.env`, then start the app and open http://localhost:3000:

```bash
docker compose up --build
```

To work on the code, use Node 22.18 or later and PostgreSQL 16. Copy `.env.example` to `.env.local` and fill it in:

```bash
npm ci
```

```bash
node --env-file=.env.local scripts/migrate.mjs && npm run dev
```

The required variables are `DATABASE_URL`, `SESSION_SECRET` and, for search, `MACROCOSMOS_API_KEY`. [`.env.example`](.env.example) explains all of them. To deploy, see [Operations](docs/ARCHITECTURE.md#operations).

## Tests

Run on 2 January 2027:

| Check | Result |
| --- | --- |
| Lint, types, production build | Pass |
| Unit tests and labelled examples | 107 of 107 |
| Integration, with real PostgreSQL and stubs for SN13 and Chutes | 15 of 15 |
| End to end, desktop and phone, with accessibility checks | 23 of 23 |
| `npm audit` | 0 known vulnerabilities |
| Live SN13 searches on the deployed app | Working. See the evaluation |

[Commands, coverage and gaps](docs/TESTING.md)

### Accuracy on real posts

Tested on 71 hand-labelled posts about two sellers the rules had not seen:

- **29 of 29** posts shown as a clear match were about the right seller.
- **3 of 7** real complaints were recognised, and **0 of 6** good experiences. The rest were shown as neutral.

Those are the word rules. On the same posts, the model on subnet 64 recognised **6 of 7** complaints and **4 of 6** good experiences, with no false alarms. The sample is small, and the live site now uses the model.

Read the posts, not only the counts. [Full evaluation](docs/EVALUATION.md).

## Security, privacy and auditing

- API keys stay on the server. Posts are shown as plain text. Reports are private until shared.
- Usernames of people who post are not stored, not even in links, and searches are deleted after 30 days.
- Each report lists every query, with its time, result count and response hash. A SHA-256 hash covers the whole report. It shows that the report is unchanged, not that a post is true.

More in [Security](docs/SECURITY.md) and [Data retention](docs/DATA_RETENTION.md).

## Limits

- A post is not proof, and finding nothing does not mean a seller is safe.
- Only X and Reddit are covered. Instagram, Facebook and WhatsApp are not.
- Without the model on subnet 64, fixed word rules sort the posts. They miss many complaints and most praise, and work only in English. The model is better, but can be wrong too.
- **SN13 is slow or silent often.** By 2 January 2027, 53% of 192 requests had succeeded, tests included. The [Technology page](https://beforeyoupay-miya.onrender.com/about) has the current rate. A search still gives a report if any query succeeds, and lists the ones that failed.
- SN13 often gives no answer for rarely mentioned sellers. The app says so, and does not treat it as good news.
- A server restart interrupts a running search.

[Methodology](docs/METHODOLOGY.md) explains every rule.

**Next:** test the model on more posts and other languages, and let a business reply to a report.

## How it was made

All the code was written for this hackathon, starting on 1 January 2027. There is no earlier version. It was written with an AI coding assistant, Claude Code, working from the author's brief and decisions. The app itself uses a language model for one job, reading tone. The same assistant labelled the posts in the accuracy test, which is a weakness of that test.

## More

[Architecture](docs/ARCHITECTURE.md) · [MIT licence](LICENSE)
