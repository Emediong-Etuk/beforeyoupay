import { chutes, ChutesClient, ToneError } from "@/lib/chutes/client";
import { env } from "@/lib/env";
import { handle, json } from "@/lib/http";
import { requireOperator } from "@/lib/internal-auth";

const PROBE = [
  { id: "a", text: "Lumo Crate don chop my money o, three weeks no shoe no reply" },
  { id: "b", text: "Third pair from Lumo Crate this year, never had an issue" },
  { id: "c", text: "Is Lumo Crate legit?" },
];

/** Operator check: which wanted models Chutes serves now and, with a key, how one of them reads three invented posts. */
export const POST = handle(async (request: Request) => {
  requireOperator(request);
  const e = env();
  const client = chutes();
  const code = (error: unknown) => (error instanceof ToneError ? error.code : "unavailable");
  const lookup = client ?? new ChutesClient({ apiKey: "none", baseUrl: e.CHUTES_BASE_URL, timeoutMs: 8000, models: e.CHUTES_MODELS.split(",") });
  const models = await lookup.available().catch(code);
  const served = await lookup.served().catch(code);
  const probe = client
    ? await client.read("Lumo Crate", PROBE).then((r) => ({ model: r.model, readings: Object.fromEntries(r.readings) }), (error) => ({ error: code(error) }))
    : null;
  return json({ configured: client !== null, wanted: e.CHUTES_MODELS, models, served, probe });
});
