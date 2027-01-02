# Chutes (subnet 64) integration

## Status

**Live since 2 January 2027.** In the sample report all 8 requests succeeded, in about 4 to 5 seconds each, and 144 of 148 answers were accepted. Word rules read the other 4, and the report says so. The [Technology page](https://beforeyoupay-miya.onrender.com/about) shows the current state.

Before that, the same client code was run against models on Chutes through OpenRouter, with fallback to other providers turned off. See the [evaluation](EVALUATION.md).

## Why a second subnet

SN13 finds posts. It does not say what they mean. Reading tone needs a language model, and subnet 64 runs open ones on independent miners. Each subnet does the job it exists for.

## How it is called

`POST https://llm.chutes.ai/v1/chat/completions`, the OpenAI-compatible form that [Chutes documents](https://chutes.ai/docs/getting-started/first-api-request/), from our server in [`client.ts`](../src/lib/chutes/client.ts).

| Step | Detail |
| --- | --- |
| Choose a model | `GET /v1/models`, then the first of `CHUTES_MODELS` that is served. Confidential-computing copies come first |
| Send | 20 posts per request, all requests at once, temperature 0, JSON answer |
| Check | [`tone.ts`](../src/lib/chutes/tone.ts) accepts only known labels, with a quote that is in the post |
| If it fails | Next copy, then next model, within 25 seconds. Then word rules |
| Record | Time, model, outcome and response hash, in the report and its manifest |

## Cost

At the prices listed on OpenRouter on 2 January 2027, 24 posts cost about $0.00006. A large report of 175 posts would cost well under one cent. Chutes' own price may differ.

## Switch it on

1. Create a key at [chutes.ai](https://chutes.ai) that may only call models, and add credit.
2. Set `CHUTES_API_KEY` in the Render service's environment.
3. Check it with the operator token. It reads three invented posts:

```bash
curl -s -X POST -H "Authorization: Bearer $MONITOR_TOKEN" https://beforeyoupay-miya.onrender.com/api/v1/internal/chutes-check
```
