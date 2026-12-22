import { afterEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_SETTINGS, type Settings } from "@/lib/types";
import { sampleConfig } from "./helpers";

vi.mock("@/lib/config", () => ({ API_URL: "https://api.test", PLAN_ENABLED: true }));
const { nextTest, reminderList, syncReminders } = await import("@/lib/reminders");

const plan = { on: true, totalMl: 1400, hoursBeforeBed: 3, latePercent: 20, wake: "07:00", bed: "23:00", times: ["07:30", "12:00"] };
const settings: Settings = {
  ...DEFAULT_SETTINGS,
  diary: sampleConfig,
  reminders: { checkin: true, bedtime: false, morning: true },
  reminderId: "device-1",
};

describe("reminder times", () => {
  it("stop with the diary, the morning check one day later", () => {
    expect(reminderList(settings, "2027-01-11")).toEqual([
      { time: "12:00", from: "2027-01-11", until: "2027-01-13" },
      { time: "18:00", from: "2027-01-11", until: "2027-01-13" },
      { time: "08:00", from: "2027-01-11", until: "2027-01-14" },
    ]);
    expect(reminderList(settings, "2027-01-15")).toEqual([]);
  });

  it("keep the drinking plan going, without two reminders at the same time", () => {
    expect(reminderList({ ...settings, plan }, "2027-01-11").map((r) => r.time)).toEqual(["07:30", "12:00", "18:00", "08:00"]);
    expect(reminderList({ ...settings, plan }, "2027-02-01")).toEqual([{ time: "07:30" }, { time: "12:00" }]);
  });
});

describe("test reminder", () => {
  const testReminder = { date: "2027-01-11", time: "18:00" };
  const single = { time: "18:00", from: "2027-01-11", until: "2027-01-11" };

  it("is sent once, along with the other reminders", () => {
    expect(reminderList({ ...DEFAULT_SETTINGS, testReminder }, "2027-01-11")).toEqual([single]);
    const others = reminderList({ ...settings, plan }, "2027-01-11");
    expect(reminderList({ ...settings, plan, testReminder }, "2027-01-11")).toEqual([...others, single]);
    expect(reminderList({ ...DEFAULT_SETTINGS, testReminder }, "2027-01-12")).toEqual([]);
  });

  it("is due the next time the clock shows the chosen time", () => {
    const at = (time: string) => new Date(`2027-01-11T${time}`).getTime();
    expect(nextTest("23:58", at("23:55:00"))).toEqual({ date: "2027-01-11", time: "23:58" });
    expect(nextTest("00:01", at("23:58:00"))).toEqual({ date: "2027-01-12", time: "00:01" });
    expect(nextTest("08:00", at("14:32:20"))).toEqual({ date: "2027-01-12", time: "08:00" });
  });

  it("isn't moved to tomorrow when the time has only just passed", () => {
    const at = (time: string) => new Date(`2027-01-11T${time}`).getTime();
    expect(nextTest("14:22", at("14:22:00"))).toBeNull();
    expect(nextTest("14:22", at("14:25:00"))).toBeNull();
    expect(nextTest("14:23", at("14:22:55"))).toBeNull();
  });
});

describe("talking to the server", () => {
  const calls: { method: string; url: string; body: unknown }[] = [];
  const subscription = { toJSON: () => ({ endpoint: "https://push.test/1", keys: { p256dh: "a", auth: "b" } }), unsubscribe: vi.fn() };

  function browser(status = 200) {
    calls.length = 0;
    vi.stubGlobal("fetch", async (url: string, init: RequestInit = {}) => {
      calls.push({ method: init.method ?? "GET", url, body: init.body ? JSON.parse(init.body as string) : null });
      return new Response(JSON.stringify({ publicKey: "key" }), { status });
    });
    vi.stubGlobal("caches", { open: async () => ({ put: vi.fn(), delete: vi.fn() }) });
    const registration = { pushManager: { getSubscription: async () => subscription, subscribe: async () => subscription } };
    vi.stubGlobal("navigator", { serviceWorker: { ready: Promise.resolve(registration), getRegistration: async () => registration } });
  }
  afterEach(() => vi.unstubAllGlobals());

  it("sends times, language and time zone, and nothing else", async () => {
    browser();
    await syncReminders({ ...settings, report: { name: "Secret", birthDate: "1950-01-01", lang: null } }, "de", "2027-01-11");
    expect(calls.map((c) => `${c.method} ${c.url}`)).toEqual(["GET https://api.test/v1/push/key", "PUT https://api.test/v1/reminders/device-1"]);
    expect(Object.keys(calls[1].body as object).sort()).toEqual(["language", "reminders", "subscription", "timeZone"]);
    expect(JSON.stringify(calls)).not.toContain("Secret");
  });

  it("removes the device when nothing is left to send", async () => {
    browser();
    await syncReminders({ ...settings, reminders: DEFAULT_SETTINGS.reminders }, "de", "2027-01-11");
    expect(calls).toEqual([{ method: "DELETE", url: "https://api.test/v1/reminders/device-1", body: null }]);
    expect(subscription.unsubscribe).toHaveBeenCalled();
  });

  it("reports a failed request", async () => {
    browser(500);
    await expect(syncReminders(settings, "de", "2027-01-11")).rejects.toThrow("500");
  });
});
