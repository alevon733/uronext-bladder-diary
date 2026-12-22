import { readFileSync } from "node:fs";
import { jsPDF } from "jspdf";
import { expect, it } from "vitest";
import { translator } from "@/i18n";
import { buildDays } from "@/lib/days";
import { drawReport, type FontFiles } from "@/lib/report";
import { LANGS } from "@/lib/types";
import { entry, moment, sampleConfig, sampleDiary } from "./helpers";

const font = (name: string) => readFileSync(new URL(`../public/fonts/${name}.ttf`, import.meta.url)).toString("base64");
const fonts: FontFiles = { "Inter-Regular": font("Inter-Regular"), "Inter-Bold": font("Inter-Bold"), "Literata-Bold": font("Literata-Bold") };

/** Draws the report and returns every text on it, with the characters its font doesn't have. */
function read(lang: (typeof LANGS)[number], entries = sampleDiary(), days = 3) {
  const texts: string[] = [];
  const missing = new Set<string>();
  class Recorder extends jsPDF {
    constructor(options: ConstructorParameters<typeof jsPDF>[0]) {
      super(options);
      // jsPDF puts its methods on the object, so they are replaced here.
      const text = this.text.bind(this);
      this.text = ((value: string | string[], ...rest: [number, number]) => {
        const glyphs = (this.getFont() as unknown as { metadata: { characterToGlyph(code: number): number } }).metadata;
        for (const line of [value].flat()) {
          texts.push(line);
          for (const c of line) if (!glyphs.characterToGlyph(c.codePointAt(0)!)) missing.add(c);
        }
        return text(value, ...rest);
      }) as typeof this.text;
    }
  }
  drawReport(Recorder as unknown as typeof jsPDF, fonts, {
    days: buildDays(entries, { ...sampleConfig, days }, moment("2027-01-26 12:00")),
    tr: translator(lang),
    name: "Zoë Müller-Šimek",
    birthDate: "1958-03-02",
    doctor: "Dr. Núria Çelik",
  });
  return { texts, missing: [...missing] };
}

it.each(LANGS)("%s: the PDF font has every character, also with missing amounts", (lang) => {
  const entries = [
    ...sampleDiary().map((e) => (e.type === "void" && e.at === moment("2027-01-12 04:40") ? { ...e, ml: null } : e)),
    ...(["none", "mild", "strong", "lost"] as const).map((urge, i) => entry("void", `2027-01-13 1${i}:05`, { ml: null, unmeasured: i > 1, urge })),
  ];
  const { texts, missing } = read(lang, entries);
  expect(missing).toEqual([]);
  expect(texts.some((t) => t.startsWith("≥"))).toBe(true);
});

it("handles the longest diary and an almost empty one", () => {
  expect(read("de", sampleDiary(), 14).texts).toContain("Tag 14, Sonntag, 24. Jänner");
  expect(read("en", [entry("wake", "2027-01-11 07:00")], 1).texts).toContain("Bladder diary");
});
