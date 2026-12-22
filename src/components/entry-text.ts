import type { Dict, Translator } from "@/i18n";
import type { Entry } from "@/lib/types";

/** "Tea" for a drink with a known kind, otherwise the type of entry. */
export function entryName(entry: Entry, t: Dict): string {
  return entry.type === "drink" && entry.kind ? t.log.kinds[entry.kind] : t.diary.entries[entry.type];
}

export function entryValue(entry: Entry, { t, ml }: Translator): string {
  if (entry.type === "void" || entry.type === "drink") return entry.ml === null ? t.diary.missingAmount : ml(entry.ml);
  if (entry.type === "leak") return entry.size ? t.log.sizes[entry.size] : "";
  return "";
}

const PAGES = { void: "/log/urination", drink: "/log/drink", leak: "/log/leak", bed: "/log/sleep", wake: "/log/sleep" } as const;

export const editLink = (entry: Entry, from: "/" | "/diary" | "/share") => `${PAGES[entry.type]}?id=${entry.id}&from=${from}`;

/** Opens an empty form for a date of the diary. */
export function addLink(type: Entry["type"], date: string, from: "/" | "/diary" | "/share") {
  const kind = type === "bed" || type === "wake" ? `type=${type}&` : "";
  return `${PAGES[type]}?${kind}day=${date}&from=${from}`;
}
