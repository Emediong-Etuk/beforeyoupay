# Chutes (subnet 64) integration

## Status

**Built and tested, and waiting for credit.** The live site has a key and finds the model, but Chutes refuses its requests because the account has no credit. Until then word rules read tone, and every report says so. The [Technology page](https://beforeyoupay-miya.onrender.com/about) shows the current state.

The same client code has been run against models on Chutes through OpenRouter, with fallback to other providers turned off. See the [evaluation](EVALUATION.md). No direct request to Chutes has succeeded yet.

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
