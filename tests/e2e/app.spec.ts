import AxeBuilder from "@axe-core/playwright";
import { expect, test as base, type Page } from "@playwright/test";

// Every test fails on a console error or an uncaught exception.
const test = base.extend<{ page: Page }>({
  page: async ({ page }, provide) => {
    const problems: string[] = [];
    page.on("console", (m) => m.type() === "error" && !/status of (404|503|422)/.test(m.text()) && problems.push(m.text()));
    page.on("pageerror", (e) => problems.push(e.message));
    await provide(page);
    expect(problems).toEqual([]);
  },
});

async function search(page: Page, name: string, extra: { handle?: string; website?: string } = {}) {
  await page.goto("/search");
  await page.getByLabel("Seller or business name").fill(name);
  if (extra.handle) await page.getByLabel("Username").fill(extra.handle);
  if (extra.website) await page.getByLabel("Website or profile link").fill(extra.website);
  await page.getByRole("button", { name: "Search public posts" }).click();
}
async function report(page: Page) {
  await search(page, "Zulakart", { handle: "@zulakart", website: "zulakart.com" });
  await page.waitForURL(/\/reports\//);
  await expect(page.getByRole("heading", { name: "Posts about Zulakart" })).toBeVisible();
}
const accessible = async (page: Page) => {
  // A refresh swaps the <title> for a moment. Scan the settled page; a title that stays missing still fails here.
  await expect(page).toHaveTitle(/\S/);
  expect((await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze()).violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(" ")}`)).toEqual([]);
};

test("a guest goes from the home page to a report with good and bad posts @mobile", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Seller or business name").fill("Zulakart");
  await page.getByRole("button", { name: "Check this seller" }).click();
  await expect(page.getByLabel("Seller or business name")).toHaveValue("Zulakart");
  await page.getByRole("button", { name: "Search public posts" }).click();
  await page.waitForURL(/\/reports\//);
  const posts = page.getByRole("article").getByRole("listitem");
  await expect(posts.getByText("Reported problem", { exact: true }).first()).toBeVisible();
  await expect(posts.getByText("Good experience", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("Test data. These posts are invented")).toBeVisible();
  await expect(page.getByText("08031234567")).toHaveCount(0);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
  await page.waitForTimeout(400);
  await accessible(page);
});

test("progress comes from the server's stored stage", async ({ page }) => {
  await search(page, "Slowshop");
  await expect(page.getByText(/^\d+ of 11 queries answered/)).toBeVisible();
  await accessible(page);
  const status = await page.request.get(page.url().replace("/searches/", "/api/v1/searches/"));
  expect(await status.json()).toMatchObject({ status: "running", stage: "querying" });
  await page.waitForURL(/\/reports\//, { timeout: 20_000 });
});

test("finding details explain the match, link to the source and take feedback", async ({ page }) => {
  await report(page);
  const card = page.getByRole("article").filter({ hasText: "still hasn't arrived" }).last();
  await expect(card.getByText("Confirmed match")).toBeVisible();
  const link = card.getByRole("link", { name: "Open on X" });
  await expect(link).toHaveAttribute("href", "https://x.com/i/status/1001");
  await expect(link).toHaveAttribute("rel", /noopener/);
  await card.getByRole("button", { name: "Details" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByText("Mentions the exact username @zulakart")).toBeVisible();
  await expect(dialog.getByText("Reposts and copies")).toBeVisible();
  await dialog.getByRole("button", { name: "It's a different seller" }).click();
  await expect(dialog.getByText("Your answer is recorded")).toBeVisible();
  await accessible(page);
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
});

test("a post read by the model shows its quote and what read it", async ({ page }) => {
  await report(page);
  await expect(page.getByText(/An AI model on Bittensor subnet 64 sorted them/)).toBeVisible();
  await expect(page.getByTestId("tone")).toContainText("Qwen/Qwen4-35B-A3B on Chutes, Bittensor subnet 64, in 1 request");
  const card = page.getByRole("article").filter({ hasText: "chop my money" }).last();
  await expect(card.getByRole("heading", { name: "A post reports a problem with a refund or payment." })).toBeVisible();
  await card.getByRole("button", { name: "Details" }).click();
  await expect(page.getByRole("dialog")).toContainText("“chop my money”");
  await expect(page.getByRole("dialog")).toContainText("An AI model on Bittensor subnet 64 (Chutes)");
});

test("filters narrow the list and can be cleared", async ({ page }) => {
  await report(page);
  await page.getByLabel("Source").selectOption("reddit");
  await expect(page.getByText(/^Showing 3 of/)).toBeVisible();
  await page.getByLabel("What it says").selectOption("positive");
  await expect(page.getByText(/^Showing 1 of/)).toBeVisible();
  await page.getByRole("button", { name: "Clear filters" }).click();
  await expect(page.getByText(/^Showing/)).toHaveCount(0);
});

test("ambiguous names are flagged for the reader", async ({ page }) => {
  await search(page, "Mama Zeta");
  await page.waitForURL(/\/reports\//);
  await expect(page.getByText(/1 of 2 posts may be about someone else/)).toBeVisible();
  await expect(page.getByText(/may be part of a longer one: “Mama Zeta Restaurant”/)).toBeVisible();
});

test("an empty result doesn't suggest the seller is safe", async ({ page }) => {
  await search(page, "Emptyshop");
  await page.waitForURL(/\/reports\//);
  await expect(page.getByRole("heading", { name: "We found no posts about this seller" })).toBeVisible();
  await expect(page.getByText("That does not mean the seller is safe")).toBeVisible();
  await accessible(page);
});

test("partial and total SN13 failures are shown as failures", async ({ page }) => {
  await search(page, "Partialshop");
  await page.waitForURL(/\/reports\//);
  await expect(page.getByText("This report is incomplete.")).toBeVisible();
  // Chutes is down for this name too, and the report must say who read the posts.
  await expect(page.getByText(/The AI model that reads tone did not answer, so fixed word rules sorted them/)).toBeVisible();
  await search(page, "Downshop");
  await expect(page.getByRole("heading", { name: "SN13 is not responding" })).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText("This says nothing about Downshop")).toBeVisible();
  expect(page.url()).toContain("/searches/");
});

test("post text is never rendered as HTML", async ({ page }) => {
  await report(page);
  await expect(page.getByText("<script>window.__pwned=1</script>")).toBeVisible();
  expect(await page.evaluate(() => "__pwned" in window)).toBe(false);
});

test("the report hash can be checked in the browser and outside it", async ({ page }) => {
  await report(page);
  await page.getByRole("button", { name: "Check the hash" }).click();
  await expect(page.getByText("The hash matches.")).toBeVisible();
  const api = page.url().replace("/reports/", "/api/v1/reports/");
  const manifest = await (await page.request.get(`${api}/manifest`)).json();
  const { createHash } = await import("node:crypto");
  expect(createHash("sha256").update(await (await page.request.get(`${api}/payload`)).body()).digest("hex")).toBe(manifest.payload.sha256);
  expect(manifest.onChain.transaction).toBeNull();
});

test("the watchlist saves, monitors on opt-in and removes @mobile", async ({ page }) => {
  await report(page);
  await page.getByRole("button", { name: "Save seller" }).click();
  await page.getByRole("link", { name: "In your watchlist" }).click();
  await expect(page.getByRole("heading", { name: "Zulakart" })).toBeVisible();
  await expect(page.getByText("No alert does not mean a seller is safe.")).toBeVisible();
  const box = page.getByRole("checkbox", { name: /Alert me here/ });
  await expect(box).not.toBeChecked();
  await box.click();
  await expect(box).toBeChecked();
  await accessible(page);
  await box.click();
  await expect(box).not.toBeChecked();
  await page.getByRole("button", { name: "Remove Zulakart" }).click();
  await expect(page.getByText("No sellers saved yet")).toBeVisible();
});

test("reports are private until shared, and only the owner can change them", async ({ page, browser, baseURL }) => {
  await report(page);
  const api = page.url().replace("/reports/", "/api/v1/reports/");
  const stranger = await browser.newContext({ baseURL });
  const other = await stranger.newPage();
  expect((await other.goto(page.url()))!.status()).toBe(404);
  expect((await stranger.request.get(api)).status()).toBe(404);
  expect((await stranger.request.get(`${api}/findings`)).status()).toBe(404);
  const headers = { origin: baseURL! };
  const reportId = page.url().split("/").pop();
  expect((await stranger.request.post("/api/v1/watchlist", { headers, data: { reportId } })).status()).toBe(404);
  await page.getByRole("button", { name: "Share link" }).click();
  await expect(page.getByRole("button", { name: "Stop sharing" })).toBeVisible();
  expect((await other.goto(page.url()))!.status()).toBe(200);
  await expect(other.getByRole("button", { name: "Delete" })).toHaveCount(0);
  expect((await stranger.request.delete(api, { headers })).status()).toBe(404);
  await stranger.close();
});

test("the API rejects cross-site, malformed and oversized requests", async ({ request, baseURL }) => {
  const headers = { origin: baseURL! };
  expect((await request.post("/api/v1/searches", { headers: { origin: "https://evil.example" }, data: { name: "Zulakart" } })).status()).toBe(403);
  expect((await request.post("/api/v1/searches", { data: { name: "Zulakart" } })).status()).toBe(403);
  expect((await request.post("/api/v1/searches", { headers, form: { name: "Zulakart" } })).status()).toBe(415);
  expect((await request.post("/api/v1/searches", { headers, data: { name: "x".repeat(20_000) } })).status()).toBe(413);
  const invalid = await request.post("/api/v1/searches", { headers, data: { name: "!", website: "javascript:alert(1)" } });
  expect(invalid.status()).toBe(422);
  expect((await invalid.json()).error.fields).toMatchObject({ name: expect.any(String), website: expect.any(String) });
  expect((await request.get("/api/v1/reports/' or 1=1--")).status()).toBe(404);
  expect((await request.post("/api/v1/internal/monitor")).status()).toBe(401);
  expect((await request.post("/api/v1/internal/monitor", { headers: { authorization: "Bearer e2e-monitor-token" } })).status()).toBe(202);
  expect((await request.post("/api/v1/internal/sn13-sample")).status()).toBe(401);
});

test("pages send security headers", async ({ request }) => {
  const headers = (await request.get("/")).headers();
  expect(headers["content-security-policy"]).toMatch(/script-src 'self' 'nonce-[^']+' 'strict-dynamic';/);
  expect(headers).toMatchObject({ "x-frame-options": "DENY", "x-content-type-options": "nosniff" });
  expect(headers["x-powered-by"]).toBeUndefined();
});

test("form errors are announced and focus the field", async ({ page }) => {
  await page.goto("/search");
  await page.getByRole("button", { name: "Search public posts" }).click();
  await expect(page.getByText("Enter the seller's name")).toBeVisible();
  await expect(page.getByLabel("Seller or business name")).toBeFocused();
});

test("information pages are accessible and fit a phone @mobile", async ({ page }) => {
  for (const path of ["/", "/search", "/methodology", "/about", "/privacy", "/watchlist"]) {
    await page.goto(path);
    await accessible(page);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), path).toBeLessThanOrEqual(0);
  }
});

test("the judge tour walks through real pages and can be skipped", async ({ page }) => {
  await page.goto("/?tour=1");
  const tour = page.getByRole("complementary", { name: "Judge tour" });
  await expect(tour.getByText("1 of 5")).toBeVisible();
  await tour.getByRole("button", { name: "Next" }).click();
  await page.waitForURL("**/search");
  await expect(tour.getByText("2 of 5")).toBeVisible();
  await tour.getByRole("button", { name: "Skip tour" }).click();
  await expect(tour).toBeHidden();
});

test("the judge tour ends when the visitor goes their own way", async ({ page }) => {
  const tour = page.getByRole("complementary", { name: "Judge tour" });
  await page.goto("/?tour=1");
  await tour.getByRole("button", { name: "Next" }).click();
  await page.waitForURL("**/search");
  await page.reload();
  await expect(tour.getByText("2 of 5")).toBeVisible();
  await page.goto("/methodology");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.waitForTimeout(500);
  expect(new URL(page.url()).pathname).toBe("/methodology");
  await expect(tour).toBeHidden();

  await page.goto("/?tour=1");
  for (const [n, path] of [[2, "/search"], [3, "/methodology"], [4, "/about"], [5, "/search"]] as const) {
    await tour.getByRole("button", { name: "Next" }).click();
    await page.waitForURL(`**${path}`);
    await expect(tour.getByText(`${n} of 5`)).toBeVisible();
  }
  await page.getByLabel("Seller or business name").fill("Zulakart");
  await page.getByRole("button", { name: "Search public posts" }).click();
  await page.waitForURL(/\/reports\//, { timeout: 20_000 });
  await expect(tour).toBeHidden();
});

test.describe("without an SN13 key", () => {
  test.use({ baseURL: "http://localhost:3101" });
  test("says that live search is not connected and shows no results", async ({ page }) => {
    await page.goto("/search");
    await expect(page.getByText("Live search is not connected on this deployment yet")).toBeVisible();
    await page.getByLabel("Seller or business name").fill("Zulakart");
    await page.getByRole("button", { name: "Search public posts" }).click();
    await expect(page.getByText("so no search was made")).toBeVisible();
  });
});

test("deleting my data removes access to my reports", async ({ page }) => {
  await report(page);
  const url = page.url();
  await page.goto("/privacy");
  page.on("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Delete my data" }).click();
  await expect(page.getByText("Nothing is linked to this browser any more")).toBeVisible();
  expect((await page.goto(url))!.status()).toBe(404);
});
