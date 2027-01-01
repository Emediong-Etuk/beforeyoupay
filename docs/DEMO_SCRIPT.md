# Demo videos

- [Pitch](https://beforeyoupay-miya.onrender.com/videos/pitch.mp4), 1 minute 14 seconds ([captions](videos/pitch.srt))
- [Technical walkthrough](https://beforeyoupay-miya.onrender.com/videos/technical.mp4), 1 minute 32 seconds ([captions](videos/technical.srt))

## How they were made

- Recorded on 1 January 2027 in a real browser on the [live site](https://beforeyoupay-miya.onrender.com) and this repository's GitHub pages. A script moved the mouse.
- Both videos use the same live search: Jumia, last 30 days. It took 53 seconds, and 2 of its 11 queries timed out. We kept that take. Nothing came from the cache.
- The video files are in `public/videos`, and the app serves them.
- Only the rest of the wait was cut, and both videos say so on screen.
- The report's results were not edited. Usernames are hidden by the app itself.
- The voice is AI-generated with [ElevenLabs](https://elevenlabs.io).

## Pitch

| Time | On screen | Narration |
| --- | --- | --- |
| 0:00 | Home page | You found a seller online. The price is good, and they want payment first. Do you pay? |
| 0:06 | Home page, search box | The warning signs may already be public. But they're scattered across X and Reddit, mixed in with posts about other people. |
| 0:14 | Typing the name, username and website | BeforeYouPay does that search for you. Enter a name, and a username or website if you have one. No account. No wallet. |
| 0:24 | Live search running | The posts come from Data Universe, subnet thirteen of Bittensor, where independent miners compete to supply public posts. This is a real, live search. |
| 0:35 | Report overview | Here's the report. Problems, good experiences and neutral posts, side by side. And how many different accounts they came from. |
| 0:44 | Details of one post | Every post has its date, a link to the original, and the reasons we think it's about this seller. |
| 0:51 | Posts filtered to "Possible match" | When we're not sure, we say so, and leave the post out of the counts. Names are shared, and a wrong match can hurt an honest business. |
| 0:59 | Report overview | There is no scam score. A post isn't proof, and silence isn't safety. So read the posts, then decide. |
| 1:08 | Home page | Check the evidence before you send the money. BeforeYouPay. |

## Technical walkthrough

| Time | On screen | Narration |
| --- | --- | --- |
| 0:00 | Diagram, redrawn from the README | BeforeYouPay is one Next.js app, one Postgres database, and one source of posts: Bittensor subnet thirteen. |
| 0:09 | The same search, still running | When a search starts, the server plans up to eleven queries for X and Reddit. Searches for problems are balanced with searches for good experiences. |
| 0:20 | Show every query | Nothing is hidden. The report lists every query, with its time, its row count, and its result. If one fails, that shows too. |
| 0:30 | `src/lib/sn13/client.ts` on GitHub | This is the client. It has a timeout, limited retries and strict parsing. The API only accepts HTTP/2, so it has its own transport. |
| 0:41 | Reasons for one match | Matching uses readable rules, not a black box. Here are the reasons for this match, and for the topic it was given. |
| 0:50 | Check the hash | This check shows that the stored report hasn't changed. It's a fingerprint, not a blockchain transaction, and it can't make a post true. |
| 0:59 | Technology page | These numbers are measured on this deployment, failures included. |
| 1:04 | A CI run on GitHub | Unit, integration, and browser tests, with accessibility checks, run on every push. |
| 1:11 | `docs/EVALUATION.md` on GitHub | We also tested it on real posts. In the final test, all twenty-nine clear matches were the right seller. But it caught only three of seven complaints, and none of the praise. |
| 1:23 | Report overview | So the counts are a starting point, not a verdict. Coverage is partial, and every report says what it doesn't know. |
