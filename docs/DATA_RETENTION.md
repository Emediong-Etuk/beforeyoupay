# Data retention

| Data | Kept for |
| --- | --- |
| Searches, reports, findings, query log | 30 days (`RETENTION_DAYS`) |
| Post excerpts, without author names | Until no report uses them, then about a day |
| Cached SN13 answers, without author names | 6 hours (`CACHE_TTL_HOURS`) |
| Log of requests to Chutes: times, counts, model and response hash. No post text | 30 days, with the search |
| Watchlist and alerts | Until removed |
| Hashed IP address, for rate limits | 2 days |
| Anonymous account | 30 days after last use, unless it has a watchlist or searches |
| One showcase report for the judge tour, if configured | Until the operator removes it |

Expired data is deleted after each search and on each watchlist run. On a site with no traffic and no schedule, deletion waits for the next one. Database backups can keep deleted data a little longer, depending on the database plan.

**Never stored:** usernames, display names, biographies and pictures of people who post; raw SN13 responses (only their hash); names, email addresses or wallets of users. Links to posts are rewritten so that they work without the author's username, for example `https://x.com/i/status/…`. Migration `002` did the same for reports made earlier. Email addresses, phone or account numbers, and usernames other than the seller's or a lookalike are removed from excerpts.

**Sent to others:** the seller's name and details go to Macrocosmos for SN13. When a Chutes key is set, the seller's name and shortened posts go to Chutes (subnet 64), after other people's usernames, email addresses and phone numbers are removed. We prefer copies of a model that Chutes runs with confidential computing, and use an ordinary copy if none answers. We have not verified how long Chutes keeps requests.

**Delete on request:** the Privacy page deletes everything linked to the browser at once. An owner can also delete a single report. If a post is deleted from X or Reddit, its excerpt stays in existing reports until they expire.
