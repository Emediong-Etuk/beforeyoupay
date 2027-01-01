// Test-only stand-in for the SN13 endpoint. The seller's name selects the scenario.
import { createServer, type Server } from "node:http";
import { empty, ok, redditRow, xRow } from "./sn13.ts";

type Body = { source: string; keywords: string[]; keyword_mode: string; limit: number };

const X = [
  xRow("1001", "@zulakart I paid two weeks ago and my order still hasn't arrived. Call me on 08031234567", { days: 4, likes: 14 }),
  xRow("1002", "RT @user1001: @zulakart I paid two weeks ago and my order still hasn't arrived. Call me on 08031234567", { days: 3, retweet: true }),
  xRow("1003", "My Zulakart order arrived early and the shoes are great quality, highly recommend", { days: 12, likes: 6 }),
  xRow("1004", "Zulakart still has not refunded me after I returned the bag", { days: 40 }),
  xRow("1005", "Zulakart page @zulakart_official is asking for deposits, looks like a fake account", { days: 9 }),
  xRow("1006", "New stock is in! Nationwide delivery", { days: 2, username: "zulakart" }),
  xRow("1007", "Has anyone bought from Zulakart before?", { days: 30 }),
  xRow("1008", "<img src=x onerror=alert(1)> Zulakart <script>window.__pwned=1</script>", { days: 200 }),
  xRow("1009", "Completely unrelated post about football", { days: 1 }),
];
const REDDIT = [
  redditRow("aa1", "Zulakart review", "Ordered twice. Fast delivery both times, no complaints from me.", { days: 60 }),
  redditRow("aa2", "Ordering from zulakart.com", "The jacket I got was nothing like the picture.", { days: 95 }),
];

export const calls: Body[] = [];
/** Extra X rows, added by tests that need a new post to appear later. */
export const later: unknown[] = [];

export function startStub(port = 0): Promise<{ server: Server; url: string }> {
  const server = createServer(async (request, response) => {
    let text = "";
    for await (const chunk of request) text += chunk;
    const send = (status: number, body: unknown) => {
      response.writeHead(status, { "content-type": "application/json", "x-request-id": `stub-${calls.length}` });
      response.end(JSON.stringify(body));
    };
    if (request.method === "GET") return send(200, { stub: true });
    if (request.headers.authorization !== "Bearer stub-key") return send(401, { code: "unauthenticated", message: "bad key" });
    const body = JSON.parse(text) as Body;
    calls.push(body);
    const name = body.keywords.join(" ").toLowerCase();
    if (name.includes("downshop")) return send(503, { code: "unavailable", message: "no miners" });
    if (name.includes("slowshop")) await new Promise((r) => setTimeout(r, 1500));
    if (name.includes("partialshop") && body.source === "Reddit") return send(500, { code: "internal", message: "x" });
    if (name.includes("partialshop")) return send(200, ok([xRow("2001", "Partialshop delivered my parcel in good condition")]));
    if (name.includes("mama zeta")) {
      return send(200, ok(body.source === "X" ? [xRow("3001", "Dinner at Mama Zeta Restaurant was lovely"), xRow("3002", "mama zeta never delivered my dress")] : []));
    }
    if (!name.includes("zulakart")) return send(200, empty());
    const terms = body.keywords.filter((k) => k !== "r/all").map((k) => k.toLowerCase());
    const rows = body.source === "X" ? [...X, ...(later as typeof X)] : REDDIT;
    const matches = rows.filter((row) => {
      const all = JSON.stringify(row).toLowerCase();
      return body.keyword_mode === "all" ? terms.every((t) => all.includes(t)) : terms.some((t) => all.includes(t)) || all.includes("1009");
    });
    send(200, matches.length ? ok(matches) : empty());
  });
  return new Promise((resolve) => server.listen(port, "127.0.0.1", () => {
    const address = server.address();
    resolve({ server, url: `http://127.0.0.1:${typeof address === "object" && address ? address.port : port}` });
  }));
}

if (process.argv[1]?.endsWith("stub-server.ts")) {
  const { url } = await startStub(Number(process.env.STUB_PORT ?? 4013));
  console.log(`SN13 test stub on ${url}`);
}
