import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";
import { LANGS } from "../src/lib/types";
import { DICTS } from "../src/i18n";
import { sampleConfig, sampleDiary } from "../tests/helpers";
import { openWith } from "./helpers";

process.env.TZ = "Europe/Vienna";
const finished = { entries: sampleDiary(), settings: { diary: sampleConfig }, now: "2027-01-14T09:00:00+01:00" };
const SCREENS = ["/", "/diary", "/share", "/settings", "/plan", "/setup", "/language", "/welcome", "/log/urination", "/log/drink", "/log/leak", "/log/sleep"];

test("first start to first night", async ({ page }) => {
  await page.clock.install({ time: new Date("2027-01-10T20:00:00+01:00") });
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Choose your language" })).toBeVisible();
  await expect(page.getByRole("button", { name: /English/ })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Next" }).click();
  await page.getByRole("button", { name: "Start my diary" }).click();
  await expect(page.getByRole("heading", { name: "Your diary starts when you wake up" })).toBeVisible();

  await page.clock.setFixedTime(new Date("2027-01-11T07:00:00+01:00"));
  await page.getByRole("button", { name: "I’m up for the day" }).click();
  await expect(page.getByRole("heading", { name: "Day 1 of 3" })).toBeVisible();

  // Two taps for a urination, and no invented amount
  await page.getByRole("link", { name: "Urination" }).click();
  await page.getByRole("button", { name: "Save urination" }).click();
  await page.getByRole("dialog", { name: "Install the app" }).getByRole("button", { name: "Close" }).click();
  await expect(page.getByText("Last: Urination, No amount at 07:00")).toBeVisible();

  // Undo
  await page.getByRole("link", { name: "Drink" }).click();
  await page.getByRole("button", { name: "Tea" }).click();
  await page.getByRole("button", { name: "Mug, 200 ml" }).click();
  await page.getByRole("button", { name: "Save drink" }).click();
  await expect(page.getByText("Last: Tea, 200 ml at 07:00")).toBeVisible();
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.getByText("Last: Urination, No amount at 07:00")).toBeVisible();

  // A time later than now means yesterday
  await page.clock.setFixedTime(new Date("2027-01-12T00:10:00+01:00"));
  await page.getByRole("link", { name: "Drink" }).click();
  await page.getByLabel("Time").fill("23:50");
  await expect(page.getByLabel("Day")).toHaveValue("2027-01-11");
  await page.getByLabel("Amount in ml").fill("250");
  await page.getByRole("button", { name: "Save drink" }).click();
  await expect(page.getByText("Last: Drink, 250 ml at 23:50")).toBeVisible();

  // Night: one tap saves the time, and the morning asks for the amount
  await page.getByRole("button", { name: "Going to bed" }).click();
  await expect(page.getByRole("heading", { name: "Good night" })).toBeVisible();
  await page.clock.setFixedTime(new Date("2027-01-12T03:20:00+01:00"));
  await page.getByRole("button", { name: /I got up to urinate/ }).click();
  await expect(page.getByText("Saved at 03:20")).toBeVisible();
  await page.clock.setFixedTime(new Date("2027-01-12T07:10:00+01:00"));
  await page.reload();
  await page.getByRole("button", { name: "I’m up for the day" }).click();
  await expect(page.getByRole("heading", { name: "Day 2 of 3" })).toBeVisible();
  await page.getByRole("link", { name: "Add amount" }).click();
  await expect(page.getByLabel("Time")).toHaveValue("03:20");
  await page.getByRole("button", { name: "300", exact: true }).click();
  await page.getByRole("button", { name: "Save urination" }).click();
  await expect(page.getByRole("heading", { name: "Add last night’s amounts" })).toBeHidden();
});

test("starting today, with the waking time", async ({ page }) => {
  await openWith(page, { entries: [], settings: {}, now: "2027-01-11T10:00:00+01:00" }, "/setup");
  await page.getByRole("button", { name: "One day more" }).click();
  await page.getByRole("button", { name: "Today" }).click();
  await page.getByLabel("When did you wake up today?").fill("06:45");
  await page.getByRole("button", { name: "Start my diary" }).click();
  await expect(page.getByRole("heading", { name: "Day 1 of 4" })).toBeVisible();
  await page.getByRole("link", { name: "Diary", exact: true }).click();
  await expect(page.getByRole("link", { name: /06:45 Woke up/ })).toBeVisible();
});

test("editing, back-dating and deleting", async ({ page }) => {
  await openWith(page, finished, "/diary");
  await page.getByRole("button", { name: /Day 2/ }).click();
  await expect(page.getByText("1,510 ml")).toBeVisible();
  await page.getByRole("link", { name: /13:50 Urination/ }).click();
  await page.getByLabel("Amount in ml").fill("320");
  await page.getByRole("button", { name: "Save urination" }).click();
  await page.getByRole("button", { name: /Day 2/ }).click();
  await expect(page.getByText("1,610 ml")).toBeVisible();

  // 01:30 on day 2 is the night after it, which is the next date
  await page.getByRole("link", { name: "Drink", exact: true }).last().click();
  await page.getByLabel("Time").fill("01:30");
  await expect(page.getByLabel("Day")).toHaveValue("2027-01-13");
  await page.getByLabel("Amount in ml").fill("100");
  await page.getByRole("button", { name: "Save drink" }).click();
  await page.getByRole("button", { name: /Day 2/ }).click();
  await expect(page.getByText("1,600 ml")).toBeVisible();
  await page.getByRole("link", { name: /01:30 Drink/ }).click();
  await page.getByRole("button", { name: "Delete this entry" }).click();
  await page.getByRole("button", { name: /Day 2/ }).click();
  await expect(page.getByText("1,500 ml")).toBeVisible();
});

test("works offline after the first visit and sends nothing to other servers", async ({ page, context }) => {
  const outside: string[] = [];
  page.on("request", (request) => {
    if (!request.url().startsWith("http://localhost:3000/") && !request.url().startsWith("blob:")) outside.push(request.url());
  });
  await openWith(page, finished);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await context.setOffline(true);
  for (const path of SCREENS) {
    await page.goto(path);
    await expect(page.locator("main:not([aria-busy]) h1"), path).toBeVisible();
  }
  // Moving inside the app loads page data on its own
  await page.goto("/");
  await page.getByRole("link", { name: "Share" }).click();
  await expect(page.getByRole("link", { name: "Save PDF" })).toBeVisible();
  await page.getByRole("link", { name: "Diary", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Diary", exact: true })).toBeVisible();
  expect(outside).toEqual([]);
});

test("deleting everything returns to the first step", async ({ page }) => {
  await openWith(page, finished, "/settings");
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await page.getByRole("button", { name: "Delete everything" }).click();
  await expect(page.getByRole("heading", { name: "Choose your language" })).toBeVisible();
  await page.goto("/diary");
  await expect(page.getByRole("heading", { name: "Choose your language" })).toBeVisible();
});

/** Elements whose content is wider than they are, apart from those that scroll or run on purpose. */
const clipped = (page: Page) =>
  page.evaluate(() =>
    [document.documentElement, ...document.querySelectorAll<HTMLElement>("main *:not(svg *, .tabs, .sr-only, .title-line, input, select), nav *:not(svg *)")]
      .filter((e) => e.scrollWidth > e.clientWidth + 1 && e.clientWidth > 0)
      .map((e) => `${e.tagName}.${e.className}: ${e.textContent?.slice(0, 40)}`),
  );

/** Words in titles and labels that continue on a second line. */
const brokenWords = (page: Page) =>
  page.evaluate(() => {
    const broken: string[] = [];
    for (const element of document.querySelectorAll("h1, h2, .big, .button, .choice, .log-button, .entry .name, nav a")) {
      const texts = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
      while (texts.nextNode()) {
        for (const word of texts.currentNode.textContent!.matchAll(/[\p{L}\p{M}]+/gu)) {
          const range = document.createRange();
          range.setStart(texts.currentNode, word.index);
          range.setEnd(texts.currentNode, word.index + word[0].length);
          if (new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size > 1) broken.push(word[0]);
        }
      }
    }
    return broken;
  });

for (const lang of LANGS) {
  test(`every screen and the PDF in ${lang}`, async ({ page }) => {
    await openWith(page, { ...finished, settings: { ...finished.settings, lang } });
    await page.setViewportSize({ width: 320, height: 700 });
    for (const path of SCREENS) {
      await page.goto(path);
      await expect(page.locator("main:not([aria-busy]) h1")).toBeVisible();
      await expect.poll(() => clipped(page), path).toEqual([]);
      expect(await brokenWords(page), path).toEqual([]);
    }
    await page.goto("/share");
    const download = page.waitForEvent("download");
    await page.getByRole("link", { name: DICTS[lang].share.download }).click();
    const file = await (await download).path();
    expect((await readFile(file)).subarray(0, 5).toString()).toBe("%PDF-");
  });
}

test("the doctor's name stands beside the logo, in English in every language", async ({ page }) => {
  await openWith(page, { entries: [], settings: { lang: "de", welcomed: false }, now: "2027-01-10T20:00:00+01:00" }, "/welcome");
  const brand = page.locator(".brand");
  await expect(brand).toHaveText("UroNext");
  const top = (await page.getByRole("heading", { level: 1 }).boundingBox())!.y;
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        const request = indexedDB.open("uronext-bladder-diary");
        request.onsuccess = () => {
          const tx = request.result.transaction("meta", "readwrite");
          tx.objectStore("meta").put({ name: "Dr. Example", speciality: null, phone: null, email: null, website: null, practices: [], photoUrl: null }, "doctor");
          tx.oncomplete = () => (request.result.close(), resolve());
        };
      }),
  );
  await page.reload();
  await expect(brand).toHaveText("UroNextby Dr. Example");
  expect((await page.getByRole("heading", { level: 1 }).boundingBox())!.y).toBe(top);
});

test("a word too wide for its title makes it smaller, then runs as one line", async ({ page }) => {
  const russian = { ...finished, settings: { ...finished.settings, lang: "ru" as const } };
  await page.setViewportSize({ width: 320, height: 700 });
  await openWith(page, russian, "/log/urination");
  const size = () => page.locator("h1 span").last().evaluate((e) => parseFloat(getComputedStyle(e).fontSize));
  await expect.poll(size).toBeLessThan(26);
  expect(await size()).toBeGreaterThan(20);
  await expect(page.locator("h1 .title-line")).toHaveCount(0);

  await page.setViewportSize({ width: 260, height: 700 });
  // The name is read once, although the running line shows it twice.
  const title = page.getByRole("heading", { level: 1, name: "Мочеиспускание", exact: true });
  const line = title.getByRole("button");
  await expect(line).toHaveAttribute("aria-pressed", "false");
  await line.press("Enter");
  await expect(line).toHaveAttribute("aria-pressed", "true");
  await expect(line.locator(".title-track")).toHaveCSS("animation-play-state", "paused");

  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(title).toBeVisible();
  await expect(line).toHaveCount(0);

  await page.setViewportSize({ width: 390, height: 700 });
  await expect(title.locator(".title-line")).toHaveCount(0);
});

test("the buttons on Today become rows when a label doesn't fit", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 667 });
  const running = { ...finished, now: "2027-01-12T16:10:00+01:00", entries: finished.entries.filter((e) => e.at < Date.parse("2027-01-12T16:10:00+01:00")) };
  for (const [lang, rows] of [["en", 2], ["de", 4], ["ru", 4]] as const) {
    await openWith(page, { ...running, settings: { ...running.settings, lang } });
    await expect
      .poll(() => page.locator(".log-button").evaluateAll((all) => new Set(all.map((b) => b.getBoundingClientRect().top)).size), lang)
      .toBe(rows);
  }
});

test("the language screen marks the choice and describes the device's language", async ({ page }) => {
  await openWith(page, { entries: [], settings: { welcomed: false }, now: "2027-01-11T10:00:00+01:00" }, "/language");
  await page.getByRole("button", { name: "Deutsch" }).click();
  await expect(page.locator(".language:has(svg)")).toHaveText("Deutsch");
  await expect(page.getByRole("button", { name: "English" })).toHaveAccessibleDescription("Sprache Ihres Geräts");
});

test("page title and installed name follow the language", async ({ page, request }) => {
  const html = await (await request.get("/")).text();
  expect(html).toContain("<title>UroNext | Bladder Diary</title>");
  expect(html).toContain('<meta property="og:image" content="https://diary.uronext.app/og.png"/>');
  expect(html).toContain('<meta name="twitter:card" content="summary_large_image"/>');

  for (const lang of LANGS) {
    await openWith(page, { ...finished, settings: { ...finished.settings, lang } });
    const { appName } = DICTS[lang];
    await expect(page).toHaveTitle(`UroNext | ${appName}`);
    await page.locator("nav a[href='/settings']").click();
    await expect(page.locator("main h1")).toHaveText(DICTS[lang].settings.title);
    await expect(page).toHaveTitle(`UroNext | ${appName}`);
    await expect(page.locator('meta[name="apple-mobile-web-app-title"]')).toHaveAttribute("content", appName);
    const link = page.locator('link[rel="manifest"]');
    await expect(link).toHaveCount(1);
    const response = await request.get((await link.getAttribute("href"))!);
    expect(await response.json()).toMatchObject({ id: "/", name: appName, short_name: appName });
  }
});

test("the first screens share one logo size and keep the space above the button", async ({ page }) => {
  // A browser tab on a small phone
  await page.setViewportSize({ width: 320, height: 450 });
  for (const lang of LANGS) {
    const logos: number[] = [];
    for (const [path, welcomed] of [["/language", false], ["/welcome", false], ["/setup", true]] as const) {
      await openWith(page, { entries: [], settings: { lang, welcomed }, now: "2027-01-11T10:00:00+01:00" }, path);
      const { logo, gap } = await page.evaluate(() => {
        const button = document.querySelector(".push .button")!.getBoundingClientRect();
        const before = document.querySelector(".push")!.previousElementSibling!.getBoundingClientRect();
        return { logo: document.querySelector(".brand > .logo")?.getBoundingClientRect().width, gap: button.top - before.bottom };
      });
      if (logo) logos.push(logo);
      expect(gap, `${lang} ${path}`).toBeGreaterThanOrEqual(56);
    }
    expect(logos).toEqual([84, 84]);
  }
});

test("a reminder has a title and the text below", async ({ page, context }) => {
  await page.goto("/language");
  await page.evaluate(() => navigator.serviceWorker.ready);
  const shown = await context.serviceWorkers()[0].evaluate(() => {
    const calls: unknown[] = [];
    const worker = globalThis as unknown as { registration: { showNotification: (title: string, options: NotificationOptions) => Promise<void> } };
    worker.registration.showNotification = async (title, { body, lang }) => void calls.push({ title, body, lang });
    const PushEvent = (globalThis as unknown as { PushEvent: new (type: string, init: object) => Event }).PushEvent;
    dispatchEvent(new PushEvent("push", { data: JSON.stringify({ title: "Zeit für Ihre Erinnerung", lang: "de", time: "14:25" }) }));
    return calls;
  });
  expect(shown).toEqual([{ title: "Mitteilung", body: "Zeit für Ihre Erinnerung", lang: "de" }]);
});
