import { addDays, dateOf, HOUR, toMoment, wallHours } from "./time";
import type { DiaryConfig, DrinkEntry, Entry, LeakEntry, SleepEntry, VoidEntry } from "./types";

/** A sum that knows whether some amounts are missing ("at least 1,200 ml"). */
export interface Volume {
  ml: number;
  missing: number;
}

export interface DiaryDay {
  /** 1-based. */
  number: number;
  date: string;
  /** "waiting": in the future. "open": still being filled in. "closed": the next day has begun. */
  status: "waiting" | "open" | "closed";
  /** Everything from waking up to waking up again, in time order. */
  entries: Entry[];
  wake: SleepEntry | null;
  bed: SleepEntry | null;
  nextWake: SleepEntry | null;
  /** First urination after waking up the next morning. It counts towards this day's night. */
  nextFirstVoid: VoidEntry | null;
  fluids: Volume;
  /** Urine in 24 hours. While the day is open this is the total so far. null: can't be known. */
  urine: Volume | null;
  /** Waking time, next waking time and next first urination are all logged. */
  urineComplete: boolean;
  nightUrine: Volume | null;
  /** 0 to 1. */
  nightShare: number | null;
  voids: number;
  dayVoids: number | null;
  nightVoids: number | null;
  largestMl: number | null;
  leaks: number;
}

/** Without a logged waking time, a new day begins at this clock time. */
const FALLBACK_START = "05:00";
/** "Going to bed" with no waking time after this long means the patient forgot to log it. */
const LONGEST_NIGHT = 18 * HOUR;
/** Getting back into bed this soon after waking continues the same night. */
const SAME_NIGHT = 3 * HOUR;
/** How long after waking a urination still counts as the first of the morning. */
const FIRST_VOID_WINDOW = 12 * HOUR;

const TIE_ORDER: Record<Entry["type"], number> = { wake: 0, void: 1, drink: 1, leak: 1, bed: 2 };

export const sortEntries = (entries: Entry[]) =>
  [...entries].sort((a, b) => a.at - b.at || TIE_ORDER[a.type] - TIE_ORDER[b.type] || a.createdAt - b.createdAt);

const isSleep = (e: Entry): e is SleepEntry => e.type === "bed" || e.type === "wake";

/** The bedtime the patient is currently asleep after, or null if they are up. */
export function sleepingSince(entries: Entry[], now: number): SleepEntry | null {
  const last = sortEntries(entries).filter((e) => e.at <= now).findLast(isSleep);
  return last?.type === "bed" && now - last.at < LONGEST_NIGHT ? last : null;
}

/**
 * The waking time that opens a date. The last one before noon wins, so getting up by mistake
 * at 03:00 or waking from an afternoon nap doesn't start a new day.
 */
function wakeOn(entries: Entry[], date: string): SleepEntry | null {
  const wakes = entries.filter((e): e is SleepEntry => e.type === "wake" && dateOf(e.at, e.offset) === date);
  return wakes.findLast((e) => wallHours(e.at, e.offset, date) < 12) ?? wakes[0] ?? null;
}

/** The bedtime of the day's main night: naps are skipped, brief interruptions are bridged. */
function bedIn(entries: Entry[], date: string): SleepEntry | null {
  const sleep = entries.filter(isSleep);
  let i = sleep.findLastIndex((e) => e.type === "bed");
  if (i < 0) return null;
  // Up again on the same date: that was a nap, and the real bedtime isn't logged.
  if (sleep.slice(i + 1).some((e) => dateOf(e.at, e.offset) === date)) return null;
  while (i > 0) {
    const before = sleep[i - 1];
    if (before.type === "bed") i -= 1;
    else if (i > 1 && sleep[i - 2].type === "bed" && sleep[i].at - before.at < SAME_NIGHT) i -= 2;
    else break;
  }
  return sleep[i];
}

interface Boundary {
  at: number;
  wake: SleepEntry | null;
}

function boundary(entries: Entry[], date: string, now: number): Boundary | null {
  const wake = wakeOn(entries, date);
  if (wake) return { at: wake.at, wake };
  const fallback = toMoment(date, FALLBACK_START).at;
  if (now < fallback) return null;
  // Still in bed at 05:00: the day hasn't started yet, unless waking up was clearly forgotten.
  const lastSleep = entries.filter((e) => isSleep(e) && e.at <= fallback).at(-1);
  if (lastSleep?.type === "bed" && now - lastSleep.at < LONGEST_NIGHT) return null;
  return { at: fallback, wake: null };
}

function volume(entries: { ml: number | null }[]): Volume {
  return {
    ml: entries.reduce((sum, e) => sum + (e.ml ?? 0), 0),
    missing: entries.filter((e) => e.ml === null).length,
  };
}

const isVoid = (e: Entry): e is VoidEntry => e.type === "void";

export function buildDays(all: Entry[], config: DiaryConfig, now: number): DiaryDay[] {
  const entries = sortEntries(all);
  const starts = Array.from({ length: config.days + 1 }, (_, i) =>
    config.started ? boundary(entries, addDays(config.startDate, i), now) : null,
  );

  return Array.from({ length: config.days }, (_, i): DiaryDay => {
    const start = starts[i];
    const end = starts.slice(i + 1).find((b) => b !== null) ?? null;
    // Day 1 keeps what was logged that morning before the waking time, so no entry is ever hidden.
    const from = !start ? Infinity : i > 0 ? start.at : Math.min(start.at, toMoment(config.startDate, "00:00").at);
    const to = end?.at ?? Infinity;
    const own = entries.filter((e) => e.at >= from && e.at < to);

    const wake = start?.wake ?? null;
    const nextWake = starts[i + 1]?.wake ?? null;
    const bed = bedIn(own, addDays(config.startDate, i));
    const voids = own.filter(isVoid);
    const nextFirstVoid = nextWake
      ? (entries.find((e): e is VoidEntry => isVoid(e) && e.at >= nextWake.at && e.at < nextWake.at + FIRST_VOID_WINDOW) ?? null)
      : null;

    const closed = end !== null;
    // The first urination after waking belongs to the night before, so it is left out.
    const sinceWaking = voids.filter((e) => e.at >= (start?.at ?? Infinity));
    const counted = nextFirstVoid ? [...sinceWaking.slice(1), nextFirstVoid] : sinceWaking.slice(1);
    const urineComplete = wake !== null && nextFirstVoid !== null;
    const urineKnowable = urineComplete || (!closed && wake !== null);
    const urine = urineKnowable ? volume(counted) : null;

    const atNight = bed ? sinceWaking.filter((e) => e.at > bed.at) : [];
    const nightKnown = bed !== null && nextWake !== null;
    const nightUrine = nightKnown && nextFirstVoid ? volume([...atNight, nextFirstVoid]) : null;
    const nightShare =
      urineComplete && urine && nightUrine && urine.missing === 0 && urine.ml > 0 ? nightUrine.ml / urine.ml : null;

    const measured = urine ? counted.flatMap((e) => (e.ml === null ? [] : [e.ml])) : [];

    return {
      number: i + 1,
      date: addDays(config.startDate, i),
      status: !start ? "waiting" : closed ? "closed" : "open",
      entries: own,
      wake,
      bed,
      nextWake,
      nextFirstVoid,
      fluids: volume(own.filter((e): e is DrinkEntry => e.type === "drink")),
      urine,
      urineComplete,
      nightUrine,
      nightShare,
      voids: voids.length,
      dayVoids: nightKnown ? sinceWaking.length - atNight.length : null,
      nightVoids: nightKnown ? atNight.length : null,
      largestMl: measured.length ? Math.max(...measured) : null,
      leaks: own.filter((e): e is LeakEntry => e.type === "leak").length,
    };
  });
}

/** The last day is complete once waking up and the first urination of the next morning are logged. */
export const isDiaryComplete = (days: DiaryDay[]) => {
  const last = days.at(-1);
  return !!last?.nextWake && !!last.nextFirstVoid;
};

export type Gap =
  | { kind: "wake" | "bed"; day: DiaryDay; date: string }
  | { kind: "firstVoid"; day: DiaryDay; date: string }
  | { kind: "amount"; day: DiaryDay; entry: VoidEntry | DrinkEntry };

/** What the patient can still fill in before making the report. */
export function findGaps(days: DiaryDay[]): Gap[] {
  const gaps: Gap[] = [];
  for (const day of days) {
    if (day.status === "waiting") continue;
    if (!day.wake) gaps.push({ kind: "wake", day, date: day.date });
    for (const entry of day.entries) {
      if ((entry.type === "void" && entry.ml === null && !entry.unmeasured) || (entry.type === "drink" && entry.ml === null)) {
        gaps.push({ kind: "amount", day, entry });
      }
    }
    if (day.status !== "closed") continue;
    if (!day.bed) gaps.push({ kind: "bed", day, date: day.date });
    const next = addDays(day.date, 1);
    // Another day's missing waking time is reported by that day.
    if (!day.nextWake && day === days.at(-1)) gaps.push({ kind: "wake", day, date: next });
    if (day.nextWake && !day.nextFirstVoid) gaps.push({ kind: "firstVoid", day, date: next });
  }
  const last = days.at(-1);
  const first = last?.nextFirstVoid;
  if (last && first && first.ml === null && !first.unmeasured) gaps.push({ kind: "amount", day: last, entry: first });
  return gaps;
}

export interface Averages {
  fluids: number | null;
  urine: number | null;
  nightUrine: number | null;
  nightShare: number | null;
  dayVoids: number | null;
  nightVoids: number | null;
  largestMl: number | null;
  leaks: number | null;
  /** Some days were left out of at least one average because a value is missing. */
  partial: boolean;
}

const mean = (values: number[]) => (values.length ? values.reduce((a, b) => a + b, 0) / values.length : null);
const exact = (v: Volume | null) => (v && v.missing === 0 ? v.ml : null);

export function averages(days: DiaryDay[]): Averages {
  const used = days.filter((d) => d.status === "closed");
  let partial = used.length < days.length;
  const over = (pick: (d: DiaryDay) => number | null) => {
    const values = used.map(pick).filter((v) => v !== null);
    if (values.length < used.length) partial = true;
    return mean(values);
  };
  const shared = used.filter((d) => d.nightShare !== null);
  const night = shared.reduce((s, d) => s + d.nightUrine!.ml, 0);
  const total = shared.reduce((s, d) => s + d.urine!.ml, 0);
  const result = {
    fluids: over((d) => exact(d.fluids)),
    urine: over((d) => (d.urineComplete ? exact(d.urine) : null)),
    nightUrine: over((d) => exact(d.nightUrine)),
    nightShare: total > 0 ? night / total : null,
    dayVoids: over((d) => d.dayVoids),
    nightVoids: over((d) => d.nightVoids),
    largestMl: over((d) => (d.urineComplete ? d.largestMl : null)),
    leaks: over((d) => d.leaks),
  };
  return { ...result, partial };
}
