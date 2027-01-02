# Evaluation

Measured on 1 January 2027 with live SN13 posts, from the deployed app.

**In short:** posts shown as a clear match were about the right seller. The word rules are weak at tone: in the final test they missed more than half of the complaints and all of the good experiences. An AI model on Bittensor subnet 64 did much better on the same posts, so the app uses it when a Chutes key is set, with the word rules as a backup.

## Reading tone: word rules against subnet 64

Run on 2 January 2027 on the same 71 posts as the [final test](#final-test), with the same labels. The prompt was written before the first run and has not been changed since.

| 46 posts about the seller | Word rules | Qwen4 35B (first choice) | Gemma 4 26B (backup) |
| --- | --- | --- | --- |
| Right label | 33 of 46 | **43 of 46** | 38 of 46 |
| Real problems found | 3 of 7 | **6 of 7** | 7 of 7 |
| Called a problem, and really one | 3 of 5 | **6 of 6** | 7 of 8 |
| Good experiences found | 0 of 6 | **4 of 6** | 4 of 6 |
| Called good, and really so | 0 of 1 | **4 of 4** | 4 of 8 |

On the other 25 posts, which are not about the seller, Qwen called none good or bad. Gemma called two of them good. Qwen gave the same labels in three runs.

The backup was chosen after seeing these results, among models that Chutes serves directly. Gemma 4 31B (40 of 46) was the first plan, but Chutes does not serve it under that name. Qwen3 30B scored 39 of 46, with 5 false alarms about problems.

On [24 invented posts](../tests/eval/slang.ts) with slang, sarcasm and Pidgin, Qwen4 35B was right on all 24, and the word rules on 11. Those posts were written to be hard for the rules, and that check used a shorter prompt.

**How far to trust this:** 7 complaints and 6 good experiences are very few. The labels are by the same AI assistant that wrote the prompt. The models were reached on Chutes through OpenRouter, with the app's own client code, and the excerpts were the ones in the reports. Posts in other languages were not tested.

**A first look at live results:** in the [sample report](https://beforeyoupay-miya.onrender.com/reports/d48dd075-bf91-4201-ac47-6ccf86ed18b4) about Jumia, we read the start of each post that was called good or bad. Most labels looked right. At least two did not: a post quoting the shop's terms, and one that only says its author once returned something, were both called problems. This was a quick read, not a measured test.


## Final test

Rules `1.3.0`, on two sellers the rules had never been tried on. Jiji has a short name that is also a cat, a laugh and a news agency. Superbalist has a distinctive name.

| Question | Jiji | Superbalist | Together |
| --- | --- | --- | --- |
| Posts labelled by hand | 38 of 114 | 33 of 33 | 71 |
| Shown as confirmed or likely, and really about the seller | 3 of 3 | 26 of 26 | **29 of 29** |
| Posts about the seller that were shown as confirmed or likely | 3 of 13 | 26 of 33 | **29 of 46** |
| Flagged as a problem, and really one | 3 of 4 | 0 of 1 | **3 of 5** |
| Real problems that were flagged | 3 of 3 | 0 of 4 | **3 of 7** |
| Good experiences that were recognised | 0 of 1 | 0 of 5 | **0 of 6** |

Posts about the seller that were not clear matches still appear, marked "possible". They are left out of the counts.

Afterwards we made one small rule change (`1.3.1`: "I hope it's not fake" is no longer praise). The final test was not repeated.

## How the rules got here

Each round was labelled before looking at the app's answer. Its mistakes were then used to improve the rules, so only the newest round is a fair test.

| Rules | Seller | Clear matches that were right | Real problems flagged |
| --- | --- | --- | --- |
| 1.1.0 | Kilimall | 31 of 31 | 1 of 6 |
| 1.1.0 | Konga | **26 of 67** | 2 of 6 |
| 1.2.0 | Takealot | 37 of 38 | 5 of 15 |
| 1.2.0 | Zando | **0 of 4** | None in the sample |

Konga showed the worst fault. The word also appears in "Hong Konga", "DR Konga" and the game *Donkey Konga*, and the app treated them all as the shop. Since 1.2.0 a name alone is a clear match only when words about shopping are near it. On the same Konga posts, 24 of 28 clear matches were then right.

In the Zando sample no post was about the South African shop. Four about other businesses or markets with that name were still shown as likely. **If a name is shared, add the username or website.**

## Method

- One person's work: the AI assistant that wrote the rules also labelled the posts. A second, independent labeller would be better.
- Posts were sorted by ID, then every one, every second or every third was labelled. None were picked by content.
- Labels were based on excerpts, not the full thread.
- The samples are small. Treat the figures as a rough guide.

## SN13 itself

From uncached searches for Konga, Kilimall, Takealot, Zando, Jiji and Superbalist, over 365 days.

| Measure | Result |
| --- | --- |
| Queries answered within 60 seconds | 42 of 66 |
| Time for an answer | 9 to 41 seconds |
| Time for a whole report | About 62 seconds each, because at least one query always ran into the 60-second limit. The limit is now 48 seconds |
| Reposts and near copies grouped | 50 of 749 posts (7%), Jumia included |
| Posts from the last 90 days | 7 in 10 |
| Posts with a link to the original | All. We did not check that each link still opens |
| Cost per report | About $0.01 to $0.03, **if** the price is $0.15 per 1,000 records. We could not confirm the price |

A made-up name got no answer at all. So did some queries about real shops. The app therefore never reads silence as "no posts".

## Hand-written examples

`npm run eval` checks the rules against 51 sentences about an invented seller. It reads all 51 correctly, and shows 38 of 39 related posts as clear matches. These sentences were used to write the rules, so this only protects against breaking something that worked. The final test above shows how different real posts are.
