// Pictures for Chrome's install dialog, see "Pictures in the install dialog" in the README.
import { test } from "@playwright/test";
import sharp from "sharp";
import { LANGS } from "../src/lib/types";
import { sampleConfig, sampleDiary } from "../tests/helpers";
import { openWith } from "../e2e/helpers";

process.env.TZ = "Europe/Vienna";
test.use({ viewport: { width: 412, height: 892 }, deviceScaleFactor: 2, serviceWorkers: "block" });

const now = "2027-01-12T17:30:00+01:00";
const entries = sampleDiary().filter((e) => e.at < Date.parse(now));

for (const lang of LANGS) {
  test(lang, async ({ page }) => {
    for (const [name, path] of [["today", "/"], ["urination", "/log/urination"], ["diary", "/diary"]]) {
      await openWith(page, { entries, settings: { lang, diary: sampleConfig, installDismissed: true }, now }, path);
      await page.evaluate(() => document.fonts.ready);
      await sharp(await page.screenshot()).png({ palette: true }).toFile(`public/screenshots/${lang}-${name}.png`);
    }
  });
}
