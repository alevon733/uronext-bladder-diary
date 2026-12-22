import { LANGS, type Lang } from "@/lib/types";
import { ca } from "./ca";
import { de } from "./de";
import { en, type Dict, type Plural } from "./en";
import { es } from "./es";
import { fr } from "./fr";
import { ru } from "./ru";

export type { Dict, Plural };
export const DICTS: Record<Lang, Dict> = { en, de, es, fr, ca, ru };

export const LANG_NAMES: Record<Lang, string> = {
  en: "English",
  de: "Deutsch",
  es: "Español",
  fr: "Français",
  ca: "Català",
  ru: "Русский",
};

/** Most patients are in Austria and Spain, so these regions apply when the device gives none. */
const DEFAULT_LOCALE: Record<Lang, string> = { en: "en-GB", de: "de-AT", es: "es-ES", fr: "fr-FR", ca: "ca-ES", ru: "ru-RU" };

const deviceLocales = (): readonly string[] =>
  typeof navigator === "undefined" ? [] : navigator.languages?.length ? navigator.languages : [navigator.language];

const langOf = (locale: string) => locale.toLowerCase().split("-")[0];

/** The device's language if the app has it, otherwise English. */
export function deviceLang(locales = deviceLocales()): Lang {
  const lang = langOf(locales[0] ?? "en");
  return LANGS.find((l) => l === lang) ?? "en";
}

/** The device's region for this language ("de-AT" gives "Jänner"), or the default one. */
export function localeFor(lang: Lang, locales = deviceLocales()): string {
  return locales.find((l) => langOf(l) === lang && l.includes("-")) ?? DEFAULT_LOCALE[lang];
}

export type Vars = Record<string, string | number>;

export const fill = (text: string, vars: Vars = {}) =>
  text.replace(/\{(\w+)\}/g, (whole, key: string) => (key in vars ? String(vars[key]) : whole));

/** Everything a screen or the PDF needs to write text in one language. */
export function translator(lang: Lang, locale = localeFor(lang)) {
  const t = DICTS[lang];
  const rules = new Intl.PluralRules(locale);
  const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 });
  const dates = new Map<string, Intl.DateTimeFormat>();
  const dateFormat = (key: string, options: Intl.DateTimeFormatOptions) => {
    let f = dates.get(key);
    if (!f) dates.set(key, (f = new Intl.DateTimeFormat(locale, { ...options, timeZone: "UTC" })));
    return f;
  };
  const capital = (s: string) => s.charAt(0).toLocaleUpperCase(locale) + s.slice(1);
  const day = (date: string) => new Date(`${date}T00:00Z`);

  const n = (value: number) => number.format(value);
  const ml = (value: number) => fill(t.ml, { n: n(Math.round(value)) });
  return {
    lang,
    locale,
    t,
    n,
    ml,
    plural: (forms: Plural, count: number, vars: Vars = {}) =>
      fill(forms[rules.select(count) as keyof Plural] ?? forms.other, { n: n(count), ...vars }),
    volume: (v: { ml: number; missing: number }) => (v.missing ? fill(t.atLeast, { value: ml(v.ml) }) : ml(v.ml)),
    percent: (share: number) => new Intl.NumberFormat(locale, { style: "percent", maximumFractionDigits: 0 }).format(share),
    /** "Tuesday 12 January" */
    longDate: (date: string) => capital(dateFormat("long", { weekday: "long", day: "numeric", month: "long" }).format(day(date))),
    /** "12 January" */
    dayMonth: (date: string) => dateFormat("dm", { day: "numeric", month: "long" }).format(day(date)),
    /** "12 January 2027" */
    fullDate: (date: string) => dateFormat("full", { day: "numeric", month: "long", year: "numeric" }).format(day(date)),
    /** "Tue 12" */
    shortDate: (date: string) => capital(dateFormat("short", { weekday: "short", day: "numeric" }).format(day(date))),
  };
}
export type Translator = ReturnType<typeof translator>;
