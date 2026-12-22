import type { Page } from "@playwright/test";
import { DEFAULT_SETTINGS, type Entry, type Settings } from "../src/lib/types";

/** Opens the app with a diary already on the device, at a fixed time. */
export async function openWith(page: Page, { entries, settings, now }: { entries: Entry[]; settings: Partial<Settings>; now: string }, path = "/") {
  await page.clock.install({ time: new Date(now) });
  await page.goto("/language");
  await page.getByRole("heading", { level: 1 }).waitFor();
  await page.evaluate(
    async ({ entries, settings }) => {
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const request = indexedDB.open("uronext-bladder-diary");
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
      const tx = db.transaction(["entries", "meta"], "readwrite");
      for (const entry of entries) tx.objectStore("entries").put(entry);
      tx.objectStore("meta").put(settings, "settings");
      await new Promise((resolve) => (tx.oncomplete = resolve));
      db.close();
    },
    { entries, settings: { ...DEFAULT_SETTINGS, lang: "en" as const, welcomed: true, installOffered: true, ...settings } },
  );
  await page.goto(path);
  await page.locator("main:not([aria-busy])").waitFor();
}
