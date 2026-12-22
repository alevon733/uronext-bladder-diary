import { describe, expect, it } from "vitest";
import { buildDays } from "@/lib/days";
import { averageTime, makePlan, planBasis } from "@/lib/plan";
import { moment, sampleConfig, sampleDiary } from "./helpers";

const base = { wake: "07:00", bed: "23:00", totalMl: 1400, hoursBeforeBed: 3, latePercent: 20 };

describe("drinking plan", () => {
  it("matches the worked example in the specification", () => {
    const plan = makePlan(base);
    expect(plan).toMatchObject({ dayMl: 1120, lateMl: 280, eachMl: 190, lateFrom: "20:00" });
    expect(plan.times).toEqual(["07:30", "10:00", "12:15", "14:45", "17:00", "19:30"]);
  });

  it("works with a bedtime after midnight", () => {
    const plan = makePlan({ ...base, wake: "09:00", bed: "01:00" });
    expect(plan.lateFrom).toBe("22:00");
    expect(plan.times.at(0)).toBe("09:30");
    expect(plan.times.at(-1)).toBe("21:30");
    const past = makePlan({ ...base, wake: "12:00", bed: "04:00" });
    expect(past.lateFrom).toBe("01:00");
    expect(past.times.at(-1)).toBe("00:30");
  });

  it("stays usable at the edges", () => {
    for (const totalMl of [500, 3500])
      for (const hoursBeforeBed of [1, 6])
        for (const latePercent of [0, 50])
          for (const bed of ["12:00", "23:00", "06:00"]) {
            const plan = makePlan({ wake: "07:00", bed, totalMl, hoursBeforeBed, latePercent });
            expect(plan.dayMl + plan.lateMl).toBe(totalMl);
            expect(new Set(plan.times).size).toBe(plan.times.length);
            expect(plan.times.length).toBeGreaterThan(0);
            expect(plan.positions.every((p) => p >= 0 && p <= plan.latePosition)).toBe(true);
          }
  });

  it("averages clock times across midnight", () => {
    expect(averageTime(["23:00", "01:00"])).toBe("00:00");
    expect(averageTime(["22:50", "23:00", "23:15"])).toBe("23:00");
  });
});

describe("plan basis", () => {
  const after = moment("2027-01-14 12:00");

  it("starts from the diary average", () => {
    // (1480 + 1500 + 1250) / 3 = 1410
    expect(planBasis(buildDays(sampleDiary(), sampleConfig, after))).toEqual({
      wake: "07:05",
      bed: "23:00",
      averageMl: 1400,
      startMl: 1400,
      outsideLimits: false,
    });
  });

  it("needs three nights", () => {
    const days = buildDays(sampleDiary().filter((e) => e.at < moment("2027-01-14 00:00")), sampleConfig, moment("2027-01-14 01:00"));
    expect(planBasis(days)).toBeNull();
  });

  it("is held to 500 to 3,500 ml", () => {
    const scaled = (f: number) => sampleDiary().map((e) => (e.type === "drink" && e.ml ? { ...e, ml: e.ml * f } : e));
    expect(planBasis(buildDays(scaled(3), sampleConfig, after))).toMatchObject({ startMl: 3500, outsideLimits: true });
    expect(planBasis(buildDays(scaled(0.2), sampleConfig, after))).toMatchObject({ startMl: 500, outsideLimits: true });
  });
});
