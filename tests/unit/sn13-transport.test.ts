import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { createSecureServer, type Http2SecureServer } from "node:http2";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, expect, it } from "vitest";
import { Sn13Client } from "@/lib/sn13/client";
import { sanitise } from "@/lib/sn13/sample";
import { http2Fetch } from "@/lib/sn13/transport";
import { ok, xRow } from "../fixtures/sn13";

// Like the real API, this server speaks HTTP/2 only.
let server: Http2SecureServer;
let ca: string;
beforeAll(async () => {
  process.env.SESSION_SECRET = "unit-test-secret-unit-test-secret-1";
  process.env.DATABASE_URL = "postgres://unused";
  const dir = mkdtempSync(path.join(tmpdir(), "byp-"));
  execFileSync("openssl", ["req", "-x509", "-newkey", "rsa:2048", "-nodes", "-days", "1", "-subj", "/CN=localhost", "-addext", "subjectAltName=DNS:localhost",
    "-keyout", `${dir}/key.pem`, "-out", `${dir}/cert.pem`], { stdio: "ignore" });
  ca = readFileSync(`${dir}/cert.pem`, "utf8");
  server = createSecureServer({ key: readFileSync(`${dir}/key.pem`), cert: ca, allowHTTP1: false }, (request, response) => {
    request.resume();
    response.writeHead(200, { "content-type": "application/json" });
    response.end(JSON.stringify(ok([xRow("1", `over HTTP/${request.httpVersion}`)])));
  });
  rmSync(dir, { recursive: true });
  await new Promise<void>((resolve) => server.listen(0, resolve));
});
afterAll(() => { server.close(); });

it("reaches a server that only accepts HTTP/2", async () => {
  const baseUrl = `https://localhost:${(server.address() as AddressInfo).port}`;
  const client = new Sn13Client({ apiKey: "k", baseUrl, timeoutMs: 5000, fetch: http2Fetch({ ca }) });
  const result = await client.search({ source: "x", keywords: ["a"], keywordMode: "any", startDate: "2026-01-01", endDate: "2026-02-01", limit: 1 });
  expect(result.records[0]!.text).toBe("over HTTP/2.0");
});

it("removes people's details from saved samples", () => {
  const out = JSON.stringify(sanitise({ uri: "https://x.com/jane/status/1", text: "@jane call 08031234567 or a@b.com", user: { id: "9", username: "jane", followers_count: 3 } }));
  expect(out).not.toMatch(/jane|0803|a@b|"9"/);
  expect(out).toContain("followers_count");
});
