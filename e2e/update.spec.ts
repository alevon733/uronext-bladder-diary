import { existsSync, readFileSync, statSync } from "node:fs";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import path from "node:path";
import { expect, test as base, type Page } from "@playwright/test";
import { version } from "../package.json";
import { sampleConfig, sampleDiary } from "../tests/helpers";
import { openWith } from "./helpers";

const NEXT = "99.0.0";
const TYPES: Record<string, string> = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".txt": "text/plain" };

/** Serves the exported app itself. After release() it is a newer version: another number and another service worker. */
const test = base.extend<{ site: { url: string; release: () => void } }>({
  site: async ({}, provide) => {
    let released = false;
    const server = createServer((request, response) => {
      const { pathname } = new URL(request.url!, "http://localhost");
      const file = [pathname, `${pathname}.html`, `${pathname}/index.html`].map((p) => path.join("out", p)).find((p) => existsSync(p) && statSync(p).isFile());
      if (!file) return void response.writeHead(404).end();
      const type = TYPES[path.extname(file)];
      response.writeHead(200, { "Content-Type": type ?? "application/octet-stream", "Cache-Control": "no-cache" });
      if (!type || !released) return void response.end(readFileSync(file));
      const text = readFileSync(file, "utf8").replaceAll(version, NEXT);
      response.end(pathname === "/sw.js" ? text.replace(/const VERSION = "\w+"/, 'const VERSION = "next"') : text);
    });
    await new Promise<void>((done) => server.listen(0, done));
    await provide({ url: `http://localhost:${(server.address() as AddressInfo).port}`, release: () => (released = true) });
    server.closeAllConnections();
    server.close();
  },
  baseURL: ({ site }, provide) => provide(site.url),
});

const diary = { entries: sampleDiary(), settings: { diary: sampleConfig }, now: "2027-01-14T09:00:00+01:00" };
const shown = (page: Page) => page.getByText(/^Version /);
const notice = (page: Page) => page.getByText("New version available");
/** What happens when a phone brings the app back to the front. */
const comeBack = (page: Page) => page.evaluate(() => void document.dispatchEvent(new Event("visibilitychange")));
const stored = (page: Page) => page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
/** Is the next version stored and in charge? */
const tookOver = (page: Page) =>
  page.evaluate(async () => {
    const registration = await navigator.serviceWorker.getRegistration();
    const busy = registration?.installing ?? registration?.waiting ?? registration?.active?.state !== "activated";
    return !busy && (await caches.keys()).includes("uronext-app-next");
  });

test("the Update button brings the new version and keeps the diary", async ({ page, site }) => {
  await openWith(page, diary, "/settings");
  await stored(page);
  await expect(shown(page)).toHaveText(new RegExp(`^Version ${version} \\(build [0-9a-f]{6}\\), \\d{4}-\\d{2}-\\d{2}$`));
  await expect(notice(page)).toHaveCount(0);

  site.release();
  await comeBack(page);
  await expect(notice(page)).toBeVisible();
  await expect(shown(page)).toContainText(version);
  await page.getByRole("button", { name: "Update" }).click();
  await expect(shown(page)).toContainText(NEXT);
  await expect(notice(page)).toHaveCount(0);
  await page.getByRole("link", { name: "Diary", exact: true }).click();
  await page.getByRole("button", { name: /Day 2/ }).click();
  await expect(page.getByText("1,510 ml")).toBeVisible();
});

test("a new version doesn't disturb an open entry, also not from another tab", async ({ page, context, site }) => {
  await openWith(page, diary, "/log/drink");
  await stored(page);
  await page.getByLabel("Amount in ml").fill("123");

  site.release();
  await comeBack(page);
  await expect.poll(() => tookOver(page)).toBe(true);
  await expect(notice(page)).toHaveCount(0);

  // A newly opened tab has the new version at once.
  const other = await context.newPage();
  await other.goto("/settings");
  await expect(shown(other)).toContainText(NEXT);

  await expect(page.getByLabel("Amount in ml")).toHaveValue("123");
  await page.getByRole("button", { name: "Save drink" }).click();
  await expect(page.getByText("Drink saved")).toBeVisible();
  // This tab still runs the old version, and one tap brings it up to date too.
  await page.getByRole("link", { name: "Settings" }).click();
  await expect(shown(page)).toContainText(version);
  await page.getByRole("button", { name: "Update" }).click();
  await expect(shown(page)).toContainText(NEXT);
});

test("refreshing the page brings the new version, on every screen and with other tabs open", async ({ page, context, site }) => {
  await openWith(page, diary, "/settings");
  await stored(page);
  const other = await context.newPage();
  await other.goto("/language");
  site.release();
  await expect(async () => {
    await page.reload();
    await expect(shown(page)).toContainText(NEXT, { timeout: 1000 });
  }).toPass();
});
