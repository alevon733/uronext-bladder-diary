import { describe, expect, it } from "vitest";
import { deviceLang, DICTS, localeFor, translator } from "@/i18n";
import { LANGS } from "@/lib/types";

/** Every text with its path. Plural forms are grouped so languages can have different ones. */
function texts(value: unknown, path = ""): [string, string][] {
  if (typeof value === "string") return [[path, value]];
  return Object.entries(value as object).flatMap(([k, v]) => texts(v, `${path}.${k}`));
}
const placeholders = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

describe.each(LANGS)("%s", (lang) => {
  const own = new Map(texts(DICTS[lang]));

  it("keeps every placeholder", () => {
    for (const [path, text] of texts(DICTS.en)) {
      if (/\.(one|few|many)$/.test(path)) continue;
      expect(placeholders(own.get(path) ?? ""), path).toEqual(placeholders(text));
    }
  });

  it("has no empty text", () => {
    for (const [path, text] of own) expect(text.trim(), path).not.toBe("");
  });
});

it("uses Russian plural forms", () => {
  const { plural, t } = translator("ru");
  expect([1, 3, 5, 21].map((n) => plural(t.today.urinations, n))).toEqual([
    "1 мочеиспускание",
    "3 мочеиспускания",
    "5 мочеиспусканий",
    "21 мочеиспускание",
  ]);
});

it("preselects the device language, and English when it isn't supported", () => {
  expect(deviceLang(["de-AT", "en"])).toBe("de");
  expect(deviceLang(["ca"])).toBe("ca");
  expect(deviceLang(["it-IT", "de-AT"])).toBe("en");
});

it("follows the region", () => {
  expect(localeFor("de", ["de-DE"])).toBe("de-DE");
  expect(translator("de", localeFor("de", ["en-US"])).dayMonth("2027-01-12")).toBe("12. Jänner");
  expect(translator("en", "en-GB").longDate("2027-01-12")).toMatch(/^Tuesday,? 12 January$/);
});
