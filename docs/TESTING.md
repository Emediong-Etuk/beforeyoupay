# Testing

Results on 2 January 2027, in the development container. CI runs the same checks on every push.

| Check | Command | Result |
| --- | --- | --- |
| Lint | `npm run lint` | Pass |
| Types | `npm run typecheck` | Pass |
| Unit | `npm test` | 98 of 98 |
| Labelled examples | `npm run eval` | 1 of 1, covering 51 examples |
| Integration | `npm run test:integration` | 11 of 11 |
| End to end | `npm run build && npm run test:e2e` | 22 of 22 |
| Known vulnerabilities | `npm audit` | 0 |
| Docker image | `docker build .` | Builds, starts and passes its health check |
| Live SN13 | Searches on the deployed app | Working. See the [evaluation](EVALUATION.md) |
| Live SN13 test file | `npm run test:live` | **Not run.** It needs the key and an HTTP/2 network, which the development container lacks |

Integration and end-to-end tests need PostgreSQL 16 on `localhost:5432`, with user and password `byp` and databases `byp_test` and `byp_e2e`. Override them with `TEST_DATABASE_URL` and `E2E_DATABASE_URL`.

## What the tests use

Integration and end-to-end tests use a real database and a local stub in place of SN13. The stub's posts are invented, and the app marks every page and report made from them as test data. Passing these tests does not show that SN13 works.

## Covered

- **Unit:** query planner, input checks, matching, topics, copies, summaries, hashing, log redaction, SN13 errors, retries and timeouts, HTTP/2.
- **Integration:** saving and reading reports, cache, partial and total SN13 failure, privacy, removing usernames from older reports, expiry, interrupted searches, watchlist alerts without repeats.
- **End to end:** guest search, real progress stages, finding details, filters, ambiguous and empty results, outages, hash check, watchlist, access control, cross-site requests, security headers, deletion, judge tour, phone layout, WCAG A and AA checks with axe. Every test fails on a browser console error.

## Not covered

- Real SN13 responses, in the automated tests. They were checked by hand on the deployed app.
- Load, and several server instances at once.
- Browsers other than Chromium, and screen readers by hand.
- Whether linked posts still exist. Only the link's form is checked.
