import { toMoment } from "@/lib/time";
import type { DiaryConfig, Entry } from "@/lib/types";

let id = 0;
type Fields = Partial<Record<"ml" | "unmeasured" | "urge" | "kind" | "size" | "cause" | "changed", unknown>>;

/** "2027-01-11 07:10" on this device's clock. */
export function entry(type: Entry["type"], when: string, fields: Fields = {}): Entry {
  const [date, time] = when.split(" ");
  id += 1;
  const amount = type === "void" || type === "drink" ? { ml: null } : {};
  return { id: `e${id}`, type, ...toMoment(date, time), createdAt: id, updatedAt: id, ...amount, ...fields } as Entry;
}
export const moment = (when: string) => toMoment(...(when.split(" ") as [string, string])).at;

const voids = (date: string, list: [string, number | null][]) => list.map(([t, ml]) => entry("void", `${date} ${t}`, { ml }));
const drinks = (date: string, list: [string, number][]) => list.map(([t, ml]) => entry("drink", `${date} ${t}`, { ml, kind: "water" }));

/** The three-day diary from the approved PDF mockup. */
export const sampleConfig: DiaryConfig = { startDate: "2027-01-11", days: 3, started: true };
export const sampleDiary = (): Entry[] => [
  entry("wake", "2027-01-11 06:50"),
  ...voids("2027-01-11", [["06:55", 320], ["09:10", 160], ["12:00", 200], ["14:40", 210], ["17:10", 170], ["19:50", 190], ["22:30", 140]]),
  ...drinks("2027-01-11", [["07:20", 200], ["10:00", 250], ["12:45", 330], ["15:30", 200], ["18:30", 300], ["21:00", 200]]),
  entry("bed", "2027-01-11 22:50"),
  ...voids("2027-01-12", [["01:50", 200], ["04:40", 170]]),
  entry("wake", "2027-01-12 07:00"),
  ...voids("2027-01-12", [["07:10", 300], ["08:40", 150], ["11:15", 180], ["13:50", 220], ["17:20", 200], ["20:45", 180], ["22:45", 120]]),
  ...drinks("2027-01-12", [["07:30", 200], ["09:30", 250], ["13:00", 300], ["16:00", 200], ["17:45", 300], ["19:30", 250]]),
  entry("leak", "2027-01-12 15:10", { size: "drops", cause: "cough" }),
  entry("bed", "2027-01-12 23:00"),
  ...voids("2027-01-13", [["02:40", 180]]),
  entry("wake", "2027-01-13 07:05"),
  ...voids("2027-01-13", [["07:10", 280], ["09:00", 140], ["11:40", 190], ["14:30", 200], ["18:00", 210], ["21:30", 170]]),
  ...drinks("2027-01-13", [["07:40", 200], ["10:15", 300], ["13:10", 250], ["16:30", 200], ["19:00", 300]]),
  entry("leak", "2027-01-13 11:35", { size: "damp", cause: "urge", changed: true }),
  entry("bed", "2027-01-13 23:15"),
  ...voids("2027-01-14", [["03:20", 190]]),
  entry("wake", "2027-01-14 07:10"),
  ...voids("2027-01-14", [["07:15", 290]]),
];
