# Security and privacy

Report a vulnerability through the repository's **Security** tab, or open an issue without the details.

| Risk | Protection |
| --- | --- |
| Leaked API key | Read from the environment on the server only, never sent to the browser or stored in the database. Logs remove keys, tokens and connection strings |
| SQL injection | Parameterised queries only |
| Script injection from posts | Posts are rendered as text. No HTML is accepted, and a Content-Security-Policy with a per-request nonce blocks other scripts |
| Misleading links | A link is shown only if it is HTTPS and on the platform the post came from |
| Hidden characters | Invisible and direction-changing characters are removed from posts |
| Cross-site requests | `SameSite=Lax` cookie, and writes need a matching `Origin` |
| Reading someone else's report | Reports are private to the browser that made them until shared. Others get "not found" |
| Session theft | Random 256-bit token in an `HttpOnly`, `Secure` cookie. Only an HMAC of it is stored |
| Server-side request forgery | The website a user enters is compared with text and never fetched |
| Runaway cost | 6 searches an hour per browser, 24 per network, 600 SN13 queries a day, a size limit on requests and responses |
| Prompt injection | A post can try to instruct the model that reads tone. The model has no tools, and its answer is limited to fixed labels plus a quote that our server must find in that post. The worst case is a wrong label, on that post or on others in the same request. Matching, counting and all wording are done by our code |
| Vulnerable packages | Lockfile, `npm audit` in CI, Dependabot |

Security headers also include HSTS, `X-Frame-Options: DENY`, `nosniff`, a referrer policy and a permissions policy.

## Known gaps

- There has been no outside security review.
- The limit per network depends on the host's client-IP header. Set `CLIENT_IP_HEADER` correctly, or all visitors share one limit.
- `style-src` allows inline styles, which the animation library needs.
- Anyone with the link can read a shared report.
- Links leave out the author's username, but opening one shows the post on X or Reddit, author included.

What is stored, and for how long, is in [DATA_RETENTION.md](DATA_RETENTION.md).
