# Architecture

One Next.js application and one PostgreSQL database. There is no separate API service, queue, Redis or language model.

```mermaid
flowchart LR
  B[Browser] -->|HTTPS| W[Next.js server]
  W --> P[(PostgreSQL)]
  W -->|"JSON over HTTP/2, server-side key"| M[Macrocosmos API]
  subgraph SN13 [Bittensor subnet 13]
    V[Validators] <--> N[Miners]
  end
  M --> V
  N -->|collect| X[X and Reddit]
  G[GitHub Actions schedule] -->|health check, watchlist run| W
```

## A search, step by step

1. `POST /api/v1/searches` checks the input, origin and limits, stores the search and returns its ID.
2. The server continues after the response. It plans up to 11 queries, balanced between problem and positive words.
3. Each query goes through the cache, the daily budget and the SN13 client. Its outcome is stored in `provider_requests`.
4. Rules match posts to the seller, sort them by topic and group copies.
5. The report is written in one transaction, as canonical JSON with its SHA-256 hash.
6. The browser polls the search and shows the stage stored in the database.

## Code map

| Path | Role |
| --- | --- |
| `src/lib/sn13` | Provider interface, HTTP/2 transport, client, response parsing, cache |
| `src/lib/pipeline` | Input parsing, query planner, matching, topics, copies, report, manifest. No I/O |
| `src/lib/search-service.ts` | Runs a search and saves it |
| `src/app/api/v1` | HTTP API |
| `src/app`, `src/components` | Pages and interface |
| `migrations` | SQL schema, applied in order |

## API

| Route | Purpose |
| --- | --- |
| `POST /api/v1/searches` | Start a search |
| `GET /api/v1/searches/{id}` | Status and stage |
| `GET`, `PATCH`, `DELETE /api/v1/reports/{id}` | Read, share or delete a report |
| `GET /api/v1/reports/{id}/findings` | Findings |
| `GET /api/v1/reports/{id}/manifest`, `/payload` | Manifest, and the exact bytes that were hashed |
| `GET`, `POST /api/v1/watchlist`; `PATCH`, `DELETE /api/v1/watchlist/{id}` | Saved sellers and monitoring |
| `POST /api/v1/feedback/identity-match` | Report a wrong match |
| `DELETE /api/v1/session` | Delete everything linked to this browser |
| `GET /api/v1/metrics`, `GET /api/health` | Totals and health |
| `POST /api/v1/internal/monitor`, `/internal/sn13-sample` | Operator only, with a token |

## Choices and their costs

- **Searches run inside the web process.** This avoids a queue. A restart stops a running search, which is then shown as interrupted.
- **Anonymous accounts.** A cookie is enough for a watchlist. Clearing it loses the watchlist.
- **Alerts appear in the app only.** Email would mean storing addresses.
- **Rules, not a language model.** Every topic can be traced to words in the post, and a post cannot inject instructions. The cost is weak handling of slang, sarcasm and languages other than English.

## Operations

**Deploy.** [`render.yaml`](../render.yaml) describes the service. `npm run start` applies new migrations, then starts the server. An advisory lock stops two instances from migrating at once.

**Variables.** See [`.env.example`](../.env.example). In production set `DATABASE_URL` (a direct connection, not a transaction pooler), `DATABASE_SSL=require`, `SESSION_SECRET`, `MACROCOSMOS_API_KEY`, `MONITOR_TOKEN` and `CLIENT_IP_HEADER=cf-connecting-ip`.

**Migrations.** Add `migrations/NNN_name.sql`. Each file runs once, in a transaction. Make changes that the previous version can still run with: add first, remove in a later release.

**Roll back.** In Render, open **Events** and roll back to an earlier deploy. Migrations are not reversed. If data is damaged, restore the Neon branch to an earlier time.

**Logs and errors.** Logs are JSON lines on standard output, with secrets removed. A failed request logs a `requestId` that the user also sees.

**Uptime.** [`uptime.yml`](../.github/workflows/uptime.yml) checks health twice an hour and triggers watchlist checks. GitHub runs schedules from the default branch only. Set the `APP_URL` variable and `MONITOR_TOKEN` secret in the repository. A failed run emails the repository owner if their GitHub notifications allow it.
