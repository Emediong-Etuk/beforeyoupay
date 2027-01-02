import { describe, expect, it } from "vitest";
import { ChutesClient, type ChutesOptions } from "@/lib/chutes/client";
import { findQuote, parseReadings } from "@/lib/chutes/tone";

const posts = [{ id: "a", text: "I paid Lumo Crate and my order  never came.\nIt’s been weeks" }, { id: "b", text: "Lumo Crate is great, bought twice" }];
const answer = (rows: unknown) => JSON.stringify({ choices: [{ message: { content: JSON.stringify({ posts: rows }) } }] });
const good = answer([{ n: 1, label: "problem", topics: ["delivery"], quote: "my order never came" }, { n: 2, label: "positive", quote: "bought twice" }]);

describe("the model only proposes", () => {
  it("accepts a label with words that are in the post, and shows them as they stand there", () => {
    const r = parseReadings(good, posts)!;
    expect(r.get("a")).toEqual({ signal: "problem", categories: [{ category: "delivery", evidence: "my order never came" }] });
    expect(r.get("b")).toEqual({ signal: "positive", categories: [{ category: "positive_experience", evidence: "bought twice" }] });
    expect(findQuote(posts[0]!.text, "“it's been weeks…”")).toBe("It's been weeks");
  });
  it("rejects a label with an invented, missing or borrowed quote", () => {
    for (const quote of ["they stole my money", "", null, undefined, "bought twice"]) {
      expect(parseReadings(answer([{ n: 1, label: "problem", topics: ["delivery"], quote }, { n: 2, label: "neutral" }]), posts)!.has("a")).toBe(false);
    }
  });
  it("ignores unknown labels, topics and post numbers, and two answers for one post", () => {
    const r = parseReadings(answer([
      { n: 1, label: "scammer", quote: "my order never came" }, { n: 9, label: "neutral" }, "text",
      { n: 2, label: "problem", topics: ["theft"], quote: "bought twice" },
    ]), posts)!;
    expect([...r]).toEqual([["b", { signal: "problem", categories: [{ category: "other", evidence: "bought twice" }] }]]);
    expect(parseReadings(answer([{ n: 1, label: "neutral" }, { n: 1, label: "positive", quote: "I paid" }, { n: 2, label: "neutral" }]), posts)!.has("a")).toBe(false);
  });
  it("refuses an answer it can't read", () => {
    for (const body of ["", "{}", "<html>", answer("no"), answer([]), JSON.stringify({ choices: [{ message: { content: "Sure! All good." } }] })]) expect(parseReadings(body, posts)).toBeNull();
  });
});

describe("Chutes client", () => {
  const setup = (reply: (model: string) => Response | Promise<Response>, extra: Partial<ChutesOptions> = {}, served = ["a/One", "a/One-TEE", "b/Two", "c/Three"]) => {
    const asked: string[] = [];
    const client = new ChutesClient({
      apiKey: "k", baseUrl: "https://example.test", timeoutMs: 3000, models: ["one", "two"], ...extra,
      fetch: async (url, init) => {
        if (String(url).endsWith("/models")) return Response.json({ data: served.map((id) => ({ id })) });
        const body = JSON.parse(String(init?.body)) as { model: string };
        asked.push(body.model);
        return reply(body.model);
      },
    });
    return { client, asked };
  };
  it("prefers the confidential copy of the first wanted model", async () => {
    const { client, asked } = setup(() => new Response(good, { headers: { "x-request-id": "r1" } }));
    expect(await client.read("Lumo Crate", posts)).toMatchObject({ model: "a/One-TEE", providerRequestId: "r1", responseSha256: expect.stringMatching(/^[a-f\d]{64}$/) });
    expect(asked).toEqual(["a/One-TEE"]);
  });
  it("tries the next copy, then the next model, after an outage or nonsense", async () => {
    const { client, asked } = setup((m) => (m === "b/Two" ? new Response(good) : m === "a/One" ? new Response("nonsense") : new Response("", { status: 503 })));
    expect((await client.read("Lumo Crate", posts)).model).toBe("b/Two");
    expect(asked).toEqual(["a/One-TEE", "a/One", "b/Two"]);
  });
  it("stops at once for a bad key or an empty balance", async () => {
    for (const [status, code] of [[401, "auth"], [402, "quota"]] as const) {
      const { client, asked } = setup(() => new Response("", { status }));
      await expect(client.read("Lumo Crate", posts)).rejects.toMatchObject({ code });
      expect(asked).toHaveLength(1);
    }
  });
  it("gives up at the timeout, and when no wanted model is served", async () => {
    const hang = new ChutesClient({ apiKey: "k", baseUrl: "https://example.test", timeoutMs: 600, models: ["one"], fetch: (_, init) => new Promise((_ok, no) => init!.signal!.addEventListener("abort", () => no(new Error("aborted")))) });
    await expect(hang.read("Lumo Crate", posts)).rejects.toMatchObject({ code: "timeout" });
    await expect(setup(() => new Response(good), {}, ["z/Other"]).client.read("Lumo Crate", posts)).rejects.toMatchObject({ code: "no_model" });
  });
});
