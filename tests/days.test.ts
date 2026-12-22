import { describe, expect, it } from "vitest";
import { averages, buildDays, findGaps, isDiaryComplete, sleepingSince } from "@/lib/days";
import type { VoidEntry } from "@/lib/types";
import { entry, moment, sampleConfig, sampleDiary } from "./helpers";

const after = moment("2027-01-14 12:00");

describe("three-day diary, worked out by hand", () => {
  const days = buildDays(sampleDiary(), sampleConfig, after);

  it("matches the hand-calculated totals", () => {
    // Day 1: 160+200+210+170+190+140 + 200+170 + 300 (first urination of day 2)
    expect(days.map((d) => d.urine)).toEqual([
      { ml: 1740, missing: 0 },
      { ml: 1510, missing: 0 },
      { ml: 1390, missing: 0 },
    ]);
    expect(days.map((d) => d.nightUrine?.ml)).toEqual([670, 460, 480]);
    expect(days.map((d) => d.fluids.ml)).toEqual([1480, 1500, 1250]);
    expect(days.map((d) => d.dayVoids)).toEqual([7, 7, 6]);
    expect(days.map((d) => d.nightVoids)).toEqual([2, 1, 1]);
    expect(days.map((d) => d.largestMl)).toEqual([300, 280, 290]);
    expect(days.map((d) => d.leaks)).toEqual([0, 1, 1]);
    expect(days[0].nightShare).toBeCloseTo(670 / 1740);
  });

  it("averages them", () => {
    const avg = averages(days);
    expect(avg.urine).toBeCloseTo(4640 / 3);
    expect(avg.nightShare).toBeCloseTo(1610 / 4640);
    expect(avg.dayVoids).toBeCloseTo(20 / 3);
    expect(avg.partial).toBe(false);
  });

  it("is complete and has no gaps", () => {
    expect(isDiaryComplete(days)).toBe(true);
    expect(findGaps(days)).toEqual([]);
  });

  it("is not complete before the first urination of the last morning", () => {
    const open = buildDays(sampleDiary().slice(0, -1), sampleConfig, after);
    expect(isDiaryComplete(open)).toBe(false);
    expect(open[2].urine).toBeNull();
    expect(findGaps(open)).toMatchObject([{ kind: "firstVoid", date: "2027-01-14" }]);
  });
});

describe("missing values", () => {
  it("shows a missing amount as at least, and leaves out the share", () => {
    const entries = sampleDiary().map((e) => (e.type === "void" && e.at === moment("2027-01-12 04:40") ? { ...e, ml: null } : e));
    const [day1, day2] = buildDays(entries, sampleConfig, after);
    expect(day1.urine).toEqual({ ml: 1570, missing: 1 });
    expect(day1.nightUrine).toEqual({ ml: 500, missing: 1 });
    expect(day1.nightShare).toBeNull();
    expect(day1.nightVoids).toBe(2);
    expect(day2.nightShare).not.toBeNull();
    expect(averages(buildDays(entries, sampleConfig, after))).toMatchObject({ urine: 1450, partial: true });
  });

  it("asks for an amount only until the patient says it wasn't measured", () => {
    const blank = entry("void", "2027-01-11 10:00") as VoidEntry;
    const gapsWith = (e: VoidEntry) => findGaps(buildDays([...sampleDiary(), e], sampleConfig, after));
    expect(gapsWith(blank)).toMatchObject([{ kind: "amount", entry: blank }]);
    expect(gapsWith({ ...blank, unmeasured: true })).toEqual([]);
  });

  it("leaves night values blank without a bedtime", () => {
    const entries = sampleDiary().filter((e) => !(e.type === "bed" && e.at === moment("2027-01-12 23:00")));
    const day = buildDays(entries, sampleConfig, after)[1];
    expect(day).toMatchObject({ nightUrine: null, nightShare: null, nightVoids: null, dayVoids: null, urine: { ml: 1510 } });
    expect(findGaps(buildDays(entries, sampleConfig, after))).toMatchObject([{ kind: "bed", date: "2027-01-12" }]);
  });

  it("starts the day at 05:00 when a waking time is missing, and reports it once", () => {
    const entries = sampleDiary().filter((e) => !(e.type === "wake" && e.at === moment("2027-01-12 07:00")));
    const days = buildDays(entries, sampleConfig, after);
    expect(days[0].entries.at(-1)?.at).toBe(moment("2027-01-12 04:40"));
    expect(days[0].urine).toBeNull();
    expect(days[1].urine).toBeNull();
    expect(days[1].fluids.ml).toBe(1500);
    expect(findGaps(days)).toMatchObject([{ kind: "wake", date: "2027-01-12" }]);
  });
});

describe("nights", () => {
  const config = { startDate: "2027-01-11", days: 1, started: true };

  it("keeps a day open while the patient sleeps past 05:00", () => {
    const entries = [entry("wake", "2027-01-11 07:00"), entry("bed", "2027-01-11 23:00")];
    const now = moment("2027-01-12 06:30");
    expect(buildDays(entries, config, now)[0].status).toBe("open");
    expect(sleepingSince(entries, now)?.type).toBe("bed");
    // By the next evening the waking time was clearly forgotten.
    expect(buildDays(entries, config, moment("2027-01-12 18:00"))[0].status).toBe("closed");
    expect(sleepingSince(entries, moment("2027-01-12 18:00"))).toBeNull();
  });

  it("handles a bedtime after midnight", () => {
    const entries = [
      entry("wake", "2027-01-11 07:00"),
      entry("void", "2027-01-11 07:05", { ml: 300 }),
      entry("void", "2027-01-12 00:20", { ml: 100 }),
      entry("bed", "2027-01-12 00:30"),
      entry("void", "2027-01-12 03:00", { ml: 200 }),
      entry("wake", "2027-01-12 08:00"),
      entry("void", "2027-01-12 08:00", { ml: 250 }),
    ];
    const [day] = buildDays(entries, config, moment("2027-01-12 09:00"));
    expect(day).toMatchObject({ urine: { ml: 550 }, nightUrine: { ml: 450 }, dayVoids: 2, nightVoids: 1 });
  });

  it("ignores an afternoon nap", () => {
    const entries = [
      entry("wake", "2027-01-11 07:00"),
      entry("bed", "2027-01-11 14:00"),
      entry("wake", "2027-01-11 15:00"),
      entry("void", "2027-01-11 16:00", { ml: 200 }),
    ];
    const evening = buildDays(entries, config, moment("2027-01-11 20:00"))[0];
    expect(evening).toMatchObject({ status: "open", bed: null });
    const night = [...entries, entry("bed", "2027-01-11 23:00"), entry("wake", "2027-01-12 07:00")];
    expect(buildDays(night, config, moment("2027-01-12 08:00"))[0]).toMatchObject({ dayVoids: 1, nightVoids: 0 });
  });

  it("bridges getting up by mistake in the night", () => {
    const entries = [
      entry("wake", "2027-01-11 07:00"),
      entry("bed", "2027-01-11 23:00"),
      entry("void", "2027-01-12 02:00", { ml: 200 }),
      entry("wake", "2027-01-12 03:00"),
      entry("bed", "2027-01-12 03:10"),
      entry("void", "2027-01-12 05:00", { ml: 150 }),
      entry("wake", "2027-01-12 07:00"),
      entry("void", "2027-01-12 07:10", { ml: 300 }),
    ];
    const [day] = buildDays(entries, config, moment("2027-01-12 09:00"));
    expect(day).toMatchObject({ nightVoids: 2, nightUrine: { ml: 650 } });
  });

  it("counts a urination in the same minute as going to bed as daytime", () => {
    const entries = [
      entry("wake", "2027-01-11 07:00"),
      entry("void", "2027-01-11 23:00", { ml: 100 }),
      entry("bed", "2027-01-11 23:00"),
      entry("wake", "2027-01-12 07:00"),
    ];
    expect(buildDays(entries, config, moment("2027-01-12 08:00"))[0]).toMatchObject({ dayVoids: 1, nightVoids: 0 });
  });

  it("survives both clock changes", () => {
    for (const [before, next] of [["2027-03-27", "2027-03-28"], ["2027-10-30", "2027-10-31"]]) {
      const entries = [
        entry("wake", `${before} 07:00`),
        entry("void", `${before} 07:10`, { ml: 300 }),
        entry("void", `${before} 12:00`, { ml: 200 }),
        entry("bed", `${before} 23:00`),
        entry("void", `${next} 01:30`, { ml: 150 }),
        entry("void", `${next} 04:00`, { ml: 150 }),
        entry("wake", `${next} 07:00`),
        entry("void", `${next} 07:05`, { ml: 250 }),
      ];
      const [day] = buildDays(entries, { startDate: before, days: 1, started: true }, moment(`${next} 08:00`));
      expect(day).toMatchObject({ urine: { ml: 750 }, nightUrine: { ml: 550 }, nightVoids: 2 });
    }
  });
});

it("shows nothing before the first morning", () => {
  const days = buildDays([], { ...sampleConfig, started: false }, moment("2027-01-10 20:00"));
  expect(days.every((d) => d.status === "waiting")).toBe(true);
  expect(findGaps(days)).toEqual([]);
});

it("keeps entries from before the first waking time without counting them as the first urination", () => {
  const early = entry("void", "2027-01-11 06:40", { ml: 90 });
  const [day] = buildDays([...sampleDiary(), early], sampleConfig, after);
  expect(day.entries[0]).toBe(early);
  expect(day).toMatchObject({ urine: { ml: 1740 }, dayVoids: 7, voids: 10 });
});
