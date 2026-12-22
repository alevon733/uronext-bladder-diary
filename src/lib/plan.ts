import type { DiaryDay } from "./days";
import { fromMinutes, minutesOf, timeOf } from "./time";

export const PLAN_LIMITS = {
  total: { min: 500, max: 3500, step: 50 },
  hours: { min: 1, max: 6, step: 1 },
  percent: { min: 0, max: 50, step: 5 },
};
export const PLAN_DEFAULTS = { hoursBeforeBed: 3, latePercent: 20 };
/** Nights with a bedtime and a waking time needed before the app suggests a plan. */
export const NIGHTS_NEEDED = 3;

/** Average clock time. Averages on the 24-hour circle, so 23:00 and 01:00 give 00:00. */
export function averageTime(times: string[]): string {
  const angles = times.map((t) => (minutesOf(t) / 1440) * 2 * Math.PI);
  const angle = Math.atan2(
    angles.reduce((s, a) => s + Math.sin(a), 0),
    angles.reduce((s, a) => s + Math.cos(a), 0),
  );
  return fromMinutes(Math.round(((angle / (2 * Math.PI)) * 1440) / 5) * 5);
}

export interface PlanBasis {
  wake: string;
  bed: string;
  /** Diary average, to the nearest 50 ml, before it is held to the limits. */
  averageMl: number;
  startMl: number;
  outsideLimits: boolean;
}

/** null until bedtime and waking time are logged for three nights with usable drink amounts. */
export function planBasis(days: DiaryDay[]): PlanBasis | null {
  const nights = days.filter((d) => d.bed && d.nextWake);
  if (nights.length < NIGHTS_NEEDED) return null;
  const intakes = days.filter((d) => d.status === "closed" && d.fluids.missing === 0 && d.fluids.ml > 0);
  if (!intakes.length) return null;
  const { min, max, step } = PLAN_LIMITS.total;
  const averageMl = Math.round(intakes.reduce((s, d) => s + d.fluids.ml, 0) / intakes.length / step) * step;
  const startMl = Math.min(max, Math.max(min, averageMl));
  return {
    wake: averageTime(nights.map((d) => timeOf(d.nextWake!.at, d.nextWake!.offset))),
    bed: averageTime(nights.map((d) => timeOf(d.bed!.at, d.bed!.offset))),
    averageMl,
    startMl,
    outsideLimits: startMl !== averageMl,
  };
}

export interface DrinkingPlan {
  times: string[];
  /** Per reminder, to the nearest 10 ml. */
  eachMl: number;
  dayMl: number;
  /** The most to drink in the hours before bed. */
  lateMl: number;
  lateFrom: string;
  /** Position of the low-drinking hours and the reminders between waking (0) and bedtime (1). */
  latePosition: number;
  positions: number[];
}

const SPACING = 132; // about one reminder every 2 h 12 min
const EDGE = 30; // no reminder in the first or last half hour

export function makePlan(input: {
  wake: string;
  bed: string;
  totalMl: number;
  hoursBeforeBed: number;
  latePercent: number;
}): DrinkingPlan {
  const wake = minutesOf(input.wake);
  // A bedtime after midnight counts as later than waking up.
  const awake = (minutesOf(input.bed) - wake + 1440) % 1440 || 1440;
  // On a very short day, keep at least an hour for drinking.
  const cut = Math.max(Math.min(60, awake), awake - input.hoursBeforeBed * 60);
  const lateMl = Math.round((input.totalMl * input.latePercent) / 1000) * 10;
  const dayMl = input.totalMl - lateMl;

  const first = EDGE;
  const last = Math.max(first, cut - EDGE);
  const count = last - first < 60 ? 1 : Math.max(2, Math.round(cut / SPACING));
  const offsets = Array.from({ length: count }, (_, i) => {
    const exact = wake + (count === 1 ? first : first + ((last - first) * i) / (count - 1));
    return Math.round(exact / 15) * 15 - wake;
  });

  return {
    times: offsets.map((m) => fromMinutes(wake + m)),
    eachMl: Math.round(dayMl / count / 10) * 10,
    dayMl,
    lateMl,
    lateFrom: fromMinutes(wake + cut),
    latePosition: cut / awake,
    positions: offsets.map((m) => m / awake),
  };
}
