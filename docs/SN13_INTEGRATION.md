# SN13 integration

## Status

**No successful live query yet.** The endpoint is reachable and the request format follows the official documentation, but no answer with real posts has been received. Until that happens, this project must not be described as SN13-powered. This section is updated when it changes.

| Check | Result |
| --- | --- |
| Official documentation read | Yes, 1 January 2027 |
| Endpoint answers | Yes. An invalid key gives an authentication error (below) |
| Real query with a valid key | Not done |
| Sanitised real response saved | Not done |

## Access method

`POST https://constellation.api.cloud.macrocosmos.ai/sn13.v1.Sn13Service/OnDemandData`, JSON over HTTP/2, called from our server in [`client.ts`](../src/lib/sn13/client.ts).

The Macrocosmos [Getting Started page](https://datauniverse.macrocosmos.ai/docs/api/getting-started/) documents this call with a curl example. It is the same method that the official SDKs expose as `onDemandData` (npm `macrocosmos`) and `OnDemandData` (PyPI `macrocosmos`). We call it directly because that lets us limit response size, time out, classify errors and hash the exact response, with no Python service.

Alternatives considered:

- **Gravity jobs** collect data for up to 7 days. Too slow for someone about to pay.
- **Dataverse CLI** is a beta Rust client for the same network. A server does not need it.
- **Running a validator** needs stake and hardware, and is not meant for apps.

### HTTP/2 is required

The load balancer answers HTTP/1.1 requests with status `464` and an empty body. We observed this on 1 January 2027. Node's built-in `fetch` uses HTTP/1.1, so requests go through an HTTP/2 agent in [`transport.ts`](../src/lib/sn13/transport.ts). A unit test runs the client against a server that accepts only HTTP/2.

## Authentication

Send `Authorization: Bearer <key>`. To get a key, follow the [official steps](https://datauniverse.macrocosmos.ai/docs/api/api-keys/): log in at app.macrocosmos.ai, set up **Payments and credit**, then create a key under **Account Settings > API Keys**.

| Variable | Use |
| --- | --- |
| `MACROCOSMOS_API_KEY` | Required for search. Server-side only |
| `SN13_BASE_URL` | Tests only. Any other host marks every report as test data |

## Request

| Field | Type | Notes |
| --- | --- | --- |
| `source` | string | `X` or `Reddit` |
| `keywords` | string[] | At most 5. On Reddit the first is the community, and `r/all` searches everywhere |
| `usernames` | string[] | At most 10, X only. We always send an empty list |
| `start_date`, `end_date` | ISO date | Default: the last 24 hours |
| `limit` | integer | 1 to 1000, default 100 |
| `keyword_mode` | `any` or `all` | The API page gives `all` as the default. We always set it |
| `url` | string | One X post. Not used |

There is no nested AND/OR, so "name AND (refund OR delivery)" takes one query per term.

**Why X and Reddit only.** The project brief mentions YouTube. The current documentation lists Reddit and X as the supported platforms. An older examples repository calls YouTube beta, and the [subnet source](https://github.com/macrocosm-os/data-universe) we read (commit `45adf5a`) has request types only for X and Reddit.

## Response

The documentation shows `data`, a list of rows. The [official examples](https://github.com/macrocosm-os/sn13-data-universe-api-examples) also show `status` and `meta`. We accept both forms.

- **X:** `uri`, `datetime`, `content` or `text`, `tweet{id, like_count, retweet_count, reply_count, view_count, is_retweet}`, `user{username, ...}`
- **Reddit:** `id`, `url`, `title`, `body`, `communityName`, `score`, `num_comments`, `username`, `createdAt`

These come from documentation and source code, not yet from a live response. Rows that lack an ID or text, or come from the wrong platform, are dropped and counted. A missing field is never filled in.

## Errors

| Situation | What we do |
| --- | --- |
| HTTP 500 with `authentication failed` | Treat as a rejected key. Seen live with an invalid key |
| 401, 403 | Rejected key, no retry |
| 402, or a message about credits or quota | Out of credit, no retry |
| 429, 5xx, connection lost | Up to 3 attempts with growing, random delays, inside one 75-second limit |
| Timeout | No retry. The report is marked incomplete |
| `status` other than `success`, or an unknown shape | Failed query |

If some queries fail, the report says it is incomplete. If all fail, there is no report. No other data source is used.

## Limits, cost and freshness

- **Rate limits:** none found in the documentation. We cap ourselves at 3 queries at a time per search and 600 a day.
- **Price:** the pages we read give no price. Web search results mention $0.15 per 1,000 records, which we could not confirm. `SN13_USD_PER_1K_RECORDS` sets the figure used for the cost estimate. Check your own billing page.
- **Free credit:** the examples repository mentions $5 on sign-up. We have not confirmed that it still applies.
- **Freshness:** miners earn nothing for stored data older than 30 days. Macrocosmos [warns](https://datauniverse.macrocosmos.ai/docs/openclaw-skills/) that rare keywords can time out. Small sellers are rare keywords, so expect empty or incomplete reports.

## Run the check yourself

With a key, from a network that allows HTTP/2:

```bash
MACROCOSMOS_API_KEY=... npm run spike -- --save docs/samples
```

It sends six queries: a known business, its handle, a delivery complaint and a positive phrase on X, and two forms on Reddit. Names, handles, bios and contact details are removed from saved samples. A deployment can run the same check through `POST /api/v1/internal/sn13-sample` with the operator token.

## What SN13 does and does not prove

Validators check samples of miners' answers against the live platforms, and miners who fail earn less ([incentive mechanism](https://datauniverse.macrocosmos.ai/docs/subnet/incentive-mechanism)). That is a check on the data, not on whether a post is true. The query is an API request. It creates no blockchain transaction, and the subnet does not sign our reports.
