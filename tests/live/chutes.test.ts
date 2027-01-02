import { expect, test } from "vitest";
import { ChutesClient } from "@/lib/chutes/client";
import { SLANG } from "../eval/slang";

// Real requests to Chutes (Bittensor subnet 64). They cost well under a cent, and run only through `npm run test:live`.
const apiKey = process.env.CHUTES_API_KEY ?? "";
test("a key is set", () => expect(apiKey, "Set CHUTES_API_KEY to run the live tests").not.toBe(""));

test.runIf(apiKey)("reads slang, sarcasm and Pidgin that the word rules miss", async () => {
  const client = new ChutesClient({ apiKey, baseUrl: "https://llm.chutes.ai", timeoutMs: 60_000, models: ["qwen4-35b-a3b", "gemma-4-26b-a4b-it"] });
  const posts = SLANG.map(([, text], i) => ({ id: String(i), text }));
  const { readings } = await client.read("Lumo Crate", posts);
  const right = SLANG.filter(([want], i) => readings.get(String(i))?.signal === want).length;
  expect(right).toBeGreaterThanOrEqual(21);
});
