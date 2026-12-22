import { API_URL } from "./config";
import { addDays, dateOf, HOUR, toMoment } from "./time";
import type { Lang, Settings, TestReminder } from "./types";

export const REMINDER_TIMES = { checkin: ["12:00", "18:00"], bedtime: ["22:30"], morning: ["08:00"] } as const;
type DiaryReminder = keyof typeof REMINDER_TIMES;

export interface Reminder {
  time: string;
  from?: string;
  until?: string;
}

/**
 * The times to send to the server, which is never told what a reminder is for.
 * Diary reminders stop with the diary. The drinking plan runs until it is turned off.
 */
export function reminderList(settings: Settings, today: string): Reminder[] {
  const { diary, plan, reminders, testReminder: test } = settings;
  const list: Reminder[] = plan?.on ? plan.times.map((time) => ({ time })) : [];
  const single: Reminder[] = test && test.date >= today ? [{ time: test.time, from: test.date, until: test.date }] : [];
  if (!diary) return [...list, ...single];
  const lastDay = addDays(diary.startDate, diary.days - 1);
  const add = (kind: DiaryReminder, from: string, until: string) => {
    if (!reminders[kind] || until < today) return;
    for (const time of REMINDER_TIMES[kind]) if (!list.some((r) => r.time === time)) list.push({ time, from, until });
  };
  add("checkin", diary.startDate, lastDay);
  add("bedtime", diary.startDate, lastDay);
  add("morning", diary.startDate, addDays(lastDay, 1));
  // At the time of another reminder, the server sends only one of the two.
  return [...list, ...single];
}

/** Less than this ahead, a reminder might reach the server too late. */
const TEST_LEAD_MS = 10_000;

/**
 * The next time the clock shows `time`: today, or tomorrow when that has passed. null when it passed only just now:
 * the patient took a little too long, and surely didn't mean tomorrow.
 */
export function nextTest(time: string, now: number): TestReminder | null {
  const today = dateOf(now);
  const { at } = toMoment(today, time);
  if (at > now + TEST_LEAD_MS) return { time, date: today };
  return at > now - HOUR ? null : { time, date: addDays(today, 1) };
}

/** Which page a tap on each reminder opens. Only this device knows. */
function reminderPages(settings: Settings): Record<string, string> {
  return Object.fromEntries((settings.plan?.on ? settings.plan.times : []).map((time) => [time, "/log/drink"]));
}

export const isIos = () =>
  /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

export const isInstalled = () =>
  matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;

export type PushSupport = "ok" | "unavailable" | "needsInstall" | "unsupported";

export function pushSupport(): PushSupport {
  if (!API_URL) return "unavailable";
  if (isIos() && !isInstalled()) return "needsInstall";
  return "serviceWorker" in navigator && "PushManager" in window && "Notification" in window ? "ok" : "unsupported";
}

/** Must be called from a tap, or iPhones ignore it. */
export const askPermission = async () => (await Notification.requestPermission()) === "granted";

/** Shared with the service worker, which renews the subscription when the browser replaces it. */
export const PUSH_CACHE = "uronext-push";
export const PUSH_STATE = "/push-state.json";

async function request(path: string, init?: RequestInit) {
  const response = await fetch(`${API_URL}${path}`, { ...init, signal: AbortSignal.timeout(15_000) });
  if (!response.ok) throw new Error(`Server answered ${response.status}`);
  return response;
}

async function subscription() {
  const { publicKey } = (await (await request("/v1/push/key")).json()) as { publicKey: string };
  const { pushManager } = await navigator.serviceWorker.ready;
  const options = { userVisibleOnly: true, applicationServerKey: publicKey };
  try {
    return { publicKey, value: (await pushManager.getSubscription()) ?? (await pushManager.subscribe(options)) };
  } catch {
    // The server's key has changed: start over with the new one.
    await (await pushManager.getSubscription())?.unsubscribe();
    return { publicKey, value: await pushManager.subscribe(options) };
  }
}

/** Makes the server match the settings. Safe to repeat. Throws when the server can't be reached. */
export async function syncReminders(settings: Settings, lang: Lang, today: string): Promise<void> {
  if (!API_URL || !settings.reminderId) return;
  const url = `/v1/reminders/${settings.reminderId}`;
  const reminders = reminderList(settings, today);
  const cache = await caches.open(PUSH_CACHE);
  if (!reminders.length) {
    await request(url, { method: "DELETE" });
    await cache.delete(PUSH_STATE);
    const registration = await navigator.serviceWorker?.getRegistration();
    await (await registration?.pushManager?.getSubscription())?.unsubscribe();
    return;
  }
  const { publicKey, value } = await subscription();
  const body = {
    subscription: value.toJSON(),
    language: lang,
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    reminders,
  };
  await request(url, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  await cache.put(
    PUSH_STATE,
    new Response(JSON.stringify({ url: `${API_URL}${url}`, publicKey, body, pages: reminderPages(settings) })),
  );
}
