export const LANGS = ["en", "de", "es", "fr", "ca", "ru"] as const;
export type Lang = (typeof LANGS)[number];

export const URGES = ["none", "mild", "strong", "lost"] as const;
export const DRINKS = ["water", "coffee", "tea", "juice", "alcohol", "other"] as const;
export const LEAK_SIZES = ["drops", "damp", "soaked"] as const;
export const LEAK_CAUSES = ["cough", "exercise", "urge", "asleep", "other", "unknown"] as const;

export type Urge = (typeof URGES)[number];
export type DrinkKind = (typeof DRINKS)[number];
export type LeakSize = (typeof LEAK_SIZES)[number];
export type LeakCause = (typeof LEAK_CAUSES)[number];

interface Base {
  id: string;
  /** Time of the event in ms since the epoch, always a whole minute. */
  at: number;
  /** Minutes to add to UTC to get the clock time where the entry was made. */
  offset: number;
  createdAt: number;
  updatedAt: number;
}

export interface VoidEntry extends Base {
  type: "void";
  /** null means the amount is missing. It is never stored as zero. */
  ml: number | null;
  /** The patient said they didn't measure it, so the app stops asking. */
  unmeasured?: boolean;
  urge?: Urge;
}
export interface DrinkEntry extends Base {
  type: "drink";
  ml: number | null;
  kind?: DrinkKind;
}
export interface LeakEntry extends Base {
  type: "leak";
  size?: LeakSize;
  cause?: LeakCause;
  changed?: boolean;
}
export interface SleepEntry extends Base {
  type: "bed" | "wake";
}
export type Entry = VoidEntry | DrinkEntry | LeakEntry | SleepEntry;
export type EntryType = Entry["type"];

/** What a form produces, before id and timestamps are added. */
export type EntryDraft = Entry extends infer E
  ? E extends Entry
    ? Omit<E, "id" | "createdAt" | "updatedAt">
    : never
  : never;

export interface DiaryConfig {
  /** Local date (YYYY-MM-DD) of day 1. */
  startDate: string;
  days: number;
  /** false until the patient's first morning, when they chose to start tomorrow. */
  started: boolean;
}

export interface ReminderSettings {
  checkin: boolean;
  bedtime: boolean;
  morning: boolean;
}

/** A single reminder, to see whether notifications arrive on this device. */
export interface TestReminder {
  /** Local date and time. */
  date: string;
  time: string;
}

export interface PlanSettings {
  on: boolean;
  totalMl: number;
  hoursBeforeBed: number;
  latePercent: number;
  /** Usual waking time and bedtime, kept because the plan outlives the diary. */
  wake: string;
  bed: string;
  /** Reminder times, "HH:MM", fixed when the plan was turned on. */
  times: string[];
}

export interface Settings {
  lang: Lang | null;
  welcomed: boolean;
  diary: DiaryConfig | null;
  reminders: ReminderSettings;
  plan: PlanSettings | null;
  testReminder: TestReminder | null;
  planDismissed: boolean;
  /** The install instructions open by themselves once. */
  installOffered: boolean;
  installDismissed: boolean;
  report: { name: string; birthDate: string; lang: Lang | null };
  /** Secret address of this device's reminders on the server. */
  reminderId: string | null;
}

export const DEFAULT_SETTINGS: Settings = {
  lang: null,
  welcomed: false,
  diary: null,
  reminders: { checkin: false, bedtime: false, morning: false },
  plan: null,
  testReminder: null,
  planDismissed: false,
  installOffered: false,
  installDismissed: false,
  report: { name: "", birthDate: "", lang: null },
  reminderId: null,
};

/** Public profile from the backend. Everything except the name can be missing. */
export interface Doctor {
  name: string;
  speciality: string | null;
  phone: string | null;
  email: string | null;
  website: string | null;
  practices: { name: string | null; address: string | null; phone: string | null }[];
  photoUrl: string | null;
}

export const MIN_DAYS = 1;
export const MAX_DAYS = 14;
export const MAX_VOID_ML = 2000;
export const MAX_DRINK_ML = 3000;
