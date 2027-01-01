# Evaluation

## Real SN13 records

**Not done.** It needs a working API key. Match precision, topic precision, duplicate rate, working links, freshness, response time and cost on real data are all unknown.

The plan: search several public businesses, take every post returned rather than a selection, label each by hand, and publish the numbers here, including the poor ones. The Technology page already measures response time, success rate, links and estimated cost from the deployment's own log.

## Hand-written examples

`npm run eval` checks the rules against 51 labelled sentences about an invented seller. They cover exact matches, same-name businesses, similar usernames, unrelated mentions, ambiguous complaints and positive reviews. They are not SN13 data.

| Measure | First run | Now |
| --- | --- | --- |
| Overall reading of the post (problem, good, mixed, neutral) | 48 of 51 | 51 of 51 |
| Unrelated posts shown as confirmed or likely | 0 of 10 | 0 of 10 |
| Related posts shown as confirmed or likely | 39 of 39 | 39 of 39 |

**These numbers do not measure real accuracy.** The rules were corrected using this same set, and the same author wrote both. They only protect against breaking something that worked. Expect lower results on real posts.
