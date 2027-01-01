# BeforeYouPay

**Check the evidence before you send the money.** Enter an online seller's name and get one report of what people have posted about them on X and Reddit, with dates, links and how sure each match is.

**Live app:** https://beforeyoupay-miya.onrender.com

> **Status: live search is not verified yet.** Posts come from Bittensor subnet 13 (SN13) through the Macrocosmos API. The integration is built and tested against a local stub, but no real SN13 query has succeeded so far. Without an API key the app says that live search is not connected, and shows no sample results. See [SN13 integration](docs/SN13_INTEGRATION.md).

![Home page of the live app](docs/screenshots/home.png)

## Judge quick start

1. Open the [live app](https://beforeyoupay-miya.onrender.com). The free server sleeps when idle, so allow up to a minute.
2. Choose **Judge tour** at the bottom of the page.
3. Search for a well-known shop, open a post's **Details**, and choose **Check the hash** under the report.

The [judge guide](docs/JUDGE_GUIDE.md) has the full walkthrough and answers to likely questions.

## The problem

People who buy from unfamiliar sellers on social media often pay before they receive anything. Complaints about missing orders, refused refunds or copycat accounts may already be public. They are scattered across platforms, buried in reposts, and mixed with posts about other businesses with the same name. Few buyers have time to sort that out before paying a deposit.

BeforeYouPay is for that moment. It is not a blacklist, a credit score or a fraud verdict.

## What you get

- Problems **and** good experiences, by topic: delivery, refunds and payment, product quality, suspicious accounts.
- The reason each post was matched to the seller, and a warning when it may be about someone else.
- The date, an excerpt and a link to the original for each post. Copies are grouped.
- A watchlist with optional alerts inside the app.
- No account, no wallet and no score.

These screenshots use **invented test data**, as their banners say. They will be replaced with a real report.

| Report | Details of one post |
| --- | --- |
| ![Report made from test data](docs/screenshots/report-test-data.png) | ![Details made from test data](docs/screenshots/finding-test-data.png) |

## How it uses SN13

```mermaid
flowchart LR
  B[Browser] --> W[BeforeYouPay server] --> M[Macrocosmos API] --> V[SN13 validators and miners] --> X[X and Reddit]
  W --> P[(PostgreSQL)]
```

Each search sends up to 9 queries to the documented `OnDemandData` endpoint. SN13 is the only source of posts. If it fails, the app says so and uses nothing else.

| Decentralised | Run by one company or person |
| --- | --- |
| Independent miners collect posts. Validators check samples of them | The Macrocosmos API, and all of this app: matching, database, reports |

A search is an API request, **not a blockchain transaction**, so there is no transaction hash to show.

Official references: [subnet 13](https://bittensor.ai/subnets/13), [documentation](https://datauniverse.macrocosmos.ai/docs/subnet), [API](https://datauniverse.macrocosmos.ai/docs/api/getting-started/), [incentive mechanism](https://datauniverse.macrocosmos.ai/docs/subnet/incentive-mechanism), [source code](https://github.com/macrocosm-os/data-universe).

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

Run on 1 January 2027:

| Check | Result |
| --- | --- |
| Lint, types, production build | Pass |
| Unit tests and labelled examples | 62 of 62 |
| Integration, with real PostgreSQL and an SN13 stub | 10 of 10 |
| End to end, desktop and phone, with accessibility checks | 21 of 21 |
| `npm audit` | 0 known vulnerabilities |
| Live SN13 test | **Not run with a valid key** |

[Commands, coverage and gaps](docs/TESTING.md). [Evaluation](docs/EVALUATION.md): accuracy on real posts has not been measured.

## Security, privacy and auditing

- The API key stays on the server. Posts are shown as plain text. Reports are private until shared.
- Usernames of people who post are not stored, and searches are deleted after 30 days.
- Each report lists every query, with its time, result count and response hash. A SHA-256 hash covers the whole report. It shows that the report is unchanged, not that a post is true.

More in [Security](docs/SECURITY.md) and [Data retention](docs/DATA_RETENTION.md).

## Limits

- A post is not proof, and finding nothing does not mean a seller is safe.
- Only X and Reddit are covered. Instagram, Facebook and WhatsApp are not.
- Fixed rules sort the posts. They work best in English and can misread slang or sarcasm.
- A server restart interrupts a running search.
- No demo video has been recorded. There are [scripts](docs/DEMO_SCRIPT.md) for two.

[Methodology](docs/METHODOLOGY.md) explains every rule.

**Next:** measure accuracy on real posts, add more languages, and let a business reply to a report.

## More

[Architecture](docs/ARCHITECTURE.md) · [MIT licence](LICENSE)
