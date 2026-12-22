import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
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

for (const lang of LANGS) {
  test(`every screen and the PDF in ${lang}`, async ({ page }) => {
    await openWith(page, { ...finished, settings: { ...finished.settings, lang } });
    await page.setViewportSize({ width: 320, height: 700 });
    for (const path of SCREENS) {
      await page.goto(path);
      await expect(page.locator("main:not([aria-busy]) h1")).toBeVisible();
      const clipped = await page.evaluate(() =>
        [document.documentElement, ...document.querySelectorAll<HTMLElement>("main *:not(svg *, .tabs, .sr-only, input, select), nav *:not(svg *)")]
          .filter((e) => e.scrollWidth > e.clientWidth + 1 && e.clientWidth > 0)
          .map((e) => `${e.tagName}.${e.className}: ${e.textContent?.slice(0, 40)}`),
      );
      expect(clipped, path).toEqual([]);
    }
    await page.goto("/share");
    const download = page.waitForEvent("download");
    await page.getByRole("link", { name: DICTS[lang].share.download }).click();
    const file = await (await download).path();
    expect((await readFile(file)).subarray(0, 5).toString()).toBe("%PDF-");
  });
}
