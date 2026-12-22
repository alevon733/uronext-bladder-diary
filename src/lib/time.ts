export const MINUTE = 60_000;
export const HOUR = 60 * MINUTE;

export const floorMinute = (ms: number) => Math.floor(ms / MINUTE) * MINUTE;

/** Offset of this device's clock at a moment, in minutes to add to UTC. */
export const deviceOffset = (at: number) => -new Date(at).getTimezoneOffset();

const pad = (n: number) => String(n).padStart(2, "0");

/** A Date whose UTC fields hold the clock time at the given offset. */
const wall = (at: number, offset: number) => new Date(at + offset * MINUTE);

export const dateOf = (at: number, offset = deviceOffset(at)) => wall(at, offset).toISOString().slice(0, 10);

export const timeOf = (at: number, offset = deviceOffset(at)) => wall(at, offset).toISOString().slice(11, 16);

export function addDays(date: string, days: number): string {
  return new Date(Date.parse(`${date}T00:00Z`) + days * 24 * HOUR).toISOString().slice(0, 10);
}

export const daysBetween = (from: string, to: string) =>
  Math.round((Date.parse(`${to}T00:00Z`) - Date.parse(`${from}T00:00Z`)) / (24 * HOUR));

/** Clock hours since midnight of `date`, e.g. 26.5 for 02:30 the next morning. */
export const wallHours = (at: number, offset: number, date: string) =>
  (at + offset * MINUTE - Date.parse(`${date}T00:00Z`)) / HOUR;

/** The moment a local date and time happens on this device, with clock changes applied. */
export function toMoment(date: string, time: string): { at: number; offset: number } {
  const [y, m, d] = date.split("-").map(Number);
  const [h, min] = time.split(":").map(Number);
  const at = new Date(y, m - 1, d, h, min).getTime();
  return { at, offset: deviceOffset(at) };
}

/**
 * Same, for an entry being edited. An entry made in another time zone keeps its zone,
 * so changing the amount after a flight doesn't move the entry.
 */
export function toMomentLike(date: string, time: string, original: { at: number; offset: number }) {
  if (date === dateOf(original.at, original.offset) && time === timeOf(original.at, original.offset)) {
    return { at: original.at, offset: original.offset };
  }
  if (deviceOffset(original.at) === original.offset) return toMoment(date, time);
  return { at: Date.parse(`${date}T${time}Z`) - original.offset * MINUTE, offset: original.offset };
}

export const minutesOf = (time: string) => {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
};

export const fromMinutes = (minutes: number) => {
  const m = ((Math.round(minutes) % 1440) + 1440) % 1440;
  return `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
};
