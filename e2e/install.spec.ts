import { expect, test, type Page } from "@playwright/test";
import { DICTS } from "../src/i18n";
import { LANGS } from "../src/lib/types";
import { entry, sampleConfig, sampleDiary } from "../tests/helpers";
import { openWith } from "./helpers";

process.env.TZ = "Europe/Vienna";
const now = "2027-01-11T10:00:00+01:00";
const running = { entries: [entry("wake", "2027-01-11 06:50"), entry("void", "2027-01-11 09:10", { ml: 160 })], settings: { diary: sampleConfig, installOffered: false }, now };
const sheet = (page: Page) => page.getByRole("dialog", { name: "Install the app" });

test.describe("on iPhone", () => {
  test.use({ userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.0 Mobile/15E148 Safari/604.1" });

  test("the instructions come before the diary is set up", async ({ page }) => {
    await openWith(page, { entries: [], settings: { welcomed: false }, now }, "/welcome");
    const next = page.getByRole("button", { name: "Next" });
    await next.click();
    await expect(sheet(page)).toContainText("Add to Home Screen");
    await expect(sheet(page)).toContainText("Already have the app?");
    await page.keyboard.press("Escape");
    await expect(sheet(page)).toBeHidden();
    await expect(next).toBeFocused();
    await next.click();
    await sheet(page).getByRole("button", { name: "Close" }).click();
    await expect(page).toHaveURL(/welcome/);
    await next.click();
    await sheet(page).getByRole("button", { name: "Continue in the browser" }).click();
    await expect(page).toHaveURL(/setup/);
    await expect(sheet(page)).toBeHidden();
  });

  test("they come back before a new diary, but not by themselves on Today", async ({ page }) => {
    await openWith(page, running);
    await expect(page.getByRole("heading", { name: "Day 1 of 3" })).toBeVisible();
    await expect(sheet(page)).toBeHidden();
    await openWith(page, { entries: sampleDiary(), settings: { diary: sampleConfig }, now: "2027-01-14T09:00:00+01:00" });
    await page.getByRole("button", { name: DICTS.en.today.doneNew }).click();
    await page.getByRole("button", { name: DICTS.en.today.newConfirmYes }).click();
    await expect(sheet(page)).toBeVisible();
    await sheet(page).getByRole("button", { name: "Continue in the browser" }).click();
    await expect(page).toHaveURL(/setup/);
  });
});

test.describe("on Android", () => {
  /** What Chrome does when the app can be installed. */
  const offer = (page: Page, outcome: string, delay = 0) =>
    page.evaluate(([outcome, delay]) => {
      const prompt = async () => {
        document.body.dataset.asked = "yes";
        if (outcome === "accepted") setTimeout(() => dispatchEvent(new Event("appinstalled")), delay);
        return { outcome };
      };
      dispatchEvent(Object.assign(new Event("beforeinstallprompt"), { prompt }));
    }, [outcome, delay] as const);

  test("the sheet opens once by itself after the first entry, and the card stays", async ({ page }) => {
    await openWith(page, { ...running, entries: running.entries.slice(0, 1) });
    await expect(page.getByRole("heading", { name: "Day 1 of 3" })).toBeVisible();
    await expect(sheet(page)).toBeHidden();
    await openWith(page, running);
    await expect(sheet(page)).toContainText("in the browser");
    await sheet(page).getByRole("button", { name: "Close" }).click();
    await page.reload();
    const card = page.getByRole("button", { name: "Show me how" });
    await expect(card).toBeVisible();
    await expect(sheet(page)).toBeHidden();
    await card.click();
    await expect(sheet(page)).toBeVisible();
    await sheet(page).getByRole("button", { name: "Close" }).click();
    await page.getByRole("button", { name: "Not now" }).click();
    await expect(card).toBeHidden();
  });

  test("the button asks the browser to install", async ({ page }) => {
    await openWith(page, running);
    await offer(page, "dismissed");
    await page.getByRole("button", { name: "Tap to install" }).click();
    await expect(sheet(page)).toBeHidden();
    await expect(page.locator("body")).toHaveAttribute("data-asked", "yes");

    // Installing can finish at once or take a while.
    for (const delay of [0, 1, 20, 500]) {
      await page.reload();
      await expect(page.getByRole("button", { name: "Show me how" })).toBeVisible(); // The page listens for the event now
      await offer(page, "accepted", delay);
      await page.getByRole("button", { name: "Show me how" }).click();
      await page.getByRole("button", { name: "Tap to install" }).click();
      const done = page.getByRole("dialog", { name: "App installed" });
      await expect(done).toContainText("Your entries are already in the app.");
      await page.waitForTimeout(100);
      await expect(done).toBeVisible();
      await page.getByRole("button", { name: "Close" }).click();
      await expect(page.getByRole("button", { name: "Show me how" })).toBeHidden();
    }
  });
});

test.describe("in the browser, with the app installed", () => {
  const found = (page: Page) => page.getByRole("dialog", { name: DICTS.en.install.found });
  test.beforeEach(({ page }) =>
    page.addInitScript(() => Object.assign(navigator, { getInstalledRelatedApps: async () => [{ platform: "webapp" }] })),
  );

  test("the app is suggested once, and nothing asks to install it", async ({ page }) => {
    await openWith(page, running);
    await page.evaluate(() => sessionStorage.clear()); // As in a new tab
    await page.reload();
    await expect(found(page)).toContainText("on your home screen");
    await expect(found(page)).toContainText("Your entries are already in the app.");
    await found(page).getByRole("button", { name: "Continue in the browser" }).click();
    await expect(found(page)).toBeHidden();
    await expect(page.getByRole("heading", { name: "Day 1 of 3" })).toBeVisible();
    await page.reload();
    await expect(page.getByRole("heading", { name: "Day 1 of 3" })).toBeVisible();
    await expect(page.getByRole("dialog")).toBeHidden();
    await expect(page.getByRole("button", { name: "Show me how" })).toBeHidden();
    await page.getByRole("link", { name: "Settings" }).click();
    await expect(page.getByRole("heading", { name: DICTS.en.install.found })).toBeVisible();
    await expect(page.getByRole("button", { name: "Show me how" })).toBeHidden();
  });
});

test("the install dialog's description and pictures exist in every language", async ({ request }) => {
  for (const lang of LANGS) {
    const manifest = await (await request.get(`/manifest/${lang}.json`)).json();
    expect(manifest.description).toBe(DICTS[lang].description);
    expect(manifest.screenshots).toHaveLength(3);
    // Browsers read three at most. The language's own manifest has to be among them.
    expect(manifest.related_applications).toHaveLength(3);
    expect(manifest.related_applications[0].url).toBe(`https://diary.uronext.app/manifest/${lang}.json`);
    for (const { src, sizes } of manifest.screenshots) {
      const png = await (await request.get(src)).body();
      expect(`${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`).toBe(sizes);
    }
  }
});
