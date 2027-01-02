# Demo videos

- [Pitch](https://beforeyoupay-miya.onrender.com/videos/pitch.mp4), 1 minute 28 seconds ([captions](videos/pitch.srt))
- [Technical walkthrough](https://beforeyoupay-miya.onrender.com/videos/technical.mp4), 1 minute 48 seconds ([captions](videos/technical.srt))

## How they were made

- Recorded on 2 January 2027 in a real browser on the [live site](https://beforeyoupay-miya.onrender.com) and this repository's GitHub pages. A script moved the mouse.
- Both videos use the same live search: Jumia, last 30 days. It took 59 seconds, and 5 of its 11 queries to subnet 13 timed out. We kept that take, and the report's warning is on screen. Subnet 64 answered all 6 requests, with 104 of 108 readings accepted. Nothing came from the cache.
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
| 0:24 | Live search running | Two Bittensor subnets do the work. Subnet 13, Data Universe, finds the posts. Independent miners compete to supply them. This is a real, live search. |
| 0:37 | Report overview | Here's the report. Problems, good experiences and neutral posts, side by side, and how many different accounts they came from. |
| 0:45 | Details of one post: the words the model quoted, and "Tone read by" | Subnet 64, Chutes, runs the AI model that reads the tone. The model only proposes. A problem counts only if it quotes words that are really in the post. |
| 0:58 | Details of one post: reasons for the match | Every post has its date, a link to the original, and the reasons we think it's about this seller. |
| 1:05 | Posts filtered to "Possible match" | When we're not sure, we say so, and leave the post out of the counts. Names are shared, and a wrong match can hurt an honest business. |
| 1:14 | Report overview | There is no scam score. A post isn't proof, and silence isn't safety. So read the posts, then decide. |
| 1:23 | Home page | Check the evidence before you send the money. BeforeYouPay. |

## Technical walkthrough

| Time | On screen | Narration |
| --- | --- | --- |
| 0:00 | Diagram of the app and both subnets | BeforeYouPay is one Next.js app, one Postgres database, and two Bittensor subnets. Subnet 13 finds the posts. Subnet 64 reads their tone. |
| 0:13 | The same search, still running | When a search starts, the server plans up to 11 queries for X and Reddit. Searches for problems are balanced with searches for good experiences. |
| 0:23 | Show every query | Nothing is hidden. The report says what each subnet did, and lists every query, with its time and its result. If one fails, that shows too. |
| 0:34 | `src/lib/sn13/client.ts` on GitHub | This is the client for subnet 13. It has a timeout, limited retries and strict parsing. |
| 0:42 | `src/lib/chutes/tone.ts` on GitHub | And this code checks the AI model. Good or bad counts only with a quote that is in the post. If subnet 64 fails, word rules take over, and the report says so. |
| 0:55 | Reasons for one match | The model never decides who a post is about. Readable rules do that, and here are their reasons. |
| 1:02 | Check the hash | This check shows that the stored report hasn't changed. It's a fingerprint, not a blockchain transaction, and it can't make a post true. |
| 1:12 | Technology page | These numbers are measured on this deployment, for both subnets, failures included. |
| 1:18 | A CI run on GitHub | Unit, integration, and browser tests, with accessibility checks, run on every push. |
| 1:24 | `docs/EVALUATION.md` on GitHub | We also tested it on real posts. Word rules caught only 3 of 7 complaints. The model on subnet 64 caught 6. That's a small test, and it still makes mistakes. |
| 1:38 | Report overview | So the counts are a starting point, not a verdict. Coverage is partial, and every report says what it doesn't know. |
